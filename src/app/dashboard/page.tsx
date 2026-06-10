"use client";
import { useEffect, useState } from "react";
import { TrendingUp, ShoppingBag, DollarSign, AlertTriangle, ArrowUpRight } from "lucide-react";
import { supabase, CAFE_ID } from "@/lib/supabaseClient";
import { useI18n, localized } from "@/i18n/provider";
import { money } from "@/lib/format";
import AppShell from "@/components/AppShell";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

type Daily = { day: string; revenue: number; cogs: number; profit: number; orders: number };
type ItemP = { name_snapshot: string; qty_sold: number; revenue: number; profit: number };

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-espresso p-3 text-xs text-white shadow-xl">
      <p className="mb-1 font-semibold opacity-70">{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: {Number(p.value).toLocaleString()}
        </p>
      ))}
    </div>
  );
};

export default function DashboardPage() {
  const { t, locale } = useI18n();
  const [daily, setDaily] = useState<Daily[]>([]);
  const [items, setItems] = useState<ItemP[]>([]);
  const [low, setLow] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const since = new Date(); since.setDate(since.getDate() - 30);
      const [{ data: d }, { data: ip }, { data: ls }] = await Promise.all([
        supabase.from("v_sales_daily").select("*").eq("cafe_id", CAFE_ID)
          .gte("day", since.toISOString()).order("day"),
        supabase.from("v_item_profit").select("*").eq("cafe_id", CAFE_ID)
          .order("qty_sold", { ascending: false }).limit(6),
        supabase.from("v_low_stock").select("*").eq("cafe_id", CAFE_ID),
      ]);
      setDaily((d ?? []) as Daily[]);
      setItems((ip ?? []) as ItemP[]);
      setLow(ls ?? []);
      setLoading(false);
    })();
  }, []);

  const sum = (k: keyof Daily) => daily.reduce((s, r) => s + Number(r[k] || 0), 0);
  const chart = daily.map((r) => ({
    day: new Date(r.day).toLocaleDateString(locale === "fa" ? "fa-IR" : locale, { month: "short", day: "numeric" }),
    [t("revenue")]: Math.round(Number(r.revenue)),
    [t("profit")]: Math.round(Number(r.profit)),
  }));
  const maxRev = Math.max(...items.map((i) => Number(i.revenue) || 0), 1);

  const kpis = [
    { label: `${t("revenue")} ۳۰ ${locale === "fa" ? "روز" : "d"}`, value: sum("revenue"), icon: DollarSign, color: "text-caramel", bg: "bg-caramel/10" },
    { label: `${t("profit")} ۳۰ ${locale === "fa" ? "روز" : "d"}`, value: sum("profit"), icon: TrendingUp, color: "text-sage", bg: "bg-sage/10" },
    { label: `${t("cogs")} ۳۰ ${locale === "fa" ? "روز" : "d"}`, value: sum("cogs"), icon: ShoppingBag, color: "text-roast", bg: "bg-roast/10" },
    { label: `${t("orders")} ۳۰ ${locale === "fa" ? "روز" : "d"}`, value: sum("orders"), icon: ArrowUpRight, color: "text-blue-600", bg: "bg-blue-50", noMoney: true },
  ];

  return (
    <AppShell>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold text-espresso">{t("dashboard")}</h1>
        <span className="badge badge-green">Live</span>
      </div>

      {loading ? (
        <div className="grid h-64 place-items-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-caramel border-t-transparent" />
        </div>
      ) : (
        <div className="space-y-6 animate-slide-up">
          {/* KPI cards */}
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {kpis.map(({ label, value, icon: Icon, color, bg, noMoney }) => (
              <div key={label} className="card p-5 transition hover:shadow-card-hover">
                <div className="flex items-start justify-between">
                  <div className={`rounded-xl p-2.5 ${bg}`}>
                    <Icon size={18} className={color} />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-xs text-muted">{label}</div>
                  <div className={`mt-1 text-2xl font-bold ${color}`}>
                    {noMoney ? money(value, locale) : `${money(value, locale)}`}
                  </div>
                  {!noMoney && <div className="text-xs text-muted">{t("currency")}</div>}
                </div>
              </div>
            ))}
          </div>

          {/* Chart */}
          <div className="card p-5">
            <div className="mb-4 flex items-center gap-4">
              <h2 className="text-sm font-semibold text-espresso">{t("revenue")} / {t("profit")}</h2>
              <div className="flex gap-3 text-xs text-muted">
                <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-caramel" />{t("revenue")}</span>
                <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-sage" />{t("profit")}</span>
              </div>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chart} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C4933F" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#C4933F" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="prf" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#5A7A4A" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#5A7A4A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9DFD2" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#9A8070" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#9A8070" }} axisLine={false} tickLine={false} width={55} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey={t("revenue")} stroke="#C4933F" strokeWidth={2} fill="url(#rev)" dot={false} />
                  <Area type="monotone" dataKey={t("profit")} stroke="#5A7A4A" strokeWidth={2} fill="url(#prf)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Top items */}
            <div className="card p-5">
              <h2 className="mb-4 text-sm font-semibold text-espresso">{t("top_items")}</h2>
              <div className="space-y-3">
                {items.length === 0 && <p className="py-4 text-center text-xs text-muted">—</p>}
                {items.map((r, i) => (
                  <div key={i}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="font-medium">{r.name_snapshot}</span>
                      <span className="text-xs text-sage font-semibold">{money(r.profit, locale)} {t("currency")}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-crema">
                        <div className="h-full rounded-full bg-caramel transition-all"
                          style={{ width: `${(Number(r.revenue) / maxRev) * 100}%` }} />
                      </div>
                      <span className="text-xs text-muted w-8 text-end">{money(r.qty_sold, locale)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Low stock */}
            <div className="card p-5">
              <div className="mb-4 flex items-center gap-2">
                <AlertTriangle size={16} className="text-amber-500" />
                <h2 className="text-sm font-semibold text-espresso">{t("low_stock")}</h2>
                {low.length > 0 && <span className="badge badge-amber ms-auto">{low.length}</span>}
              </div>
              <div className="space-y-2">
                {low.length === 0 ? (
                  <div className="flex items-center gap-2 py-4 text-sm text-sage">
                    <span>✓</span> موجودی همه آیتم‌ها کافی است
                  </div>
                ) : low.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-sm">
                    <span className="font-medium text-espresso">{localized(r, "name", locale)}</span>
                    <span className="text-xs text-amber-700 font-semibold">{money(r.qty_on_hand, locale)} / {money(r.reorder_level, locale)} {r.unit}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
