"use client";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ShoppingBag, Plus, Minus, X, Check, UtensilsCrossed } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useI18n, localized } from "@/i18n/provider";
import { money } from "@/lib/format";
import { Category, MenuItem, CATEGORY_KINDS } from "@/lib/types";
import { locales, localeNames } from "@/i18n/config";

type CartLine = { item: MenuItem; qty: number };

export default function PublicMenu() {
  const { t, locale, setLocale } = useI18n();
  const params = useParams();
  const cafeId = params.cafeId as string;

  const [cafe, setCafe] = useState<{ name: string } | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeKind, setActiveKind] = useState<string>("all");

  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [table, setTable] = useState("");
  const [placing, setPlacing] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const [{ data: cf }, { data: c }, { data: m }] = await Promise.all([
        supabase.from("cafes").select("name").eq("id", cafeId).maybeSingle(),
        supabase.from("categories").select("*").eq("cafe_id", cafeId).eq("is_visible", true).order("sort_order"),
        supabase.from("menu_items").select("*, recipes(id)").eq("cafe_id", cafeId)
          .eq("is_active", true).eq("is_visible", true).order("sort_order"),
      ]);
      setCafe(cf ?? null);
      setCats((c ?? []) as Category[]);
      // only items that have at least one ingredient (recipe) are shown
      const withRecipe = (m ?? []).filter((x: any) => (x.recipes?.length ?? 0) > 0);
      setItems(withRecipe as MenuItem[]);
      setLoading(false);
    })();
  }, [cafeId]);

  const usedKinds = CATEGORY_KINDS.filter((k) => {
    const ids = cats.filter((c) => c.kind === k).map((c) => c.id);
    return items.some((m) => m.category_id && ids.includes(m.category_id));
  });

  const addToCart = (item: MenuItem) =>
    setCart((prev) => {
      const i = prev.findIndex((l) => l.item.id === item.id);
      if (i >= 0) { const c = [...prev]; c[i] = { ...c[i], qty: c[i].qty + 1 }; return c; }
      return [...prev, { item, qty: 1 }];
    });

  const setQty = (id: string, qty: number) =>
    setCart((prev) => prev.flatMap((l) => l.item.id === id ? (qty <= 0 ? [] : [{ ...l, qty }]) : [l]));

  const cartCount = cart.reduce((s, l) => s + l.qty, 0);
  const cartTotal = cart.reduce((s, l) => s + (l.item.price ?? 0) * l.qty, 0);

  const placeOrder = async () => {
    setError("");
    if (!table.trim()) { setError(locale === "fa" ? "شماره میز را وارد کنید" : locale === "ar" ? "أدخل رقم الطاولة" : "Enter table number"); return; }
    setPlacing(true);
    const { error: e } = await supabase.rpc("place_customer_order", {
      p_cafe: cafeId,
      p_table: table.trim(),
      p_items: cart.map((l) => ({ menu_item_id: l.item.id, qty: l.qty })),
    });
    setPlacing(false);
    if (e) { setError(e.message); return; }
    setPlaced(true); setCart([]); setTable("");
  };

  const groupFor = (kind: string) => {
    const ids = cats.filter((c) => c.kind === kind).map((c) => c.id);
    return items.filter((m) => m.category_id && ids.includes(m.category_id));
  };

  const visibleKinds = activeKind === "all" ? usedKinds : usedKinds.filter((k) => k === activeKind);

  return (
    <div className="min-h-screen bg-[#120800] text-[#F3E9DC]" style={{
      backgroundImage: "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(196,147,63,0.18), transparent)",
    }}>
      {/* ---------- Header ---------- */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#120800]/90 backdrop-blur-lg">
        <div className="mx-auto max-w-2xl px-5 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">☕</span>
              <div>
                <div className="font-bold text-[#E9C882]">{cafe?.name ?? t("menu")}</div>
                <div className="text-[10px] tracking-widest text-white/35 uppercase">Menu · القائمة · منو</div>
              </div>
            </div>
            <div className="flex gap-1 rounded-full bg-white/10 p-1 text-[11px]">
              {locales.map((l) => (
                <button key={l} onClick={() => setLocale(l)}
                  className={`rounded-full px-2.5 py-1 transition ${
                    locale === l ? "bg-[#C4933F] font-semibold text-[#120800]" : "text-white/50"}`}>
                  {localeNames[l]}
                </button>
              ))}
            </div>
          </div>
          {/* category chips */}
          {!loading && usedKinds.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none]">
              <Chip active={activeKind === "all"} onClick={() => setActiveKind("all")}>
                {locale === "fa" ? "همه" : locale === "ar" ? "الكل" : "All"}
              </Chip>
              {usedKinds.map((k) => (
                <Chip key={k} active={activeKind === k} onClick={() => setActiveKind(k)}>{t(k)}</Chip>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* ---------- Body ---------- */}
      <main className="mx-auto max-w-2xl px-5 pb-32 pt-6">
        {loading ? (
          <div className="grid h-64 place-items-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#C4933F] border-t-transparent" />
          </div>
        ) : items.length === 0 ? (
          <div className="py-24 text-center text-white/40">
            <UtensilsCrossed size={36} className="mx-auto mb-3 opacity-40" />
            {t("empty_menu")}
          </div>
        ) : visibleKinds.map((kind) => {
          const group = groupFor(kind);
          if (group.length === 0) return null;
          return (
            <section key={kind} className="mb-10">
              <div className="mb-4 flex items-center gap-3">
                <h2 className="text-base font-bold text-[#E9C882]">{t(kind)}</h2>
                <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#C4933F]/30 to-transparent" />
              </div>
              <div className="space-y-3">
                {group.map((m) => (
                  <div key={m.id}
                    className="group flex items-center gap-4 rounded-2xl border border-white/5 bg-white/[0.04] p-4 transition hover:border-[#C4933F]/30 hover:bg-white/[0.06]">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold leading-snug">{localized(m, "name", locale)}</div>
                      {localized(m, "desc", locale) && (
                        <div className="mt-1 line-clamp-2 text-xs text-white/40">{localized(m, "desc", locale)}</div>
                      )}
                      <div className="mt-1.5 text-sm font-bold text-[#E9C882]">
                        {m.price != null ? `${money(m.price, locale)} ${t("currency")}` : ""}
                      </div>
                    </div>
                    <button onClick={() => addToCart(m)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C4933F] text-[#120800] shadow-lg shadow-[#C4933F]/20 transition active:scale-90">
                      <Plus size={18} strokeWidth={2.5} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
        <footer className="pb-6 pt-4 text-center text-[10px] tracking-widest text-white/20 uppercase">Cafe OS</footer>
      </main>

      {/* ---------- Cart FAB ---------- */}
      {cartCount > 0 && !cartOpen && (
        <button onClick={() => setCartOpen(true)}
          className="fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#C4933F] px-6 py-3.5 font-bold text-[#120800] shadow-2xl shadow-[#C4933F]/30 transition active:scale-95 animate-slide-up">
          <ShoppingBag size={18} />
          <span>{t("your_order")}</span>
          <span className="rounded-full bg-[#120800]/15 px-2.5 py-0.5 text-sm">{cartCount}</span>
        </button>
      )}

      {/* ---------- Cart sheet ---------- */}
      {cartOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setCartOpen(false)}>
          <div onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-t-3xl bg-[#1C0F05] p-6 pb-8 shadow-2xl animate-slide-up max-h-[85vh] overflow-auto">
            <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-white/20" />

            {placed ? (
              <div className="flex flex-col items-center gap-4 py-10 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#5A7A4A]/20">
                  <Check size={32} className="text-[#8FBF6F]" />
                </div>
                <div className="text-lg font-bold text-white">{t("order_placed")}</div>
                <p className="text-sm text-white/50">{t("order_placed_desc")}</p>
                <button onClick={() => { setPlaced(false); setCartOpen(false); }}
                  className="mt-2 rounded-xl bg-[#C4933F] px-8 py-3 font-bold text-[#120800]">
                  ✓
                </button>
              </div>
            ) : (
              <>
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">{t("your_order")}</h3>
                  <button onClick={() => setCartOpen(false)} className="rounded-full bg-white/10 p-2 text-white/50">
                    <X size={16} />
                  </button>
                </div>

                <div className="space-y-2.5">
                  {cart.map((l) => (
                    <div key={l.item.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.05] p-3">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-white">{localized(l.item, "name", locale)}</div>
                        <div className="text-xs text-[#E9C882]">
                          {l.item.price != null ? `${money((l.item.price ?? 0) * l.qty, locale)} ${t("currency")}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => setQty(l.item.id, l.qty - 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white/60">
                          <Minus size={13} />
                        </button>
                        <span className="w-5 text-center text-sm font-bold text-white">{l.qty}</span>
                        <button onClick={() => setQty(l.item.id, l.qty + 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#C4933F] text-[#120800]">
                          <Plus size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* table number */}
                <div className="mt-5">
                  <label className="mb-1.5 block text-xs font-medium text-white/50">{t("table_number")} *</label>
                  <input value={table} onChange={(e) => setTable(e.target.value)}
                    placeholder={locale === "fa" ? "مثلاً: ۵" : "e.g. 5"} inputMode="numeric"
                    className="!border-white/10 !bg-white/[0.06] !text-white placeholder:text-white/25 focus:!border-[#C4933F]" />
                </div>

                <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/[0.05] px-4 py-3">
                  <span className="text-sm text-white/60">{t("total")}</span>
                  <span className="text-lg font-bold text-[#E9C882]">{money(cartTotal, locale)} {t("currency")}</span>
                </div>

                {error && <p className="mt-3 text-center text-sm text-red-400">{error}</p>}

                <button onClick={placeOrder} disabled={placing || cart.length === 0}
                  className="mt-4 w-full rounded-2xl bg-[#C4933F] py-4 text-base font-bold text-[#120800] shadow-lg shadow-[#C4933F]/20 transition active:scale-[0.98] disabled:opacity-50">
                  {placing ? "..." : t("place_order")}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick}
      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
        active ? "bg-[#C4933F] text-[#120800]" : "bg-white/5 text-white/50 hover:text-white"}`}>
      {children}
    </button>
  );
}
