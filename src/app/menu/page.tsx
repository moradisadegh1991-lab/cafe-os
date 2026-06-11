"use client";
import { useEffect, useState } from "react";
import { Plus, QrCode, Eye, EyeOff, ToggleLeft, ToggleRight, Pencil, Trash2 } from "lucide-react";
import { supabase, CAFE_ID } from "@/lib/supabaseClient";
import { useI18n, localized } from "@/i18n/provider";
import { money } from "@/lib/format";
import { Category, MenuItem, CATEGORY_KINDS } from "@/lib/types";
import AppShell from "@/components/AppShell";
import { QRCodeCanvas } from "qrcode.react";
import RecipeEditor from "@/components/RecipeEditor";
import { ChefHat } from "lucide-react";

const empty = (cat?: string): Partial<MenuItem> => ({
  category_id: cat ?? null, name_fa: "", name_en: "", name_ar: "",
  price: null, barcode: null, is_active: true, is_visible: true,
});

// QR URL: use NEXT_PUBLIC_APP_URL if set, otherwise current origin
const getMenuUrl = (cafeId: string) => {
  const base = process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/m/${cafeId}`;
};

export default function MenuPage() {
  const { t, locale } = useI18n();
  const [cats, setCats] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [edit, setEdit] = useState<Partial<MenuItem> | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [recipeFor, setRecipeFor] = useState<MenuItem | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const [{ data: c }, { data: m }] = await Promise.all([
      supabase.from("categories").select("*").eq("cafe_id", CAFE_ID).order("sort_order"),
      supabase.from("menu_items").select("*, recipes(id)").eq("cafe_id", CAFE_ID).order("sort_order"),
    ]);
    setCats((c ?? []) as Category[]);
    setItems((m ?? []).map((x: any) => ({ ...x, ingredient_count: x.recipes?.length ?? 0 })) as any[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!edit) return;
    const payload = { ...edit, cafe_id: CAFE_ID, price: edit.price === ("" as any) ? null : edit.price };
    if (edit.id) await supabase.from("menu_items").update(payload).eq("id", edit.id);
    else await supabase.from("menu_items").insert(payload);
    setEdit(null); load();
  };
  const remove = async (id: string) => {
    if (!confirm(t("confirm_delete"))) return;
    await supabase.from("menu_items").delete().eq("id", id); load();
  };
  const toggle = async (m: MenuItem, field: "is_active" | "is_visible") => {
    await supabase.from("menu_items").update({ [field]: !m[field] }).eq("id", m.id); load();
  };

  const menuUrl = getMenuUrl(CAFE_ID);
  const catName = (id: string | null) => {
    const c = cats.find((x) => x.id === id); return c ? localized(c, "name", locale) : "—";
  };

  return (
    <AppShell>
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-xl font-bold text-espresso">{t("menu_management")}</h1>
        <div className="ms-auto flex gap-2">
          <button onClick={() => setShowQR(true)} className="btn-secondary !py-2 !px-3">
            <QrCode size={15} />{t("qr_code")}
          </button>
          <button onClick={() => setEdit(empty(cats[0]?.id))} className="btn-primary !py-2 !px-3">
            <Plus size={15} />{t("add")}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid h-64 place-items-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-caramel border-t-transparent" />
        </div>
      ) : (
        <div className="space-y-6 animate-slide-up">
          {CATEGORY_KINDS.map((kind) => {
            const catIds = cats.filter((c) => c.kind === kind).map((c) => c.id);
            const group = items.filter((m) => m.category_id && catIds.includes(m.category_id));
            if (group.length === 0) return null;
            return (
              <section key={kind}>
                <div className="mb-2 flex items-center gap-2">
                  <h2 className="text-sm font-bold text-caramel">{t(kind)}</h2>
                  <span className="badge badge-gray">{group.length}</span>
                </div>
                <div className="card overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-crema bg-sand/60 text-xs text-muted">
                        <th className="px-4 py-3 text-start">{t("name")}</th>
                        <th className="px-4 py-3 text-start">{t("price")}</th>
                        <th className="px-4 py-3 text-center">{t("active")}</th>
                        <th className="px-4 py-3 text-center">{t("visible")}</th>
                        <th className="px-4 py-3"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.map((m) => (
                        <tr key={m.id} className="border-b border-crema/60 last:border-0 hover:bg-sand/30 transition-colors">
                          <td className="px-4 py-3 font-medium text-espresso">
                            <div className="flex items-center gap-2">
                              {localized(m, "name", locale)}
                              {(m as any).ingredient_count === 0 && (
                                <span className="badge badge-red" title={locale === "fa" ? "بدون ماده اولیه — در منو و صندوق نمایش داده نمی‌شود" : "No ingredients — hidden from menu & POS"}>
                                  ⚠ {locale === "fa" ? "بدون مواد" : "no recipe"}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {m.price != null
                              ? <span className="font-semibold text-caramel">{money(m.price, locale)} <span className="text-xs text-muted font-normal">{t("currency")}</span></span>
                              : <span className="badge badge-gray">{t("no_price")}</span>}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button onClick={() => toggle(m, "is_active")} className="text-muted transition hover:text-espresso">
                              {m.is_active
                                ? <ToggleRight size={22} className="text-sage" />
                                : <ToggleLeft size={22} className="text-crema" />}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button onClick={() => toggle(m, "is_visible")} className="text-muted transition hover:text-espresso">
                              {m.is_visible ? <Eye size={16} className="text-caramel" /> : <EyeOff size={16} className="text-crema" />}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-end">
                            <div className="flex items-center justify-end gap-1">
                              <button onClick={() => setRecipeFor(m)} className="btn-ghost !py-1 !px-2 text-xs text-caramel hover:bg-caramel/10">
                                <ChefHat size={12} />{t("view_recipe")}
                              </button>
                              <button onClick={() => setEdit(m)} className="btn-ghost !py-1 !px-2 text-xs">
                                <Pencil size={12} />{t("edit")}
                              </button>
                              <button onClick={() => remove(m.id)} className="btn-ghost !py-1 !px-2 text-xs text-red-500 hover:bg-red-50 hover:text-red-600">
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
          {items.length === 0 && <p className="py-16 text-center text-sm text-muted">{t("empty_menu")}</p>}
        </div>
      )}

      {/* Edit modal */}
      {edit && (
        <Modal onClose={() => setEdit(null)}>
          <h3 className="mb-5 text-base font-bold text-espresso">{edit.id ? t("edit") : t("add")}</h3>
          <div className="grid grid-cols-3 gap-3">
            <F label="نام فارسی"><input value={edit.name_fa ?? ""} onChange={(e) => setEdit({ ...edit, name_fa: e.target.value })} /></F>
            <F label="English name"><input value={edit.name_en ?? ""} onChange={(e) => setEdit({ ...edit, name_en: e.target.value })} /></F>
            <F label="الاسم العربي"><input value={edit.name_ar ?? ""} onChange={(e) => setEdit({ ...edit, name_ar: e.target.value })} /></F>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <F label={t("category")}>
              <select value={edit.category_id ?? ""} onChange={(e) => setEdit({ ...edit, category_id: e.target.value })}>
                {cats.map((c) => <option key={c.id} value={c.id}>{localized(c, "name", locale)}</option>)}
              </select>
            </F>
            <F label={`${t("price")} (${t("currency")})`}>
              <input type="number" value={edit.price ?? ""} placeholder={t("no_price")}
                onChange={(e) => setEdit({ ...edit, price: e.target.value === "" ? null : Number(e.target.value) })} />
            </F>
            <F label={t("barcode")} col={2}>
              <input value={edit.barcode ?? ""} onChange={(e) => setEdit({ ...edit, barcode: e.target.value || null })} />
            </F>
          </div>
          <div className="mt-4 flex gap-5">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" className="!w-auto accent-caramel" checked={!!edit.is_active}
                onChange={(e) => setEdit({ ...edit, is_active: e.target.checked })} />
              {t("active")}
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" className="!w-auto accent-caramel" checked={!!edit.is_visible}
                onChange={(e) => setEdit({ ...edit, is_visible: e.target.checked })} />
              {t("visible")}
            </label>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setEdit(null)} className="btn-secondary">{t("cancel")}</button>
            <button onClick={save} className="btn-primary">{t("save")}</button>
          </div>
        </Modal>
      )}

      {recipeFor && <RecipeEditor item={recipeFor as MenuItem} onClose={() => setRecipeFor(null)} />}

      {/* QR modal */}
      {showQR && (
        <Modal onClose={() => setShowQR(false)}>
          <div className="flex flex-col items-center gap-4 py-2">
            <QrCode size={32} className="text-caramel" />
            <h3 className="text-base font-bold text-espresso">{t("public_menu")}</h3>
            {menuUrl && (
              <div className="rounded-2xl border-4 border-sand p-4">
                <QRCodeCanvas value={menuUrl} size={210} fgColor="#2B1B12" bgColor="#FFFFFF" />
              </div>
            )}
            <a href={menuUrl} target="_blank" rel="noreferrer"
              className="break-all rounded-xl bg-sand px-4 py-2 text-xs text-caramel underline hover:bg-crema">
              {menuUrl}
            </a>
            <p className="text-center text-xs text-muted">
              {locale === "fa" ? "مشتریان با اسکن این کد منو را مشاهده می‌کنند"
                : locale === "ar" ? "يمكن للعملاء مسح هذا الرمز لعرض القائمة"
                : "Customers scan this code to view the menu"}
            </p>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}

function F({ label, children, col }: { label: string; children: React.ReactNode; col?: number }) {
  return (
    <label className={`block text-xs font-medium text-muted ${col === 2 ? "col-span-2" : ""}`}>
      {label}<div className="mt-1">{children}</div>
    </label>
  );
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
