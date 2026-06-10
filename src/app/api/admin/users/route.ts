import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

// Server-side admin client (service role key — NEVER exposed to the browser)
function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

// Verify the caller is an authenticated owner/manager of the cafe
async function requireManager(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;
  const admin = adminClient();
  const { data: { user }, error } = await admin.auth.getUser(token);
  if (error || !user) return null;
  const { data: profile } = await admin.from("profiles").select("*").eq("id", user.id).single();
  if (!profile || !["owner", "manager"].includes(profile.role) || !profile.is_active) return null;
  return { user, profile, admin };
}

export async function POST(req: NextRequest) {
  const ctx = await requireManager(req);
  if (!ctx) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const { admin, profile } = ctx;

  const body = await req.json();
  const { action } = body;

  try {
    // ---- create user ----
    if (action === "create") {
      const { email, password, full_name, role } = body;
      if (!email || !password) return NextResponse.json({ error: "EMAIL_PASSWORD_REQUIRED" }, { status: 400 });
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { full_name: full_name ?? "" },
      });
      if (error) throw error;
      // attach to this cafe with the requested role
      await admin.from("profiles").update({
        full_name: full_name ?? "", role: role ?? "waiter",
        cafe_id: profile.cafe_id, is_active: true,
      }).eq("id", data.user.id);
      return NextResponse.json({ ok: true, id: data.user.id });
    }

    // ---- reset password ----
    if (action === "reset_password") {
      const { user_id, new_password } = body;
      if (!user_id || !new_password) return NextResponse.json({ error: "MISSING_FIELDS" }, { status: 400 });
      const { error } = await admin.auth.admin.updateUserById(user_id, { password: new_password });
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    // ---- delete user ----
    if (action === "delete") {
      const { user_id } = body;
      if (!user_id) return NextResponse.json({ error: "MISSING_FIELDS" }, { status: 400 });
      if (user_id === ctx.user.id) return NextResponse.json({ error: "CANNOT_DELETE_SELF" }, { status: 400 });
      const { error } = await admin.auth.admin.deleteUser(user_id);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "UNKNOWN_ACTION" }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "SERVER_ERROR" }, { status: 500 });
  }
}
