import { createClient, type User as SupabaseAuthUser } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY;

export const isServerSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabaseServer =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      })
    : null;

export async function verifySupabaseAccessToken(
  accessToken: string,
): Promise<SupabaseAuthUser | null> {
  if (!supabaseServer || !accessToken) return null;
  const { data, error } = await supabaseServer.auth.getUser(accessToken);
  if (error || !data.user) return null;
  return data.user;
}
