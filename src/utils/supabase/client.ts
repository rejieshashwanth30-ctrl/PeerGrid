import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const supabaseKey = (
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)
)?.trim();

const missingKeys: string[] = [];
if (!supabaseUrl) missingKeys.push('VITE_SUPABASE_URL');
if (!supabaseKey) missingKeys.push('VITE_SUPABASE_PUBLISHABLE_KEY');

export const isSupabaseConfigured = missingKeys.length === 0;
export const supabaseConfigDiagnostic =
  missingKeys.length > 0 ? `Missing client env: ${missingKeys.join(', ')}` : null;

let browserClient: SupabaseClient | null = null;

export function createClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseKey) {
    if (typeof console !== 'undefined') {
      console.error(
        `[PeerGrid Auth] Supabase client not initialized (${supabaseConfigDiagnostic}). Configure these variables in your deployment environment.`,
      );
    }
    return null;
  }

  if (!browserClient) {
    browserClient = createSupabaseClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return browserClient;
}

export const supabase = createClient();
