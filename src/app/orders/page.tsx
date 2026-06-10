"use client";
import { useEffect, useState } from "react";
import { ClipboardList, Check, Clock, RefreshCw, CreditCard } from "lucide-react";
import { supabase, CAFE_ID } from "@/lib/supabaseClient";
import { useI18n } from "@/i18n/provider";
import { money } from "@/lib/format";
import AppShell from "@/components/AppShell";

type Order = {
  id: string; status: string; source: string; table_label: string | null;
  is_ready: boolean; created_at: string; ready_at: string | null;
  total: number; subtotal: number;
  order_items: { name_snapshot: string; qty: number; unit_price: number }[];
};

function elapsed(from: string, locale: string): string {
  const mins = Math.floor((Date.now() - new Date(from).getTime()) / 60000);
  if (mins < 1) return locale === "fa" ? "همین الان" : "now";
  if (mins < 60) return `${mins}′`;
  return `${Math.floor(mins / 60)}h ${mins % 60}′`;
}

export default function OrdersPage() {
  const { t, locale } = useI18n();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const { data } = await supabase.from("orders")
      .select("*, order_items(name_snapshot, qty, unit_price)")
      .eq("cafe_id", CAFE_ID)
      .neq("status", "void")
      .gte("created_at", today.toISOString())
      .order("created_at", { ascending: false });
    setOrders((data ?? []) as Order[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const iv = setInterval(load, 20000); // auto-refresh every 20s
    return () => clearInterval(iv);
  }, []);

  const markReady = async (id: string) => {
    await supabase.rpc("mark_order_ready", { p_order_id: id });
    load();
  };
  const checkout = async (id: string) => {
    const { error } = await supabase.rpc("checkout_order", { p_order_id: id });
    if (error) alert(error.message);
    load();
  };

  const open = orders.filter((o) => !o.is_ready);
  const done = orders.filter((o) => o.is_ready);

  return (
    <AppShell>
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-xl font-bold text-espresso">{t("orders_board")}</h1>
        {open.length > 0 && <span className="badge badge-amber">{open.length}</span>}
        <button onClick={load} className="btn-ghost ms-auto !px-2"><RefreshCw size={15} /></button>
      </div>

      {loading ? (
        <div className="grid h-64 place-items-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-caramel border-t-transparent" />
        </div>
      ) : (
        <div className="space-y-8 animate-slide-up">
          {/* ---- open orders ---- */}
          {open.length === 0 ? (
            <div className="card flex flex-col items-center gap-3 py-14 text-muted">
              <ClipboardList size={32} className="text-crema" />
              <span className="text-sm">{t("no_open_orders")}</span>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {open.map((o) => (
                <div key={o.id} className="card flex flex-col p-4 ring-1 ring-caramel/20">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-caramel/15 text-sm font-bold text-caramel">
                      {o.table_label || "—"}
                    </span>
                    <div className="flex-1">
                      <div className={o.source === "customer" ? "badge badge-blue" : "badge badge-gray"}>
                        {o.source === "customer" ? t("customer_order") : t("pos_order")}
                      </div>
                    </div>
                    <span className="flex items-center gap-1 text-xs text-amber-600">
                      <Clock size={12} />{elapsed(o.created_at, locale)}
                    </span>
                  </div>

                  <div className="flex-1 space-y-1.5">
                    {o.order_items.map((it, i) => (
                      <div key={i} className="flex justify-between text-sm">
                        <span className="text-espresso">{it.name_snapshot}</span>
                        <span className="font-bold text-caramel">×{Number(it.qty)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 flex gap-2 border-t border-crema pt-3">
                    <button onClick={() => markReady(o.id)} className="btn-primary flex-1 !bg-sage !py-2 text-sm hover:!bg-sage/80">
                      <Check size={14} />{t("mark_ready")}
                    </button>
                    {o.status === "open" && (
                      <button onClick={() => checkout(o.id)} className="btn-secondary !py-2 !px-3 text-sm" title={t("checkout")}>
                        <CreditCard size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ---- today's history ---- */}
          {done.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-bold text-muted">{t("order_history")} · {done.length}</h2>
              <div className="card divide-y divide-crema/60 overflow-hidden">
                {done.map((o) => {
                  const prepMin = o.ready_at
                    ? Math.round((new Date(o.ready_at).getTime() - new Date(o.created_at).getTime()) / 60000)
                    : null;
                  return (
                    <div key={o.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sand text-xs font-bold text-muted">
                        {o.table_label || "—"}
                      </span>
                      <span className="flex-1 truncate text-muted">
                        {o.order_items.map((i) => `${i.name_snapshot}×${Number(i.qty)}`).join("، ")}
                      </span>
                      {prepMin !== null && (
                        <span className="badge badge-green"><Clock size={10} />{prepMin} {t("minutes")}</span>
                      )}
                      <span className={o.status === "paid" ? "badge badge-green" : "badge badge-amber"}>
                        {o.status === "paid" ? t("paid") : t("preparing")}
                      </span>
                      {o.status === "open" && (
                        <button onClick={() => checkout(o.id)} className="btn-ghost !px-2 !py-1 text-xs">
                          <CreditCard size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </AppShell>
  );
}
