"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { Locale, defaultLocale, dirFor, locales } from "./config";
import fa from "@/../messages/fa.json";
import en from "@/../messages/en.json";
import ar from "@/../messages/ar.json";

const dicts: Record<Locale, Record<string, string>> = { fa, en, ar };

type Ctx = { locale: Locale; setLocale: (l: Locale) => void; t: (k: string) => string };
const I18nCtx = createContext<Ctx>({ locale: defaultLocale, setLocale: () => {}, t: (k) => k });

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(defaultLocale);

  useEffect(() => {
    const saved = (typeof window !== "undefined" && localStorage.getItem("locale")) as Locale | null;
    if (saved && locales.includes(saved)) setLocaleState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dirFor(locale);
  }, [locale]);

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    localStorage.setItem("locale", l);
  };

  const t = (k: string) => dicts[locale][k] ?? dicts[defaultLocale][k] ?? k;
  return <I18nCtx.Provider value={{ locale, setLocale, t }}>{children}</I18nCtx.Provider>;
}

export const useI18n = () => useContext(I18nCtx);

export function localized<T extends Record<string, any>>(row: T, base: string, locale: Locale): string {
  return row[`${base}_${locale}`] || row[`${base}_fa`] || row[`${base}_en`] || "";
}
