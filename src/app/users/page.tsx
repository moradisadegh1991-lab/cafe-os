"use client";
import { useEffect, useState } from "react";
import { Users, UserPlus, KeyRound, Trash2, X } from "lucide-react";
import { supabase, CAFE_ID } from "@/lib/supabaseClient";
import { useI18n } from "@/i18n/provider";
import { Profile, Role } from "@/lib/types";
import AppShell from "@/components/AppShell";

const ROLES: Role[] = ["owner", "manager", "cashier", "waiter", "barista"];
const ROLE_BADGE: Record<Role, string> = {
  owner: "badge-amber", manager: "badge-blue",
  cashier: "badge-green", waiter: "badge-gray", barista: "badge-amber",
};

async function adminApi(body: any) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch("/api/admin/users", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
    body: JSON.stringify(body),
  });
  return res.json();
}

function Avatar({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-caramel/20 text-sm font-bold text-caramel">
      {initials || "؟"}
    </div>
  );
}

export default function UsersPage() {
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [resetFor, setResetFor] = useState<Profile | null>(null);

  const load = async () => {
    const { data } = await supabase.from("profiles").select("*").eq("cafe_id", CAFE_ID).order("full_name");
    setRows((data ?? []) as Profile[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const update = async (id: string, patch: Partial<Profile>) => {
    await supabase.from("profiles").update(patch).eq("id", id); load();
  };

  const remove = async (u: Profile) => {
    if (!confirm(`${t("confirm_delete")} (${u.full_name})`)) return;
    const r = await adminApi({ action: "delete", user_id: u.id });
    if (r.error) alert(r.error);
    load();
  };

  return (
    <AppShell>
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-xl font-bold text-espresso">{t("users")}</h1>
        <span className="badge badge-gray">{rows.length}</span>
        <button onClick={() => setShowAdd(true)} className="btn-primary ms-auto !py-2 !px-3">
          <UserPlus size={15} />{t("add_user")}
        </button>
      </div>

      {loading ? (
        <div className="grid h-64 place-items-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-caramel border-t-transparent" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 animate-slide-up">
          {rows.map((u) => (
            <div key={u.id} className="card p-4 transition hover:shadow-card-hover">
              <div className="mb-3 flex items-center gap-3">
                <Avatar name={u.full_name} />
                <div className="min-w-0 flex-1">
                  <input className="!border-transparent !bg-transparent !px-0 !py-0 !text-sm !font-semibold !text-espresso hover:!border-crema focus:!border-caramel"
                    defaultValue={u.full_name}
                    onBlur={(e) => e.target.value !== u.full_name && update(u.id, { full_name: e.target.value })} />
                  <div className={`mt-1 ${ROLE_BADGE[u.role]}`}>{t(u.role)}</div>
                </div>
                <label className="relative inline-flex cursor-pointer items-center" title={t("active")}>
                  <input type="checkbox" className="sr-only" checked={u.is_active}
                    onChange={(e) => update(u.id, { is_active: e.target.checked })} />
                  <div className={`h-5 w-9 rounded-full transition ${u.is_active ? "bg-sage" : "bg-crema"}`}>
                    <div className={`mt-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${u.is_active ? "ms-4" : "ms-0.5"}`} />
                  </div>
                </label>
              </div>
              <select className="!text-xs" value={u.role}
                onChange={(e) => update(u.id, { role: e.target.value as Role })}>
                {ROLES.map((r) => <option key={r} value={r}>{t(r)}</option>)}
              </select>
              <div className="mt-3 flex gap-2 border-t border-crema pt-3">
                <button onClick={() => setResetFor(u)} className="btn-ghost flex-1 justify-center !py-1.5 text-xs">
                  <KeyRound size={12} />{t("reset_password")}
                </button>
                <button onClick={() => remove(u)} className="btn-ghost !py-1.5 !px-2.5 text-xs text-red-500 hover:bg-red-50">
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
          {rows.length === 0 && (
            <div className="col-span-full py-16 text-center text-sm text-muted">
              <Users size={32} className="mx-auto mb-3 text-crema" />—
            </div>
          )}
        </div>
      )}

      {showAdd && <AddUserModal onClose={() => { setShowAdd(false); load(); }} />}
      {resetFor && <ResetModal user={resetFor} onClose={() => setResetFor(null)} />}
    </AppShell>
  );
}

function AddUserModal({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const [form, setForm] = useState({ email: "", password: "", full_name: "", role: "waiter" as Role });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async () => {
    setBusy(true); setErr("");
    const r = await adminApi({ action: "create", ...form });
    setBusy(false);
    if (r.error) { setErr(r.error); return; }
    onClose();
  };

  return (
    <Modal onClose={onClose}>
      <div className="mb-5 flex items-center gap-2">
        <UserPlus size={18} className="text-caramel" />
        <h3 className="font-bold text-espresso">{t("add_user")}</h3>
      </div>
      <div className="space-y-3">
        <F label={t("name")}><input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></F>
        <F label={t("email")}><input type="email" dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></F>
        <F label={t("password")}><input type="text" dir="ltr" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></F>
        <F label={t("role")}>
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
            {ROLES.map((r) => <option key={r} value={r}>{t(r)}</option>)}
          </select>
        </F>
      </div>
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className="btn-secondary">{t("cancel")}</button>
        <button onClick={submit} disabled={busy} className="btn-primary">{busy ? "..." : t("save")}</button>
      </div>
    </Modal>
  );
}

function ResetModal({ user, onClose }: { user: Profile; onClose: () => void }) {
  const { t } = useI18n();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState(false);

  const submit = async () => {
    if (pw.length < 6) { setErr("≥ 6"); return; }
    setBusy(true); setErr("");
    const r = await adminApi({ action: "reset_password", user_id: user.id, new_password: pw });
    setBusy(false);
    if (r.error) { setErr(r.error); return; }
    setOk(true); setTimeout(onClose, 1200);
  };

  return (
    <Modal onClose={onClose}>
      <div className="mb-4 flex items-center gap-2">
        <KeyRound size={18} className="text-caramel" />
        <div>
          <h3 className="font-bold text-espresso">{t("reset_password")}</h3>
          <p className="text-xs text-muted">{user.full_name}</p>
        </div>
      </div>
      <F label={t("new_password")}>
        <input type="text" dir="ltr" value={pw} onChange={(e) => setPw(e.target.value)} />
      </F>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      {ok && <p className="mt-2 text-sm text-sage">✓</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className="btn-secondary">{t("cancel")}</button>
        <button onClick={submit} disabled={busy} className="btn-primary">{busy ? "..." : t("save")}</button>
      </div>
    </Modal>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-xs font-medium text-muted">{label}<div className="mt-1">{children}</div></label>;
}
function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-espresso/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl animate-slide-up" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
