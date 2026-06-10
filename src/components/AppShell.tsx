"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard, ShoppingCart, UtensilsCrossed,
  Package, Users, User, LogOut, ChevronRight,
  ClipboardList, BarChart3,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { Profile, Role } from "@/lib/types";
import { useI18n } from "@/i18n/provider";
import LangSwitch from "./LangSwitch";

type NavKey = "dashboard" | "orders_board" | "pos" | "menu" | "inventory" | "analytics" | "users" | "profile";
const NAV: { key: NavKey; href: string; roles: Role[]; Icon: any }[] = [
  { key: "dashboard",    href: "/dashboard", roles: ["owner","manager"], Icon: LayoutDashboard },
  { key: "orders_board", href: "/orders",    roles: ["owner","manager","cashier","waiter","barista"], Icon: ClipboardList },
  { key: "pos",          href: "/pos",       roles: ["owner","manager","cashier","waiter"], Icon: ShoppingCart },
  { key: "menu",         href: "/menu",      roles: ["owner","manager","barista"], Icon: UtensilsCrossed },
  { key: "inventory",    href: "/inventory", roles: ["owner","manager"], Icon: Package },
  { key: "analytics",    href: "/analytics", roles: ["owner","manager"], Icon: BarChart3 },
  { key: "users",        href: "/users",     roles: ["owner","manager"], Icon: Users },
  { key: "profile",      href: "/profile",   roles: ["owner","manager","cashier","waiter","barista"], Icon: User },
];

const ROLE_COLORS: Record<Role, string> = {
  owner:"badge-amber", manager:"badge-blue", cashier:"badge-green",
  waiter:"badge-gray", barista:"badge-amber",
};

function Avatar({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-caramel/20 text-sm font-bold text-caramel">
      {initials || "؟"}
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace("/login"); return; }
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      if (!data) { router.replace("/login"); return; }
      setProfile(data as Profile);
      setLoading(false);
    })();
  }, [router]);

  const signOut = async () => { await supabase.auth.signOut(); router.replace("/login"); };

  if (loading) return (
    <div className="grid h-screen place-items-center bg-sand">
      <div className="flex flex-col items-center gap-3 text-muted">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-caramel border-t-transparent" />
        <span className="text-sm">{t("loading")}</span>
      </div>
    </div>
  );
  if (!profile) return null;

  const items = NAV.filter((n) => n.roles.includes(profile.role));

  return (
    <div className="flex min-h-screen bg-sand">
      {/* Sidebar */}
      <aside className="flex w-56 shrink-0 flex-col bg-dark text-crema/90">
        {/* Logo */}
        <div className="px-5 py-5">
          <div className="flex items-center gap-2">
            <span className="text-2xl">☕</span>
            <div>
              <div className="text-sm font-bold text-white leading-tight">{t("app_name")}</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex flex-1 flex-col gap-0.5 px-3">
          {items.map(({ key, href, Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link key={key} href={href}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  active ? "nav-active text-white" : "text-crema/60 hover:bg-white/10 hover:text-white"
                }`}>
                <Icon size={16} className={active ? "text-white" : "text-crema/50 group-hover:text-white"} />
                {t(key)}
                {active && <ChevronRight size={12} className="ms-auto opacity-60" />}
              </Link>
            );
          })}
        </nav>

        {/* Language */}
        <div className="px-4 py-3">
          <LangSwitch />
        </div>

        {/* User card */}
        <div className="mx-3 mb-4 rounded-xl bg-white/5 p-3">
          <div className="flex items-center gap-2.5">
            <Avatar name={profile.full_name} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-white">{profile.full_name || t("profile")}</div>
              <div className={`mt-0.5 ${ROLE_COLORS[profile.role]}`}>{t(profile.role)}</div>
            </div>
          </div>
          <button onClick={signOut}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs text-crema/60 transition hover:bg-white/20 hover:text-white">
            <LogOut size={12} />{t("logout")}
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-x-hidden">
        <div className="p-6 animate-fade-in">{children}</div>
      </main>
    </div>
  );
}
