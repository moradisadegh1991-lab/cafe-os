-- =============================================================
--  Cafe OS — UPGRADE v3
--  Run in Supabase SQL Editor AFTER upgrade-v2.sql
--  Rule: a menu item is only shown in customer menu / POS if it
--        has at least one recipe (ingredient) linked to inventory.
-- =============================================================

-- Number of ingredients per menu item (handy for the manager UI)
create or replace view v_menu_with_recipe as
select m.*,
       (select count(*) from recipes r where r.menu_item_id = m.id) as ingredient_count
from menu_items m;

-- Harden the customer self-order RPC: reject items without a recipe.
create or replace function place_customer_order(
  p_cafe uuid,
  p_table text,
  p_items jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_order_id uuid;
  v_row jsonb;
  v_menu menu_items;
  v_has_recipe boolean;
  v_count int := 0;
begin
  if p_table is null or length(trim(p_table)) = 0 then
    raise exception 'TABLE_REQUIRED';
  end if;
  if jsonb_array_length(coalesce(p_items, '[]'::jsonb)) = 0 then
    raise exception 'EMPTY_ORDER';
  end if;

  insert into orders (cafe_id, status, source, table_label)
  values (p_cafe, 'open', 'customer', trim(p_table))
  returning id into v_order_id;

  for v_row in select * from jsonb_array_elements(p_items) loop
    select * into v_menu from menu_items
      where id = (v_row->>'menu_item_id')::uuid
        and cafe_id = p_cafe and is_active and is_visible;
    if not found then continue; end if;

    -- must have at least one ingredient
    select exists(select 1 from recipes r where r.menu_item_id = v_menu.id)
      into v_has_recipe;
    if not v_has_recipe then continue; end if;

    insert into order_items (order_id, menu_item_id, name_snapshot, qty, unit_price)
    values (v_order_id, v_menu.id, v_menu.name_fa,
            greatest((v_row->>'qty')::numeric, 1), coalesce(v_menu.price, 0));
    v_count := v_count + 1;
  end loop;

  if v_count = 0 then raise exception 'NO_VALID_ITEMS'; end if;
  return v_order_id;
end $$;

grant execute on function place_customer_order(uuid, text, jsonb) to anon;
