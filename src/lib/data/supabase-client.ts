"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Whether this build was given a Supabase project at all.
 *
 * `NEXT_PUBLIC_*` is inlined at build time, so for the Cloudflare deploy these
 * have to be set as *build* environment variables. Setting them afterwards
 * does nothing until the next deploy.
 */
export const cloudConfigured = Boolean(url && anonKey);

let client: SupabaseClient | null = null;

/** Throws rather than returning null, so a caller cannot forget the check. */
export function supabase(): SupabaseClient {
  if (!cloudConfigured) {
    throw new Error("Supabase is not configured; check cloudConfigured first.");
  }
  client ??= createClient(url!, anonKey!, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}
