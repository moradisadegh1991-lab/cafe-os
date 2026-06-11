"use client";
import { useEffect, useMemo, useState } from "react";
import { Scan, Plus, Minus, Trash2, ShoppingCart } from "lucide-react";
import { supabase, CAFE_ID } from "@/lib/supabaseClient";
import { useI18n, localized } from "@/i18n/provider";
import { money } from "@/lib/format";
import { MenuItem, OrderLine, CATEGORY_KINDS } from "@/lib/types";
import AppShell from "@/components/AppShell";
import BarcodeScanner from "@/components/BarcodeScanner";

export default function PosPage() {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [lines, setLines] = useState<OrderLine[]>([]);
  const [table, setTable] = useState("");
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(0);
  const [scan, setScan] = useState(false);
  const [search, setSearch] = useState("");
  const [activeKind, setActiveKind] = useState<string>("all");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("menu_items").select("*, categories(kind), recipes(id)")
        .eq("cafe_id", CAFE_ID).eq("is_active", true).order("sort_order");
      // only sellable items (those with at least one ingredient)
      setItems(((data ?? []).filter((m: any) => (m.recipes?.length ?? 0) > 0)) as any[]);
    })();
  }, []);

  const add = (m: any) => {
    setDone(null);
    setLines((prev) => {
      const i = prev.findIndex((l) => l.menu_item_id === m.id);
      if (i >= 0) { const c = [...prev]; c[i] = { ...c[i], qty: c[i].qty + 1 }; return c; }
      return [...prev, { menu_item_id: m.id, name_snapshot: localized(m, "name", locale), qty: 1, unit_price: m.price ?? 0 }];
    });
  };

  const setQty = (id: string, qty: number) =>
    setLines((prev) => prev.flatMap((l) =>
      l.menu_item_id === id ? (qty <= 0 ? [] : [{ ...l, qty }]) : [l]));

  const onScan = (code: string) => {
    setScan(false);
    const m = items.find((x: any) => x.barcode === code);
    if (m) add(m); else alert(`${t("barcode")}: ${code} — ${locale === "fa" ? "یافت نشد" : "not found"}`);
  };

  const subtotal = useMemo(() => lines.reduce((s, l) => s + l.unit_price * l.qty, 0), [lines]);
  const total = Math.max(subtotal - discount + tax, 0);

  const usedKinds = Array.from(new Set(items.map((m: any) => m.categories?.kind).filter(Boolean)));

  const filtered = items.filter((m: any) => {
    const matchKind = activeKind === "all" || m.categories?.kind === activeKind;
    const matchSearch = localized(m, "name", locale).toLowerCase().includes(search.toLowerCase());
    return matchKind && matchSearch;
  });

  const checkout = async () => {
    if (lines.length === 0) return;
    setBusy(true);
    const { data: order, error } = await supabase.from("orders")
      .insert({ cafe_id: CAFE_ID, table_label: table || null, discount, tax }).select().single();
    if (error || !order) { setBusy(false); alert(error?.message); return; }
    await supabase.from("order_items").insert(
      lines.map((l) => ({ order_id: order.id, menu_item_id: l.menu_item_id,
        name_snapshot: l.name_snapshot, qty: l.qty, unit_price: l.unit_price })));
    const { data: paid, error: e2 } = await supabase.rpc("checkout_order", { p_order_id: order.id });
    setBusy(false);
    if (e2) { alert(e2.message); return; }
    const totalPaid = Array.isArray(paid) ? paid[0]?.total : (paid as any)?.total;
    setDone(`✓ ${t("paid")}: ${money(totalPaid ?? total, locale)} ${t("currency")}`);
    setLines([]); setTable(""); setDiscount(0); setTax(0);
  };

  return (
    <AppShell>
      <div className="grid h-[calc(100vh-96px)] gap-5 lg:grid-cols-[1fr_340px]">
        {/* Left: items */}
        <div className="flex flex-col overflow-hidden">
          {/* header */}
          <div className="mb-4 flex items-center gap-3">
            <h1 className="text-xl font-bold text-espresso">{t("pos")}</h1>
            <div className="ms-auto flex items-center gap-2">
              <div className="relative">
                <input className="!w-36 !py-2 !ps-3 !pe-3 text-sm" placeholder={t("search")}
                  value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <button onClick={() => setScan(true)} className="btn-primary !py-2 !px-3">
                <Scan size={16} />{t("scan")}
              </button>
            </div>
          </div>
          {/* category tabs */}
          <div className="mb-4 flex flex-wrap gap-2">
            <button onClick={() => setActiveKind("all")}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                activeKind === "all" ? "bg-espresso text-white" : "bg-white text-muted shadow-card hover:text-espresso"}`}>
              {locale === "fa" ? "همه" : locale === "ar" ? "الكل" : "All"}
            </button>
            {usedKinds.map((k) => (
              <button key={k} onClick={() => setActiveKind(k!)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                  activeKind === k ? "bg-caramel text-white" : "bg-white text-muted shadow-card hover:text-espresso"}`}>
                {t(k!)}
              </button>
            ))}
          </div>
          {/* item grid */}
          <div className="grid flex-1 auto-rows-max grid-cols-2 gap-3 overflow-auto pb-2 sm:grid-cols-3 xl:grid-cols-4">
            {filtered.map((m: any) => (
              <button key={m.id} onClick={() => add(m)}
                className="card group flex flex-col gap-2 p-4 text-start transition hover:shadow-card-hover active:scale-95">
                <div className="text-sm font-semibold text-espresso leading-snug">
                  {localized(m, "name", locale)}
                </div>
                <div className={`mt-auto text-xs font-bold ${m.price != null ? "text-caramel" : "text-muted"}`}>
                  {m.price != null ? `${money(m.price, locale)} ${t("currency")}` : t("no_price")}
                </div>
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="col-span-full py-16 text-center text-sm text-muted">{t("empty_menu")}</div>
            )}
          </div>
        </div>

        {/* Right: cart */}
        <div className="card flex flex-col p-5">
          <div className="mb-4 flex items-center gap-2">
            <ShoppingCart size={16} className="text-caramel" />
            <h2 className="font-semibold text-espresso">{t("new_order")}</h2>
            {lines.length > 0 && <span className="badge badge-amber ms-auto">{lines.length}</span>}
          </div>

          <input className="mb-3 !w-full" placeholder={t("table_or_name")}
            value={table} onChange={(e) => setTable(e.target.value)} />

          {/* lines */}
          <div className="flex-1 space-y-2 overflow-auto">
            {lines.length === 0 ? (
              <div className="flex h-32 items-center justify-center text-sm text-muted">
                {locale === "fa" ? "آیتمی انتخاب نشده" : "No items yet"}
              </div>
            ) : lines.map((l) => (
              <div key={l.menu_item_id} className="flex items-center gap-2 rounded-xl bg-sand p-2.5">
                <div className="flex-1 min-w-0">
                  <div className="truncate text-xs font-medium text-espresso">{l.name_snapshot}</div>
                  <div className="text-xs text-caramel">{money(l.unit_price * l.qty, locale)}</div>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => setQty(l.menu_item_id, l.qty - 1)}
                    className="flex h-6 w-6 items-center justify-center rounded-lg bg-white text-muted shadow-card hover:text-espresso">
                    {l.qty === 1 ? <Trash2 size={11} /> : <Minus size={11} />}
                  </button>
                  <span className="w-5 text-center text-xs font-bold text-espresso">{l.qty}</span>
                  <button onClick={() => setQty(l.menu_item_id, l.qty + 1)}
                    className="flex h-6 w-6 items-center justify-center rounded-lg bg-caramel text-white shadow-sm hover:bg-roast">
                    <Plus size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* totals */}
          <div className="mt-3 space-y-2 border-t border-crema pt-3 text-sm">
            <div className="flex justify-between text-muted">
              <span>{t("subtotal")}</span>
              <span>{money(subtotal, locale)} {t("currency")}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">{t("discount")}</span>
              <input type="number" className="!w-28 !py-1.5 text-end text-xs" value={discount || ""}
                placeholder="0" onChange={(e) => setDiscount(Number(e.target.value) || 0)} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">{t("tax")}</span>
              <input type="number" className="!w-28 !py-1.5 text-end text-xs" value={tax || ""}
                placeholder="0" onChange={(e) => setTax(Number(e.target.value) || 0)} />
            </div>
            <div className="flex justify-between rounded-xl bg-sand px-3 py-2">
              <span className="font-bold text-espresso">{t("total")}</span>
              <span className="font-bold text-caramel">{money(total, locale)} {t("currency")}</span>
            </div>
          </div>

          {done && (
            <div className="mt-3 rounded-xl bg-sage/10 px-4 py-2.5 text-center text-sm font-medium text-sage animate-slide-up">
              {done}
            </div>
          )}

          <button onClick={checkout} disabled={busy || lines.length === 0} className="btn-primary mt-3 !py-3 !text-base">
            {busy ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                {t("loading")}
              </span>
            ) : t("checkout")}
          </button>
        </div>
      </div>
      {scan && <BarcodeScanner onResult={onScan} onClose={() => setScan(false)} />}
    </AppShell>
  );
}
