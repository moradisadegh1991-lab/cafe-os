"use client";
import { useEffect, useState } from "react";
import { User, Lock, Check } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useI18n } from "@/i18n/provider";
import { Profile, Role } from "@/lib/types";
import AppShell from "@/components/AppShell";

const ROLE_INFO: Record<Role, { badge: string; desc_fa: string }> = {
  owner:   { badge: "badge-amber", desc_fa: "دسترسی کامل به تمام بخش‌ها" },
  manager: { badge: "badge-blue",  desc_fa: "مدیریت منو، انبار، کاربران و گزارش‌ها" },
  cashier: { badge: "badge-green", desc_fa: "تسویه حساب و صندوق" },
  waiter:  { badge: "badge-gray",  desc_fa: "ثبت سفارش در صندوق" },
  barista: { badge: "badge-amber", desc_fa: "مشاهده منو و آماده‌سازی سفارش" },
};

export default function ProfilePage() {
  const { t, locale } = useI18n();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(false);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setEmail(user.email ?? "");
      const { data } = await supabase.from("profiles").select("*").eq("id", user!.id).single();
      if (data) { setProfile(data as Profile); setName(data.full_name); }
      setLoading(false);
    })();
  }, []);

  const saveName = async () => {
    if (!profile) return;
    await supabase.from("profiles").update({ full_name: name }).eq("id", profile.id);
    setSaved(true); setTimeout(() => setSaved(false), 2500);
  };

  const initials = name.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  if (loading) return (
    <AppShell>
      <div className="grid h-64 place-items-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-caramel border-t-transparent" />
      </div>
    </AppShell>
  );

  return (
    <AppShell>
      <h1 className="mb-6 text-xl font-bold text-espresso">
        {locale === "fa" ? "پروفایل من" : locale === "ar" ? "ملفي الشخصي" : "My Profile"}
      </h1>

      <div className="mx-auto max-w-lg space-y-5 animate-slide-up">
        {/* Avatar card */}
        <div className="card flex items-center gap-5 p-6">
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-caramel/15 text-3xl font-bold text-caramel">
            {initials || <User size={32} />}
          </div>
          <div>
            <div className="text-xl font-bold text-espresso">{name || "—"}</div>
            <div className="text-sm text-muted">{email}</div>
            {profile && (
              <div className={`mt-2 ${ROLE_INFO[profile.role].badge}`}>
                {t(profile.role)}
              </div>
            )}
          </div>
        </div>

        {/* Role info */}
        {profile && (
          <div className="card p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-espresso">
              <Lock size={14} className="text-caramel" />
              {locale === "fa" ? "سطح دسترسی" : locale === "ar" ? "مستوى الوصول" : "Access level"}
            </div>
            <p className="text-sm text-muted">{ROLE_INFO[profile.role].desc_fa}</p>
          </div>
        )}

        {/* Edit name */}
        <div className="card p-5">
          <div className="mb-4 text-sm font-semibold text-espresso">
            {locale === "fa" ? "ویرایش نام" : locale === "ar" ? "تغيير الاسم" : "Edit name"}
          </div>
          <div className="flex gap-2">
            <input className="flex-1" value={name} onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && saveName()} />
            <button onClick={saveName} className={`btn-primary !py-2 !px-4 ${saved ? "!bg-sage" : ""}`}>
              {saved ? <Check size={16} /> : t("save")}
            </button>
          </div>
        </div>

        {/* Password reset */}
        <div className="card p-5">
          <div className="mb-3 text-sm font-semibold text-espresso">
            {locale === "fa" ? "تغییر رمز عبور" : locale === "ar" ? "تغيير كلمة المرور" : "Change password"}
          </div>
          <button onClick={async () => {
            if (!email) return;
            await supabase.auth.resetPasswordForEmail(email);
            alert(locale === "fa" ? "لینک تغییر رمز به ایمیل شما ارسال شد" : "Password reset link sent to your email");
          }} className="btn-secondary text-sm">
            <Lock size={14} />
            {locale === "fa" ? "ارسال لینک تغییر رمز به ایمیل" : locale === "ar" ? "إرسال رابط إعادة تعيين كلمة المرور" : "Send reset link to email"}
          </button>
        </div>
      </div>
    </AppShell>
  );
}
