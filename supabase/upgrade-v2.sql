-- =============================================================
--  Cafe OS — UPGRADE v2
--  Run in Supabase SQL Editor AFTER the original schema.sql
--  Adds: customer self-ordering, order board, prep-time tracking
-- =============================================================

-- 1) New columns on orders
alter table orders add column if not exists source text not null default 'pos';     -- 'pos' | 'customer'
alter table orders add column if not exists is_ready boolean not null default false;
alter table orders add column if not exists ready_at timestamptz;                    -- زمان آماده شدن

-- 2) Customer self-order RPC (SECURITY DEFINER, callable by anon)
--    Validates items against the cafe menu, snapshots prices server-side.
create or replace function place_customer_order(
  p_cafe uuid,
  p_table text,
  p_items jsonb   -- [{"menu_item_id":"...","qty":2}, ...]
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_order_id uuid;
  v_row jsonb;
  v_menu menu_items;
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

    insert into order_items (order_id, menu_item_id, name_snapshot, qty, unit_price)
    values (v_order_id, v_menu.id, v_menu.name_fa,
            greatest((v_row->>'qty')::numeric, 1), coalesce(v_menu.price, 0));
    v_count := v_count + 1;
  end loop;

  if v_count = 0 then raise exception 'NO_VALID_ITEMS'; end if;
  return v_order_id;
end $$;

grant execute on function place_customer_order(uuid, text, jsonb) to anon;

-- 3) Mark order ready (records prep completion time)
create or replace function mark_order_ready(p_order_id uuid)
returns orders
language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  update orders set is_ready = true, ready_at = now()
   where id = p_order_id and is_ready = false
   returning * into v;
  return v;
end $$;

-- 4) Prep-time analytics view
create or replace view v_prep_times as
select cafe_id,
       id as order_id,
       source,
       created_at,
       ready_at,
       extract(epoch from (ready_at - created_at)) / 60.0 as prep_minutes,
       extract(hour from created_at)  as order_hour,
       extract(dow  from created_at)  as order_dow
from orders
where ready_at is not null;

-- 5) Hourly sales view (for peak-hours analysis)
create or replace view v_sales_hourly as
select cafe_id,
       extract(hour from paid_at) as hour,
       count(*)    as orders,
       sum(total)  as revenue
from orders where status = 'paid'
group by cafe_id, extract(hour from paid_at);

-- 6) Weekday sales view
create or replace view v_sales_weekday as
select cafe_id,
       extract(dow from paid_at) as dow,
       count(*)   as orders,
       sum(total) as revenue,
       sum(total) - sum(cogs) as profit
from orders where status = 'paid'
group by cafe_id, extract(dow from paid_at);
