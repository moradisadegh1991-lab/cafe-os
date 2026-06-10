"use client";
import { useI18n } from "@/i18n/provider";
import { locales, localeNames } from "@/i18n/config";

export default function LangSwitch() {
  const { locale, setLocale } = useI18n();
  return (
    <div className="flex gap-1 rounded-xl bg-white/10 p-1 text-xs">
      {locales.map((l) => (
        <button key={l} onClick={() => setLocale(l)}
          className={`flex-1 rounded-lg py-1 transition ${
            locale === l
              ? "bg-caramel font-semibold text-white shadow-sm"
              : "text-crema/60 hover:text-white"
          }`}>
          {localeNames[l]}
        </button>
      ))}
    </div>
  );
}
