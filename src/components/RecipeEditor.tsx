"use client";
import { useEffect, useState } from "react";
import { ChefHat, Plus, X } from "lucide-react";
import { supabase, CAFE_ID } from "@/lib/supabaseClient";
import { useI18n, localized } from "@/i18n/provider";
import { InventoryItem, MenuItem, Recipe } from "@/lib/types";

export default function RecipeEditor({ item, onClose }: { item: MenuItem; onClose: () => void }) {
  const { t, locale } = useI18n();
  const [inv, setInv] = useState<InventoryItem[]>([]);
  const [rows, setRows] = useState<Recipe[]>([]);
  const [invId, setInvId] = useState("");
  const [qty, setQty] = useState(1);

  const load = async () => {
    const [{ data: i }, { data: r }] = await Promise.all([
      supabase.from("inventory_items").select("*").eq("cafe_id", CAFE_ID).order("name_fa"),
      supabase.from("recipes").select("*").eq("menu_item_id", item.id),
    ]);
    const invList = (i ?? []) as InventoryItem[];
    setInv(invList);
    if (!invId && invList.length) setInvId(invList[0].id);
    setRows((r ?? []) as Recipe[]);
  };
  useEffect(() => { load(); }, []);

  const addRow = async () => {
    if (!invId || qty <= 0) return;
    const { error } = await supabase.from("recipes").upsert(
      { menu_item_id: item.id, inventory_item_id: invId, qty_per_unit: qty },
      { onConflict: "menu_item_id,inventory_item_id" });
    if (error) { alert(error.message); return; }
    setQty(1); load();
  };
  const del = async (id: string) => { await supabase.from("recipes").delete().eq("id", id); load(); };
  const invName = (id: string) => {
    const i = inv.find((x) => x.id === id);
    return i ? `${localized(i, "name", locale)} (${i.unit})` : "?";
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-espresso/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl animate-slide-up" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center gap-2">
          <ChefHat size={18} className="text-caramel" />
          <div>
            <h3 className="font-bold text-espresso">{t("recipe")}</h3>
            <p className="text-xs text-caramel">{localized(item, "name", locale)}</p>
          </div>
        </div>

        <div className="max-h-52 space-y-2 overflow-auto">
          {rows.length === 0 ? (
            <p className="rounded-xl bg-sand py-4 text-center text-xs text-muted">
              {locale === "fa" ? "هنوز ماده‌ای ثبت نشده — از پایین اضافه کنید" : "No ingredients yet — add below"}
            </p>
          ) : rows.map((r) => (
            <div key={r.id} className="flex items-center gap-3 rounded-xl bg-sand px-3 py-2.5 text-sm">
              <span className="flex-1 font-medium text-espresso">{invName(r.inventory_item_id)}</span>
              <span className="font-semibold text-caramel">{r.qty_per_unit}</span>
              <button onClick={() => del(r.id)} className="text-red-400 hover:text-red-600"><X size={14} /></button>
            </div>
          ))}
        </div>

        {inv.length === 0 ? (
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
            {locale === "fa" ? "ابتدا در بخش انبار، مواد اولیه را ثبت کنید." : "First add inventory items in the Inventory page."}
          </p>
        ) : (
          <div className="mt-4 flex items-end gap-2 border-t border-crema pt-4">
            <label className="block flex-1 text-xs font-medium text-muted">{t("ingredient")}
              <select className="mt-1 !w-full" value={invId} onChange={(e) => setInvId(e.target.value)}>
                {inv.map((i) => <option key={i.id} value={i.id}>{localized(i, "name", locale)} ({i.unit})</option>)}
              </select>
            </label>
            <label className="block w-24 text-xs font-medium text-muted">{t("amount_per_unit")}
              <input type="number" step="any" className="mt-1 !w-full" value={qty}
                onChange={(e) => setQty(Number(e.target.value))} />
            </label>
            <button onClick={addRow} className="btn-primary shrink-0 !py-2.5"><Plus size={14} /></button>
          </div>
        )}
      </div>
    </div>
  );
}
