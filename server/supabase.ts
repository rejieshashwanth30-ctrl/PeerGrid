import { createHash } from 'node:crypto';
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

interface CachedTokenEntry {
  user: SupabaseAuthUser;
  expiresAt: number;
}

// Short-lived in-memory verified-token cache (hashed keys, bounded size) prevents repeated
// outbound Supabase HTTPS verification calls during bursts of read requests from one session.
const TOKEN_CACHE_TTL_MS = 25_000;
const MAX_TOKEN_CACHE_ENTRIES = 1_000;
const tokenCache = new Map<string, CachedTokenEntry>();

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function readJwtExpMs(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      exp?: number;
    };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export async function verifySupabaseAccessToken(
  accessToken: string,
  options: { bypassCache?: boolean } = {},
): Promise<SupabaseAuthUser | null> {
  if (!supabaseServer || !accessToken) return null;

  const now = Date.now();
  const jwtExpMs = readJwtExpMs(accessToken);
  if (jwtExpMs !== null && jwtExpMs <= now) {
    return null;
  }

  const key = hashToken(accessToken);
  if (!options.bypassCache) {
    const cached = tokenCache.get(key);
    if (cached && cached.expiresAt > now) {
      return cached.user;
    }
    if (cached) {
      tokenCache.delete(key);
    }
  }

  try {
    const timeoutPromise = new Promise<{ data: { user: null }; error: Error }>((resolve) => {
      const timer = setTimeout(() => {
        resolve({ data: { user: null }, error: new Error('Supabase verification timeout') });
      }, 5_000);
      timer.unref?.();
    });

    const result = await Promise.race([supabaseServer.auth.getUser(accessToken), timeoutPromise]);
    if (result.error || !result.data.user) {
      return null;
    }

    if (tokenCache.size >= MAX_TOKEN_CACHE_ENTRIES) {
      tokenCache.clear();
    }
    const maxCacheUntil = now + TOKEN_CACHE_TTL_MS;
    const cacheUntil = jwtExpMs ? Math.min(maxCacheUntil, jwtExpMs - 2_000) : maxCacheUntil;
    if (cacheUntil > now) {
      tokenCache.set(key, { user: result.data.user, expiresAt: cacheUntil });
    }

    return result.data.user;
  } catch {
    return null;
  }
}
