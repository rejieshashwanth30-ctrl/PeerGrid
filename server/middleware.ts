import type express from 'express';
import { isTransientDbError } from './db.ts';

export class HttpError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

interface RateBucket {
  count: number;
  resetAt: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
}

const MAX_RATE_BUCKETS = 5_000;

export function createRateLimiter(options: RateLimiterOptions): express.RequestHandler {
  const buckets = new Map<string, RateBucket>();

  return (req, res, next) => {
    const now = Date.now();

    // Bound memory usage by pruning expired buckets if map grows large
    if (buckets.size > MAX_RATE_BUCKETS) {
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) {
          buckets.delete(key);
        }
      }
      if (buckets.size > MAX_RATE_BUCKETS) {
        buckets.clear();
      }
    }

    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : '') ||
      req.ip ||
      'unknown';

    // Key per IP + auth token prefix hash-free slice (only last 8 chars or 'anon') so shared campus NAT IPs don't starve different logged-in students
    const authHeader = req.header('authorization');
    const sessionTag =
      authHeader && authHeader.length > 16 ? authHeader.slice(-10) : 'anon';
    const key = `${options.keyPrefix}:${clientIp}:${sessionTag}`;

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, options.max - bucket.count);
    const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    res.setHeader('RateLimit-Limit', String(options.max));
    res.setHeader('RateLimit-Remaining', String(remaining));

    if (bucket.count > options.max) {
      metrics.status429 += 1;
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        code: 'RATE_LIMITED',
        error: 'Too many requests. Please wait a moment and try again.',
        retryAfterSeconds,
      });
      return;
    }

    next();
  };
}

// Tiered limiters calibrated for normal SKCET campus usage vs abusive loops
export const readRateLimit = createRateLimiter({
  windowMs: 60_000,
  max: 120,
  keyPrefix: 'read',
});

export const writeRateLimit = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  keyPrefix: 'write',
});

export const authSyncRateLimit = createRateLimiter({
  windowMs: 60_000,
  max: 20,
  keyPrefix: 'auth',
});

export const contactRateLimit = createRateLimiter({
  windowMs: 60_000,
  max: 15,
  keyPrefix: 'contact',
});

export const metrics = {
  requestCount: 0,
  status4xx: 0,
  status5xx: 0,
  status429: 0,
  dbErrors: 0,
  authFailures: 0,
  slowRequests: 0,
};

function getLatencyBucket(durationMs: number): string {
  if (durationMs < 200) return '<200ms';
  if (durationMs < 500) return '200-500ms';
  if (durationMs < 1000) return '500ms-1s';
  if (durationMs < 2000) return '1-2s';
  return '>2s';
}

export const observabilityMiddleware: express.RequestHandler = (req, res, next) => {
  const startNs = process.hrtime.bigint();
  metrics.requestCount += 1;

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
    const status = res.statusCode;

    if (status >= 400 && status < 500 && status !== 429) {
      metrics.status4xx += 1;
    } else if (status >= 500) {
      metrics.status5xx += 1;
    }
    if (status === 401 || status === 403) {
      metrics.authFailures += 1;
    }

    if (durationMs >= 500) {
      metrics.slowRequests += 1;
      console.warn(
        JSON.stringify({
          level: 'warn',
          event: 'slow_request',
          method: req.method,
          path: req.path,
          status,
          durationMs: Math.round(durationMs),
          bucket: getLatencyBucket(durationMs),
        }),
      );
    } else if (status >= 500) {
      console.error(
        JSON.stringify({
          level: 'error',
          event: 'server_error_response',
          method: req.method,
          path: req.path,
          status,
          durationMs: Math.round(durationMs),
        }),
      );
    }
  });

  next();
};

export function handleRouteError(
  err: unknown,
  req: express.Request,
  res: express.Response,
  fallbackMessage: string,
): void {
  if (res.headersSent) return;

  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: err.message,
      ...(err.code ? { code: err.code } : {}),
    });
    return;
  }

  const expressErr = err as { status?: number; statusCode?: number; type?: string };
  if (expressErr.type === 'entity.too.large' || expressErr.status === 413 || expressErr.statusCode === 413) {
    res.status(413).json({
      code: 'PAYLOAD_TOO_LARGE',
      error: 'Request payload is too large.',
    });
    return;
  }
  if (err instanceof SyntaxError && (expressErr.status === 400 || expressErr.type === 'entity.parse.failed')) {
    res.status(400).json({
      code: 'INVALID_JSON',
      error: 'Invalid JSON request body.',
    });
    return;
  }

  if (isTransientDbError(err)) {
    metrics.dbErrors += 1;
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'transient_db_error',
        method: req.method,
        path: req.path,
        code: (err as { code?: string }).code || 'DB_UNAVAILABLE',
      }),
    );
    res.status(503).json({
      code: 'SERVICE_UNAVAILABLE',
      error: 'The service is temporarily busy. Please try again.',
    });
    return;
  }

  console.error(
    JSON.stringify({
      level: 'error',
      event: 'unexpected_route_error',
      method: req.method,
      path: req.path,
      code: (err as { code?: string }).code || 'INTERNAL_ERROR',
    }),
  );
  res.status(500).json({ error: fallbackMessage });
}

export const globalErrorHandler: express.ErrorRequestHandler = (err, req, res, _next) => {
  handleRouteError(err, req, res, 'An unexpected error occurred. Please try again.');
};
