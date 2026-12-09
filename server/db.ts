import dns from 'node:dns';
import net from 'node:net';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
export const isDatabaseConfigured = Boolean(connectionString);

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
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

export async function testDatabaseConnection(): Promise<{ ok: boolean; now: string }> {
  if (!isDatabaseConfigured) {
    throw new Error('DATABASE_URL is not configured.');
  }
  const result = await pool.query<{ now: Date }>('SELECT NOW() AS now');
  return {
    ok: true,
    now: result.rows[0].now.toISOString(),
  };
}
