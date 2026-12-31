import { createClient } from "@supabase/supabase-js";

/**
 * Supabase client with the service-role key, which skips row level security.
 * Server code only. Returns null when the keys are not set.
 */
export function serviceClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}
