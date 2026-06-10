"use client";
import { createBrowserClient } from "@supabase/ssr";

// Provide safe fallbacks so Next.js build-time pre-render doesn't crash.
// At runtime on Vercel the real NEXT_PUBLIC_ values are always injected.
export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL    ?? "https://placeholder.supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder-anon-key"
);

export const CAFE_ID = process.env.NEXT_PUBLIC_CAFE_ID ?? "";
