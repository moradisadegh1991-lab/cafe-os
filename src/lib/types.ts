export type Role = "owner" | "manager" | "cashier" | "waiter" | "barista";

export type CategoryKind =
  | "hot_drink" | "cold_drink" | "hot_dessert" | "cold_dessert"
  | "fast_food" | "finger_food" | "food";

export interface Profile {
  id: string;
  cafe_id: string | null;
  full_name: string;
  role: Role;
  is_active: boolean;
}

export interface Category {
  id: string;
  cafe_id: string;
  kind: CategoryKind;
  name_fa: string; name_en: string; name_ar: string;
  sort_order: number;
  is_visible: boolean;
}

export interface MenuItem {
  id: string;
  cafe_id: string;
  category_id: string | null;
  name_fa: string; name_en: string; name_ar: string;
  desc_fa: string; desc_en: string; desc_ar: string;
  price: number | null;
  image_url: string | null;
  barcode: string | null;
  is_active: boolean;
  is_visible: boolean;
  sort_order: number;
}

export interface InventoryItem {
  id: string;
  cafe_id: string;
  name_fa: string; name_en: string; name_ar: string;
  unit: string;
  qty_on_hand: number;
  cost_per_unit: number;
  reorder_level: number;
  barcode: string | null;
}

export interface Recipe {
  id: string;
  menu_item_id: string;
  inventory_item_id: string;
  qty_per_unit: number;
}

export interface OrderLine {
  menu_item_id: string;
  name_snapshot: string;
  qty: number;
  unit_price: number;
}

export const CATEGORY_KINDS: CategoryKind[] = [
  "hot_drink","cold_drink","hot_dessert","cold_dessert","fast_food","finger_food","food",
];
