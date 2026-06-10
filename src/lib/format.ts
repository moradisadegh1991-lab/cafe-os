import { Locale } from "@/i18n/config";

export function money(n: number | null | undefined, locale: Locale): string {
  if (n === null || n === undefined) return "—";
  const loc = locale === "fa" ? "fa-IR" : locale === "ar" ? "ar" : "en-US";
  return new Intl.NumberFormat(loc).format(Math.round(n));
}
