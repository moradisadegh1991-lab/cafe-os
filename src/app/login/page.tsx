"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useI18n } from "@/i18n/provider";
import LangSwitch from "@/components/LangSwitch";

export default function LoginPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true); setErr("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    router.replace("/dashboard");
  };

  return (
    <div className="grid min-h-screen place-items-center bg-sand p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center justify-between">
          <div className="text-2xl font-bold text-roast">☕ {t("app_name")}</div>
          <LangSwitch />
        </div>
        <div className="space-y-3">
          <input className="w-full" placeholder={t("email")} type="email"
            value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className="w-full" placeholder={t("password")} type="password"
            value={password} onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()} />
          {err && <p className="text-sm text-red-600">{err}</p>}
          <button onClick={submit} disabled={busy}
            className="w-full rounded-lg bg-roast py-2.5 font-medium text-white disabled:opacity-60">
            {busy ? t("loading") : t("sign_in")}
          </button>
        </div>
      </div>
    </div>
  );
}
