"use client";
import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, PackagePlus, ChefHat, X, Scan } from "lucide-react";
import { supabase, CAFE_ID } from "@/lib/supabaseClient";
import BarcodeScanner from "@/components/BarcodeScanner";
import RecipeEditor from "@/components/RecipeEditor";
import { useI18n, localized } from "@/i18n/provider";
import { money } from "@/lib/format";
import { InventoryItem, MenuItem, Recipe } from "@/lib/types";
import AppShell from "@/components/AppShell";

const emptyInv = (): Partial<InventoryItem> => ({
  name_fa: "", name_en: "", name_ar: "", unit: "pcs",
  qty_on_hand: 0, cost_per_unit: 0, reorder_level: 0, barcode: null,
});

export default function InventoryPage() {
  const { t, locale } = useI18n();
  const [inv, setInv] = useState<InventoryItem[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [edit, setEdit] = useState<Partial<InventoryItem> | null>(null);
  const [recipeFor, setRecipeFor] = useState<MenuItem | null>(null);
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const [{ data: i }, { data: m }] = await Promise.all([
      supabase.from("inventory_items").select("*").eq("cafe_id", CAFE_ID).order("name_fa"),
      supabase.from("menu_items").select("*").eq("cafe_id", CAFE_ID).order("sort_order"),
    ]);
    setInv((i ?? []) as InventoryItem[]);
    setMenu((m ?? []) as MenuItem[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!edit) return;
    const num = (v: any) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
    if (!edit.name_fa?.trim()) { alert(locale === "fa" ? "نام فارسی الزامی است" : "Name required"); return; }
    const p = {
      cafe_id: CAFE_ID,
      name_fa: edit.name_fa?.trim() ?? "",
      name_en: edit.name_en?.trim() ?? "",
      name_ar: edit.name_ar?.trim() ?? "",
      unit: edit.unit?.trim() || "pcs",
      qty_on_hand: num(edit.qty_on_hand),
      cost_per_unit: num(edit.cost_per_unit),
      reorder_level: num(edit.reorder_level),
      barcode: edit.barcode || null,
    };
    const { error } = edit.id
      ? await supabase.from("inventory_items").update(p).eq("id", edit.id)
      : await supabase.from("inventory_items").insert(p);
    if (error) { alert(error.message); return; }
    setEdit(null); load();
  };
  const restock = async (item: InventoryItem) => {
    const v = prompt(`+${localized(item, "name", locale)} (${item.unit})`, "0");
    if (v == null) return;
    await supabase.rpc("adjust_stock", { p_item: item.id, p_qty: Number(v), p_reason: "purchase" });
    load();
  };
  const remove = async (id: string) => {
    if (!confirm(t("confirm_delete"))) return;
    await supabase.from("inventory_items").delete().eq("id", id); load();
  };

  const stockStatus = (it: InventoryItem) => {
    if (it.reorder_level <= 0) return "ok";
    if (it.qty_on_hand <= 0) return "empty";
    if (it.qty_on_hand <= it.reorder_level) return "low";
    return "ok";
  };

  return (
    <AppShell>
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-xl font-bold text-espresso">{t("inventory")}</h1>
        <button onClick={() => setEdit(emptyInv())} className="btn-primary ms-auto !py-2 !px-3">
          <Plus size={15} />{t("add")}
        </button>
      </div>

      {loading ? (
        <div className="grid h-64 place-items-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-caramel border-t-transparent" />
        </div>
      ) : (
        <div className="space-y-8 animate-slide-up">
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-crema bg-sand/60 text-xs text-muted">
                  <th className="px-4 py-3 text-start">{t("name")}</th>
                  <th className="px-4 py-3 text-start">{t("unit")}</th>
                  <th className="px-4 py-3 text-start">{t("on_hand")}</th>
                  <th className="px-4 py-3 text-start">{t("cost_price")}</th>
                  <th className="px-4 py-3 text-start">{t("reorder")}</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {inv.map((it) => {
                  const st = stockStatus(it);
                  return (
                    <tr key={it.id} className="border-b border-crema/60 last:border-0 hover:bg-sand/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-espresso">{localized(it, "name", locale)}</div>
                        {it.barcode && <div className="text-xs text-muted">{it.barcode}</div>}
                      </td>
                      <td className="px-4 py-3 text-muted">{it.unit}</td>
                      <td className="px-4 py-3">
                        <span className={`font-semibold ${st === "empty" ? "text-red-600" : st === "low" ? "text-amber-600" : "text-espresso"}`}>
                          {money(it.qty_on_hand, locale)}
                        </span>
                        {st === "low" && <span className="badge badge-amber ms-2">{locale === "fa" ? "کم" : "Low"}</span>}
                        {st === "empty" && <span className="badge badge-red ms-2">{locale === "fa" ? "تمام" : "Empty"}</span>}
                      </td>
                      <td className="px-4 py-3 text-caramel font-semibold">{money(it.cost_per_unit, locale)}</td>
                      <td className="px-4 py-3 text-muted">{it.reorder_level > 0 ? money(it.reorder_level, locale) : "—"}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => restock(it)} className="btn-ghost !py-1 !px-2 text-xs text-sage hover:bg-sage/10">
                            <PackagePlus size={12} />
                          </button>
                          <button onClick={() => setEdit(it)} className="btn-ghost !py-1 !px-2 text-xs">
                            <Pencil size={12} />
                          </button>
                          <button onClick={() => remove(it.id)} className="btn-ghost !py-1 !px-2 text-xs text-red-500 hover:bg-red-50">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {inv.length === 0 && <tr><td colSpan={6} className="px-4 py-12 text-center text-sm text-muted">—</td></tr>}
              </tbody>
            </table>
          </div>

          {/* Recipes section */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <ChefHat size={16} className="text-caramel" />
              <h2 className="text-sm font-bold text-espresso">{t("recipe")}</h2>
            </div>
            <p className="mb-4 text-xs text-muted">
              {locale === "fa" ? "برای هر آیتم مواد اولیه تعریف کنید — هنگام فروش به‌صورت خودکار از انبار کسر می‌شود."
                : locale === "ar" ? "حدّد مكوّنات كل عنصر — يتم خصمها تلقائيًا من المخزون عند البيع."
                : "Define ingredients per item — automatically deducted from stock on sale."}
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {menu.map((m) => (
                <button key={m.id} onClick={() => setRecipeFor(m)}
                  className="card flex items-center gap-3 p-3 text-start transition hover:shadow-card-hover active:scale-95">
                  <ChefHat size={16} className="shrink-0 text-caramel" />
                  <span className="text-sm font-medium text-espresso">{localized(m, "name", locale)}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {edit && (
        <Modal onClose={() => setEdit(null)}>
          <h3 className="mb-5 text-base font-bold text-espresso">{edit.id ? t("edit") : t("add")}</h3>
          <div className="grid grid-cols-3 gap-3">
            <F label="نام فارسی"><input value={edit.name_fa ?? ""} onChange={(e) => setEdit({ ...edit, name_fa: e.target.value })} /></F>
            <F label="English"><input value={edit.name_en ?? ""} onChange={(e) => setEdit({ ...edit, name_en: e.target.value })} /></F>
            <F label="العربية"><input value={edit.name_ar ?? ""} onChange={(e) => setEdit({ ...edit, name_ar: e.target.value })} /></F>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <F label={t("unit")}><input value={edit.unit ?? ""} onChange={(e) => setEdit({ ...edit, unit: e.target.value })} /></F>
            <F label={t("on_hand")}><input type="number" step="any" inputMode="decimal" value={edit.qty_on_hand ?? ""} onChange={(e) => setEdit({ ...edit, qty_on_hand: e.target.value === "" ? (undefined as any) : Number(e.target.value) })} /></F>
            <F label={t("cost_price")}><input type="number" step="any" inputMode="decimal" value={edit.cost_per_unit ?? ""} onChange={(e) => setEdit({ ...edit, cost_per_unit: e.target.value === "" ? (undefined as any) : Number(e.target.value) })} /></F>
            <F label={t("reorder")}><input type="number" step="any" inputMode="decimal" value={edit.reorder_level ?? ""} onChange={(e) => setEdit({ ...edit, reorder_level: e.target.value === "" ? (undefined as any) : Number(e.target.value) })} /></F>
            <F label={t("barcode")} col={2}>
              <div className="flex gap-2">
                <input dir="ltr" value={edit.barcode ?? ""} onChange={(e) => setEdit({ ...edit, barcode: e.target.value || null })} />
                <button type="button" onClick={() => setScanning(true)}
                  className="btn-primary shrink-0 !py-2 !px-3" title={t("scan")}>
                  <Scan size={15} />
                </button>
              </div>
            </F>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setEdit(null)} className="btn-secondary">{t("cancel")}</button>
            <button onClick={save} className="btn-primary">{t("save")}</button>
          </div>
        </Modal>
      )}

      {recipeFor && <RecipeEditor item={recipeFor} onClose={() => { setRecipeFor(null); load(); }} />}
      {scanning && (
        <BarcodeScanner
          onResult={(code) => { setScanning(false); setEdit((p) => p ? { ...p, barcode: code } : p); }}
          onClose={() => setScanning(false)}
        />
      )}
    </AppShell>
  );
}

function F({ label, children, col }: { label: string; children: React.ReactNode; col?: number }) {
  return <label className={`block text-xs font-medium text-muted ${col === 2 ? "col-span-2" : ""}`}>{label}<div className="mt-1">{children}</div></label>;
}
function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-espresso/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl animate-slide-up" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
