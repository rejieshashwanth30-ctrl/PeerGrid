import dns from 'node:dns';
import net from 'node:net';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
export const isDatabaseConfigured = Boolean(connectionString);

/**
 * Vercel serverless functions spawn multiple isolated Node instances on concurrent bursts.
 * Keeping pool max=5 and idleTimeout=10s per serverless instance prevents exhausting
 * Neon's pooler slots across concurrent lambdas, while a persistent server uses max=10.
 */
export const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.SERVERLESS,
);

export const DB_POOL_CONFIG = {
  max: IS_SERVERLESS ? 5 : 10,
  idleTimeoutMillis: IS_SERVERLESS ? 10_000 : 30_000,
  connectionTimeoutMillis: 8_000,
  statementTimeoutMs: 8_000,
  queryTimeoutMs: 8_000,
  allowExitOnIdle: IS_SERVERLESS,
} as const;

const fallbackResolver = new dns.Resolver();
fallbackResolver.setServers(['8.8.8.8', '1.1.1.1']);

const resilientLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, options, (err, address, family) => {
    if (!err) {
      callback(null, address, family);
      return;
    }

    fallbackResolver.resolve4(hostname, (resolveErr, addresses) => {
      if (resolveErr || !addresses || addresses.length === 0) {
        callback(err, '', 4);
        return;
      }
      if (options.all) {
        callback(
          null,
          addresses.map((ip) => ({ address: ip, family: 4 })),
        );
      } else {
        callback(null, addresses[0], 4);
      }
    });
  });
};

function createResilientSocket() {
  const socket = new net.Socket();
  const originalConnect = socket.connect.bind(socket);

  socket.connect = ((...args: unknown[]) => {
    if (typeof args[0] === 'number' && typeof args[1] === 'string') {
      const port = args[0];
      const host = args[1];
      return originalConnect({ port, host, lookup: resilientLookup });
    }
    return (originalConnect as (...a: unknown[]) => net.Socket)(...args);
  }) as typeof socket.connect;

  return socket;
}

export const pool = new Pool({
  connectionString: connectionString || 'postgresql://invalid:invalid@localhost:5432/invalid',
  ssl: connectionString
    ? {
        rejectUnauthorized: true,
      }
    : undefined,
  stream: createResilientSocket as unknown as () => net.Socket,
  max: DB_POOL_CONFIG.max,
  idleTimeoutMillis: DB_POOL_CONFIG.idleTimeoutMillis,
  connectionTimeoutMillis: DB_POOL_CONFIG.connectionTimeoutMillis,
  statement_timeout: DB_POOL_CONFIG.statementTimeoutMs,
  query_timeout: DB_POOL_CONFIG.queryTimeoutMs,
  allowExitOnIdle: DB_POOL_CONFIG.allowExitOnIdle,
});

// Prevent idle client errors from crashing the Node.js process
pool.on('error', (err) => {
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'db_pool_idle_error',
      code: (err as { code?: string }).code || 'UNKNOWN',
    }),
  );
});

const TRANSIENT_PG_CODES = new Set([
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now
  '57014', // query_canceled / statement_timeout
  '53300', // too_many_connections
  '08000',
  '08003',
  '08006',
  'ETIMEDOUT',
  'ECONNRESET',
  'ECONNREFUSED',
  'EAI_AGAIN',
  'ENOTFOUND',
]);

export function isTransientDbError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: string; message?: string };
  if (record.code && TRANSIENT_PG_CODES.has(record.code)) return true;
  const msg = (record.message || '').toLowerCase();
  return (
    msg.includes('timeout') ||
    msg.includes('connection terminated') ||
    msg.includes('too many clients') ||
    msg.includes('remaining connection slots') ||
    msg.includes('database_url is not configured')
  );
}

export async function testDatabaseConnection(): Promise<{ ok: boolean }> {
  if (!isDatabaseConfigured) {
    throw new Error('DATABASE_URL is not configured.');
  }
  await pool.query('SELECT 1');
  return { ok: true };
}
