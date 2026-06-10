export const locales = ["fa", "en", "ar"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "fa";
export const rtlLocales: Locale[] = ["fa", "ar"];
export const localeNames: Record<Locale, string> = { fa: "فارسی", en: "English", ar: "العربية" };
export const dirFor = (l: Locale) => (rtlLocales.includes(l) ? "rtl" : "ltr");
