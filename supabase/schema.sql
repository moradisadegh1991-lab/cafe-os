-- =============================================================
--  Cafe OS — Database schema for Supabase (PostgreSQL)
--  Run this entire file in: Supabase Dashboard > SQL Editor > New query
-- =============================================================

-- ---------- Extensions ----------
create extension if not exists "pgcrypto";

-- =============================================================
--  ENUM TYPES
-- =============================================================
do $$ begin
  create type user_role as enum ('owner','manager','cashier','waiter','barista');
exception when duplicate_object then null; end $$;

do $$ begin
  create type category_kind as enum
    ('hot_drink','cold_drink','hot_dessert','cold_dessert','fast_food','finger_food','food');
exception when duplicate_object then null; end $$;

do $$ begin
  create type order_status as enum ('open','paid','void');
exception when duplicate_object then null; end $$;

do $$ begin
  create type movement_reason as enum ('purchase','sale','adjustment','waste','initial');
exception when duplicate_object then null; end $$;

-- =============================================================
--  CORE TABLES
-- =============================================================

-- One row per cafe (kept multi-tenant friendly).
create table if not exists cafes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  currency    text not null default 'IRR',     -- IRR / USD ...
  created_at  timestamptz not null default now()
);

-- Staff profiles. Linked 1:1 to Supabase auth.users.
create table if not exists profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  cafe_id     uuid references cafes(id) on delete set null,
  full_name   text not null default '',
  role        user_role not null default 'waiter',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Menu categories (the 7 kinds the brief asked for + custom names per cafe).
create table if not exists categories (
  id          uuid primary key default gen_random_uuid(),
  cafe_id     uuid not null references cafes(id) on delete cascade,
  kind        category_kind not null,
  name_fa     text not null,
  name_en     text not null default '',
  name_ar     text not null default '',
  sort_order  int  not null default 0,
  is_visible  boolean not null default true
);

-- Inventory = anything stockable: raw ingredients AND packaged finished goods.
-- A bottle of water is one inventory_item; milk, coffee beans, a cup are each one too.
create table if not exists inventory_items (
  id            uuid primary key default gen_random_uuid(),
  cafe_id       uuid not null references cafes(id) on delete cascade,
  name_fa       text not null,
  name_en       text not null default '',
  name_ar       text not null default '',
  unit          text not null default 'pcs',     -- pcs | g | kg | ml | l | shot ...
  qty_on_hand   numeric(14,3) not null default 0,
  cost_per_unit numeric(14,2) not null default 0,-- تومان/ریال per unit (قیمت تمام‌شده)
  reorder_level numeric(14,3) not null default 0,-- آستانه هشدار موجودی
  barcode       text,                            -- بارکد بسته‌بندی (اختیاری)
  created_at    timestamptz not null default now()
);
create unique index if not exists ux_inventory_barcode
  on inventory_items(cafe_id, barcode) where barcode is not null;

-- Sellable menu items.
create table if not exists menu_items (
  id          uuid primary key default gen_random_uuid(),
  cafe_id     uuid not null references cafes(id) on delete cascade,
  category_id uuid references categories(id) on delete set null,
  name_fa     text not null,
  name_en     text not null default '',
  name_ar     text not null default '',
  desc_fa     text default '',
  desc_en     text default '',
  desc_ar     text default '',
  price       numeric(14,2),                     -- قیمت فروش (اختیاری → می‌تواند null باشد)
  image_url   text,
  barcode     text,                              -- بارکد آیتم آماده (اختیاری)
  is_active   boolean not null default true,     -- فعال/غیرفعال (قابل فروش)
  is_visible  boolean not null default true,     -- نمایش/عدم نمایش در منوی مشتری
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);
create unique index if not exists ux_menu_barcode
  on menu_items(cafe_id, barcode) where barcode is not null;

-- Recipe / Bill-of-Materials: how much of each inventory_item one menu_item consumes.
-- A latte -> [milk 200ml, espresso 1shot, cup 1pcs]. Bottled water -> [bottle 1pcs].
create table if not exists recipes (
  id               uuid primary key default gen_random_uuid(),
  menu_item_id     uuid not null references menu_items(id) on delete cascade,
  inventory_item_id uuid not null references inventory_items(id) on delete restrict,
  qty_per_unit     numeric(14,3) not null check (qty_per_unit > 0),
  unique (menu_item_id, inventory_item_id)
);

-- Orders (checks / tickets).
create table if not exists orders (
  id           uuid primary key default gen_random_uuid(),
  cafe_id      uuid not null references cafes(id) on delete cascade,
  status       order_status not null default 'open',
  table_label  text,                              -- شماره میز / نام مشتری
  cashier_id   uuid references profiles(id) on delete set null,
  discount     numeric(14,2) not null default 0,
  tax          numeric(14,2) not null default 0,
  subtotal     numeric(14,2) not null default 0,  -- محاسبه‌شده هنگام پرداخت
  total        numeric(14,2) not null default 0,
  cogs         numeric(14,2) not null default 0,  -- بهای تمام‌شده کالای فروش‌رفته
  created_at   timestamptz not null default now(),
  paid_at      timestamptz
);

create table if not exists order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references orders(id) on delete cascade,
  menu_item_id uuid references menu_items(id) on delete set null,
  name_snapshot text not null,                    -- نام لحظه‌ی فروش (در صورت تغییر بعدی)
  qty          numeric(14,3) not null check (qty > 0),
  unit_price   numeric(14,2) not null default 0,
  unit_cost    numeric(14,2) not null default 0,  -- بهای تمام‌شده‌ی واحد (snapshot از BOM)
  line_total   numeric(14,2) not null default 0
);

-- Stock ledger: every change to inventory is recorded (audit trail).
create table if not exists inventory_movements (
  id            uuid primary key default gen_random_uuid(),
  cafe_id       uuid not null references cafes(id) on delete cascade,
  inventory_item_id uuid not null references inventory_items(id) on delete cascade,
  reason        movement_reason not null,
  qty_change    numeric(14,3) not null,           -- منفی = خروج، مثبت = ورود
  ref_order_id  uuid references orders(id) on delete set null,
  note          text,
  created_by    uuid references profiles(id) on delete set null,
  created_at    timestamptz not null default now()
);

-- =============================================================
--  HELPER: current user's role (SECURITY DEFINER avoids RLS recursion)
-- =============================================================
create or replace function auth_role()
returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid();
$$;

create or replace function auth_cafe()
returns uuid
language sql stable security definer set search_path = public as $$
  select cafe_id from profiles where id = auth.uid();
$$;

create or replace function is_manager()
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth_role() in ('owner','manager'), false);
$$;

-- =============================================================
--  COMPUTED COST OF A MENU ITEM (from its recipe)
-- =============================================================
create or replace function menu_item_cost(p_menu_item_id uuid)
returns numeric
language sql stable as $$
  select coalesce(sum(r.qty_per_unit * i.cost_per_unit), 0)
  from recipes r
  join inventory_items i on i.id = r.inventory_item_id
  where r.menu_item_id = p_menu_item_id;
$$;

-- =============================================================
--  TRANSACTIONAL CHECKOUT
--  Pays an order: snapshots prices + costs, deducts BOM from stock,
--  writes the inventory ledger, and computes subtotal/total/cogs.
--  Call from the app:  supabase.rpc('checkout_order', { p_order_id })
-- =============================================================
create or replace function checkout_order(p_order_id uuid)
returns orders
language plpgsql security definer set search_path = public as $$
declare
  v_order   orders;
  v_item    record;
  v_ing     record;
  v_subtotal numeric := 0;
  v_cogs     numeric := 0;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'order % not found', p_order_id; end if;
  if v_order.status <> 'open' then raise exception 'order is not open'; end if;

  -- 1) Re-price every line + compute unit cost from current recipe, then deduct stock.
  for v_item in
    select oi.*, mi.price, mi.cafe_id
    from order_items oi
    left join menu_items mi on mi.id = oi.menu_item_id
    where oi.order_id = p_order_id
  loop
    update order_items
      set unit_price = coalesce(v_item.price, v_item.unit_price),
          unit_cost  = menu_item_cost(v_item.menu_item_id),
          line_total = coalesce(v_item.price, v_item.unit_price) * v_item.qty
      where id = v_item.id;

    v_subtotal := v_subtotal + coalesce(v_item.price, v_item.unit_price) * v_item.qty;
    v_cogs     := v_cogs + menu_item_cost(v_item.menu_item_id) * v_item.qty;

    -- Deduct each ingredient in the recipe (BOM) and log the movement.
    for v_ing in
      select inventory_item_id, qty_per_unit
      from recipes where menu_item_id = v_item.menu_item_id
    loop
      update inventory_items
        set qty_on_hand = qty_on_hand - (v_ing.qty_per_unit * v_item.qty)
        where id = v_ing.inventory_item_id;

      insert into inventory_movements
        (cafe_id, inventory_item_id, reason, qty_change, ref_order_id, created_by)
      values
        (v_order.cafe_id, v_ing.inventory_item_id, 'sale',
         -(v_ing.qty_per_unit * v_item.qty), p_order_id, auth.uid());
    end loop;
  end loop;

  -- 2) Finalize the order header.
  update orders
    set subtotal = v_subtotal,
        cogs     = v_cogs,
        total    = greatest(v_subtotal - discount + tax, 0),
        status   = 'paid',
        paid_at  = now()
    where id = p_order_id
    returning * into v_order;

  return v_order;
end $$;

-- Restock helper (purchase / adjustment) that also writes the ledger.
create or replace function adjust_stock(
  p_item uuid, p_qty numeric, p_reason movement_reason, p_note text default null)
returns inventory_items
language plpgsql security definer set search_path = public as $$
declare v_item inventory_items;
begin
  update inventory_items set qty_on_hand = qty_on_hand + p_qty
    where id = p_item returning * into v_item;
  insert into inventory_movements
    (cafe_id, inventory_item_id, reason, qty_change, note, created_by)
  values (v_item.cafe_id, p_item, p_reason, p_qty, p_note, auth.uid());
  return v_item;
end $$;

-- =============================================================
--  REPORTING VIEWS (Dashboard / P&L)
-- =============================================================

-- Daily sales with profit.
create or replace view v_sales_daily as
select cafe_id,
       date_trunc('day', paid_at) as day,
       count(*)               as orders,
       sum(total)             as revenue,
       sum(cogs)              as cogs,
       sum(total) - sum(cogs) as profit
from orders where status = 'paid'
group by cafe_id, date_trunc('day', paid_at);

-- Per menu-item profitability.
create or replace view v_item_profit as
select o.cafe_id,
       oi.menu_item_id,
       oi.name_snapshot,
       sum(oi.qty)                         as qty_sold,
       sum(oi.line_total)                  as revenue,
       sum(oi.unit_cost * oi.qty)          as cogs,
       sum(oi.line_total - oi.unit_cost*oi.qty) as profit
from order_items oi
join orders o on o.id = oi.order_id and o.status = 'paid'
group by o.cafe_id, oi.menu_item_id, oi.name_snapshot;

-- Low-stock alert.
create or replace view v_low_stock as
select * from inventory_items
where reorder_level > 0 and qty_on_hand <= reorder_level;

-- =============================================================
--  ROW LEVEL SECURITY
-- =============================================================
alter table cafes               enable row level security;
alter table profiles            enable row level security;
alter table categories          enable row level security;
alter table inventory_items     enable row level security;
alter table menu_items          enable row level security;
alter table recipes             enable row level security;
alter table orders              enable row level security;
alter table order_items         enable row level security;
alter table inventory_movements enable row level security;

-- ---- cafes ----
create policy cafes_read on cafes for select to authenticated
  using (id = auth_cafe());
create policy cafes_public_read on cafes for select to anon
  using (true);   -- public menu shows the cafe name only
create policy cafes_mgr  on cafes for all to authenticated
  using (id = auth_cafe() and is_manager())
  with check (id = auth_cafe() and is_manager());

-- ---- profiles ----
create policy profiles_self_read on profiles for select to authenticated
  using (id = auth.uid() or (cafe_id = auth_cafe() and is_manager()));
create policy profiles_self_update on profiles for update to authenticated
  using (id = auth.uid());
create policy profiles_mgr_write on profiles for all to authenticated
  using (cafe_id = auth_cafe() and is_manager())
  with check (cafe_id = auth_cafe() and is_manager());

-- ---- categories: staff read; ANON read visible (public menu); manager writes ----
create policy categories_staff_read on categories for select to authenticated
  using (cafe_id = auth_cafe());
create policy categories_public_read on categories for select to anon
  using (is_visible = true);
create policy categories_mgr on categories for all to authenticated
  using (cafe_id = auth_cafe() and is_manager())
  with check (cafe_id = auth_cafe() and is_manager());

-- ---- menu_items: staff read all; ANON read active+visible; manager writes ----
create policy menu_staff_read on menu_items for select to authenticated
  using (cafe_id = auth_cafe());
create policy menu_public_read on menu_items for select to anon
  using (is_active = true and is_visible = true);
create policy menu_mgr on menu_items for all to authenticated
  using (cafe_id = auth_cafe() and is_manager())
  with check (cafe_id = auth_cafe() and is_manager());

-- ---- recipes: manager only ----
create policy recipes_read on recipes for select to authenticated
  using (exists (select 1 from menu_items m
                 where m.id = recipes.menu_item_id and m.cafe_id = auth_cafe()));
create policy recipes_mgr on recipes for all to authenticated
  using (exists (select 1 from menu_items m
                 where m.id = recipes.menu_item_id and m.cafe_id = auth_cafe() and is_manager()))
  with check (exists (select 1 from menu_items m
                 where m.id = recipes.menu_item_id and m.cafe_id = auth_cafe() and is_manager()));

-- ---- inventory: staff read; manager writes ----
create policy inv_read on inventory_items for select to authenticated
  using (cafe_id = auth_cafe());
create policy inv_mgr on inventory_items for all to authenticated
  using (cafe_id = auth_cafe() and is_manager())
  with check (cafe_id = auth_cafe() and is_manager());

create policy invmov_read on inventory_movements for select to authenticated
  using (cafe_id = auth_cafe());
create policy invmov_insert on inventory_movements for insert to authenticated
  with check (cafe_id = auth_cafe());

-- ---- orders / order_items: any active staff in the cafe ----
create policy orders_staff on orders for all to authenticated
  using (cafe_id = auth_cafe())
  with check (cafe_id = auth_cafe());
create policy orderitems_staff on order_items for all to authenticated
  using (exists (select 1 from orders o
                 where o.id = order_items.order_id and o.cafe_id = auth_cafe()))
  with check (exists (select 1 from orders o
                 where o.id = order_items.order_id and o.cafe_id = auth_cafe()));

-- =============================================================
--  AUTO-PROFILE on signup (new auth user -> profiles row)
-- =============================================================
create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, role, cafe_id)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name',''),
    'waiter',
    (select id from cafes order by created_at limit 1)  -- single-cafe default
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- =============================================================
--  SEED (one cafe + sample data). Run AFTER you create your
--  first auth user, then attach that user as owner — see README.
-- =============================================================
-- insert into cafes (id, name) values ('00000000-0000-0000-0000-000000000001','My Cafe');
