-- =============================================================
--  SEED — run AFTER schema.sql. Creates one cafe + demo data.
--  The cafe id below MUST match NEXT_PUBLIC_CAFE_ID in your .env
-- =============================================================
do $$
declare
  v_cafe uuid := '00000000-0000-0000-0000-000000000001';
  c_hotd uuid; c_coldd uuid; c_hotdes uuid; c_colddes uuid;
  c_ff uuid; c_finger uuid; c_food uuid;
  i_milk uuid; i_espresso uuid; i_cup uuid; i_water uuid; i_choco uuid; i_bun uuid; i_patty uuid;
  m_latte uuid; m_water uuid; m_burger uuid; m_browniedes uuid;
begin
  insert into cafes (id, name, currency) values (v_cafe, 'کافه نمونه', 'IRR')
    on conflict (id) do nothing;

  -- categories (the 7 kinds)
  insert into categories (cafe_id, kind, name_fa, name_en, name_ar, sort_order) values
    (v_cafe,'hot_drink','نوشیدنی گرم','Hot drinks','مشروبات ساخنة',1) returning id into c_hotd;
  insert into categories (cafe_id, kind, name_fa, name_en, name_ar, sort_order) values
    (v_cafe,'cold_drink','نوشیدنی سرد','Cold drinks','مشروبات باردة',2) returning id into c_coldd;
  insert into categories (cafe_id, kind, name_fa, name_en, name_ar, sort_order) values
    (v_cafe,'hot_dessert','دسر گرم','Hot desserts','حلويات ساخنة',3) returning id into c_hotdes;
  insert into categories (cafe_id, kind, name_fa, name_en, name_ar, sort_order) values
    (v_cafe,'cold_dessert','دسر سرد','Cold desserts','حلويات باردة',4) returning id into c_colddes;
  insert into categories (cafe_id, kind, name_fa, name_en, name_ar, sort_order) values
    (v_cafe,'fast_food','فست‌فود','Fast food','وجبات سريعة',5) returning id into c_ff;
  insert into categories (cafe_id, kind, name_fa, name_en, name_ar, sort_order) values
    (v_cafe,'finger_food','فینگرفود','Finger food','مقبلات',6) returning id into c_finger;
  insert into categories (cafe_id, kind, name_fa, name_en, name_ar, sort_order) values
    (v_cafe,'food','غذا','Food','طعام',7) returning id into c_food;

  -- inventory (raw materials + packaged goods)
  insert into inventory_items (cafe_id,name_fa,name_en,name_ar,unit,qty_on_hand,cost_per_unit,reorder_level)
    values (v_cafe,'شیر','Milk','حليب','ml',20000,0.05,3000) returning id into i_milk;
  insert into inventory_items (cafe_id,name_fa,name_en,name_ar,unit,qty_on_hand,cost_per_unit,reorder_level)
    values (v_cafe,'اسپرسو (شات)','Espresso shot','جرعة إسبريسو','shot',500,8000,50) returning id into i_espresso;
  insert into inventory_items (cafe_id,name_fa,name_en,name_ar,unit,qty_on_hand,cost_per_unit,reorder_level)
    values (v_cafe,'لیوان کاغذی','Paper cup','كوب ورقي','pcs',1000,2000,100) returning id into i_cup;
  insert into inventory_items (cafe_id,name_fa,name_en,name_ar,unit,qty_on_hand,cost_per_unit,reorder_level,barcode)
    values (v_cafe,'آب معدنی','Bottled water','مياه معدنية','pcs',200,5000,30,'6260000000017') returning id into i_water;
  insert into inventory_items (cafe_id,name_fa,name_en,name_ar,unit,qty_on_hand,cost_per_unit,reorder_level)
    values (v_cafe,'شکلات','Chocolate','شوكولاتة','g',5000,0.3,500) returning id into i_choco;
  insert into inventory_items (cafe_id,name_fa,name_en,name_ar,unit,qty_on_hand,cost_per_unit,reorder_level)
    values (v_cafe,'نان برگر','Burger bun','خبز برجر','pcs',300,12000,40) returning id into i_bun;
  insert into inventory_items (cafe_id,name_fa,name_en,name_ar,unit,qty_on_hand,cost_per_unit,reorder_level)
    values (v_cafe,'برگر گوشت','Beef patty','قطعة لحم','pcs',300,45000,40) returning id into i_patty;

  -- menu items
  insert into menu_items (cafe_id,category_id,name_fa,name_en,name_ar,price)
    values (v_cafe,c_hotd,'کافه لاته','Caffe Latte','كافيه لاتيه',95000) returning id into m_latte;
  insert into menu_items (cafe_id,category_id,name_fa,name_en,name_ar,price,barcode)
    values (v_cafe,c_coldd,'آب معدنی','Bottled water','مياه معدنية',20000,'6260000000017') returning id into m_water;
  insert into menu_items (cafe_id,category_id,name_fa,name_en,name_ar,price)
    values (v_cafe,c_ff,'چیزبرگر','Cheeseburger','تشيز برجر',280000) returning id into m_burger;
  insert into menu_items (cafe_id,category_id,name_fa,name_en,name_ar,price)
    values (v_cafe,c_hotdes,'براونی','Brownie','براوني',120000) returning id into m_browniedes;

  -- recipes (BOM) -> stock auto-deducts on checkout
  insert into recipes (menu_item_id,inventory_item_id,qty_per_unit) values
    (m_latte, i_milk, 200), (m_latte, i_espresso, 1), (m_latte, i_cup, 1),
    (m_water, i_water, 1),
    (m_burger, i_bun, 1), (m_burger, i_patty, 1),
    (m_browniedes, i_choco, 80);
end $$;
