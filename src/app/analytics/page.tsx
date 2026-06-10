"use client";
import { useEffect, useState } from "react";
import { BarChart3, Clock, CalendarDays, Timer } from "lucide-react";
import { supabase, CAFE_ID } from "@/lib/supabaseClient";
import { useI18n } from "@/i18n/provider";
import { money } from "@/lib/format";
import AppShell from "@/components/AppShell";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from "recharts";

const DOW_FA = ["یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه","شنبه"];
const DOW_EN = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const DOW_AR = ["الأحد","الإثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];

const Tip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-espresso p-3 text-xs text-white shadow-xl">
      <p className="mb-1 font-semibold opacity-70">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey}>{p.name}: {Number(p.value).toLocaleString()}</p>
      ))}
    </div>
  );
};

export default function AnalyticsPage() {
  const { t, locale } = useI18n();
  const [hourly, setHourly] = useState<any[]>([]);
  const [weekday, setWeekday] = useState<any[]>([]);
  const [prep, setPrep] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [{ data: h }, { data: w }, { data: p }] = await Promise.all([
        supabase.from("v_sales_hourly").select("*").eq("cafe_id", CAFE_ID).order("hour"),
        supabase.from("v_sales_weekday").select("*").eq("cafe_id", CAFE_ID).order("dow"),
        supabase.from("v_prep_times").select("*").eq("cafe_id", CAFE_ID)
          .order("created_at", { ascending: false }).limit(500),
      ]);
      setHourly(h ?? []); setWeekday(w ?? []); setPrep(p ?? []);
      setLoading(false);
    })();
  }, []);

  const DOW = locale === "fa" ? DOW_FA : locale === "ar" ? DOW_AR : DOW_EN;

  // ---- aggregates ----
  const avgPrep = prep.length
    ? prep.reduce((s, r) => s + Number(r.prep_minutes || 0), 0) / prep.length : 0;
  const maxPrep = prep.length ? Math.max(...prep.map((r) => Number(r.prep_minutes || 0))) : 0;
  const peakHour = hourly.length
    ? hourly.reduce((a, b) => (Number(b.revenue) > Number(a.revenue) ? b : a)) : null;
  const bestDay = weekday.length
    ? weekday.reduce((a, b) => (Number(b.revenue) > Number(a.revenue) ? b : a)) : null;

  const hourChart = Array.from({ length: 24 }, (_, h) => {
    const row = hourly.find((r) => Number(r.hour) === h);
    return { hour: `${h}`, [t("revenue")]: row ? Math.round(Number(row.revenue)) : 0, orders: row ? Number(row.orders) : 0 };
  }).filter((r) => Number(r.hour) >= 6); // cafe hours

  const dowChart = Array.from({ length: 7 }, (_, d) => {
    const row = weekday.find((r) => Number(r.dow) === d);
    return { day: DOW[d], [t("revenue")]: row ? Math.round(Number(row.revenue)) : 0,
             [t("profit")]: row ? Math.round(Number(row.profit)) : 0 };
  });

  // prep-time distribution buckets
  const buckets = [
    { label: "<5", min: 0, max: 5 }, { label: "5-10", min: 5, max: 10 },
    { label: "10-15", min: 10, max: 15 }, { label: "15-20", min: 15, max: 20 },
    { label: "20+", min: 20, max: 9999 },
  ].map((b) => ({
    bucket: `${b.label}′`,
    count: prep.filter((r) => Number(r.prep_minutes) >= b.min && Number(r.prep_minutes) < b.max).length,
  }));

  const peakHourIdx = peakHour ? Number(peakHour.hour) : -1;

  return (
    <AppShell>
      <div className="mb-6 flex items-center gap-2">
        <BarChart3 size={20} className="text-caramel" />
        <h1 className="text-xl font-bold text-espresso">{t("analytics")}</h1>
      </div>

      {loading ? (
        <div className="grid h-64 place-items-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-caramel border-t-transparent" />
        </div>
      ) : (
        <div className="space-y-6 animate-slide-up">
          {/* insight cards */}
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Insight icon={Timer} color="text-sage" bg="bg-sage/10"
              label={t("avg_prep")} value={`${avgPrep.toFixed(1)} ${t("minutes")}`} />
            <Insight icon={Clock} color="text-amber-600" bg="bg-amber-50"
              label={locale === "fa" ? "بیشترین زمان" : "Max prep"} value={`${maxPrep.toFixed(0)} ${t("minutes")}`} />
            <Insight icon={BarChart3} color="text-caramel" bg="bg-caramel/10"
              label={t("peak_hours")} value={peakHour ? `${peakHour.hour}:00` : "—"} />
            <Insight icon={CalendarDays} color="text-blue-600" bg="bg-blue-50"
              label={locale === "fa" ? "بهترین روز" : "Best day"} value={bestDay ? DOW[Number(bestDay.dow)] : "—"} />
          </div>

          {/* hourly */}
          <div className="card p-5">
            <h2 className="mb-4 text-sm font-semibold text-espresso">{t("peak_hours")}</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9DFD2" vertical={false} />
                  <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#9A8070" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#9A8070" }} axisLine={false} tickLine={false} width={55} />
                  <Tooltip content={<Tip />} />
                  <Bar dataKey={t("revenue")} radius={[5, 5, 0, 0]}>
                    {hourChart.map((r, i) => (
                      <Cell key={i} fill={Number(r.hour) === peakHourIdx ? "#C4933F" : "#E0CDA8"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* weekday */}
            <div className="card p-5">
              <h2 className="mb-4 text-sm font-semibold text-espresso">{t("by_weekday")}</h2>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dowChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9DFD2" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 9, fill: "#9A8070" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9A8070" }} axisLine={false} tickLine={false} width={55} />
                    <Tooltip content={<Tip />} />
                    <Bar dataKey={t("revenue")} fill="#C4933F" radius={[5, 5, 0, 0]} />
                    <Bar dataKey={t("profit")} fill="#5A7A4A" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* prep distribution */}
            <div className="card p-5">
              <h2 className="mb-1 text-sm font-semibold text-espresso">{t("prep_time")}</h2>
              <p className="mb-4 text-xs text-muted">
                {locale === "fa" ? `بر اساس ${prep.length} سفارش آماده‌شده` : `Based on ${prep.length} completed orders`}
              </p>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={buckets}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9DFD2" vertical={false} />
                    <XAxis dataKey="bucket" tick={{ fontSize: 10, fill: "#9A8070" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9A8070" }} axisLine={false} tickLine={false} width={30} allowDecimals={false} />
                    <Tooltip content={<Tip />} />
                    <Bar dataKey="count" name={t("orders")} fill="#8A5230" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function Insight({ icon: Icon, color, bg, label, value }: any) {
  return (
    <div className="card p-5">
      <div className={`mb-3 inline-flex rounded-xl p-2.5 ${bg}`}><Icon size={18} className={color} /></div>
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-1 text-xl font-bold ${color}`}>{value}</div>
    </div>
  );
}
