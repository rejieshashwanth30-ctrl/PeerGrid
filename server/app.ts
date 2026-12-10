import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { DEFAULT_INSTITUTION } from '../src/config/institution.ts';
import {
  MATCH_SCORE_THRESHOLD,
  scoreInterestedToInviteMatch,
  scoreInviteToStudentMatch,
} from '../src/services/matchingEngine.ts';
import type { HackathonEntry, NotificationItemData, PostKind } from '../src/types/domain.ts';
import {
  ALLOWED_EMAIL_DOMAIN,
  isAllowedInstitutionEmail,
  normalizeEmail,
} from '../src/utils/emailDomain.ts';
import { buildTelHref, buildWhatsAppHref } from '../src/utils/phone.ts';
import { isDatabaseConfigured, pool, testDatabaseConnection } from './db.ts';
import {
  isUserProfileComplete,
  mapInstitution,
  mapNotification,
  mapOpportunity,
  mapPublicStudent,
  mapUser,
  type InstitutionRow,
  type NotificationRow,
  type OpportunityJoinedRow,
  type PublicStudentRow,
  type UserRow,
} from './mappers.ts';
import {
  authSyncRateLimit,
  contactRateLimit,
  globalErrorHandler,
  handleRouteError,
  HttpError,
  metrics,
  observabilityMiddleware,
  readRateLimit,
  writeRateLimit,
} from './middleware.ts';
import { ensureSchema } from './schema.ts';
import { isServerSupabaseConfigured, verifySupabaseAccessToken } from './supabase.ts';
import { createTeamsRouter, listRecentTeams } from './teams.ts';

dotenv.config();

export const app = express();
app.set('trust proxy', 1);

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (process.env.NODE_ENV !== 'production' && /^https?:\/\/localhost(:\d+)?$/.test(origin)) {
        callback(null, true);
        return;
      }
      if (allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
      if (vercelHost && origin === `https://${vercelHost}`) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
  }),
);

app.use(express.json({ limit: '64kb' }));
app.use(observabilityMiddleware);

// Prevent CDN/shared proxy caching of private student API responses
app.use('/api', (req, res, next) => {
  if (req.path === '/institution' && req.method === 'GET') {
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=60');
  } else {
    res.setHeader('Cache-Control', 'no-store, private');
  }
  next();
});

let schemaInitPromise: Promise<void> | null = null;
let cachedInstitution: ReturnType<typeof mapInstitution> | null = null;
let cachedInstitutionExpiresAt = 0;
const INSTITUTION_CACHE_TTL_MS = 5 * 60_000;

export async function ensureSchemaOnce(): Promise<void> {
  if (!isDatabaseConfigured) {
    throw new Error('DATABASE_URL is not configured.');
  }
  if (!schemaInitPromise) {
    schemaInitPromise = ensureSchema().catch((err) => {
      schemaInitPromise = null;
      throw err;
    });
  }
  await schemaInitPromise;
}

// Search/Discover list omits raw phone string; exposes gated flags only
const PUBLIC_STUDENT_LIST_COLUMNS = `
  id, institution_id, name,
  CASE WHEN show_email THEN email ELSE '' END AS email,
  NULL AS phone,
  (show_phone AND phone IS NOT NULL AND TRIM(phone) <> '') AS has_phone,
  department, year, skills, tools, interested_in, looking_for, availability, bio,
  show_email, show_phone,
  CASE WHEN show_phone THEN whatsapp_available ELSE FALSE END AS whatsapp_available,
  hackathon_participated, hackathon_count, hackathon_entries,
  created_at
`;

const PUBLIC_STUDENT_DETAIL_COLUMNS = `
  id, institution_id, name,
  CASE WHEN show_email THEN email ELSE '' END AS email,
  CASE WHEN show_phone THEN phone ELSE NULL END AS phone,
  (show_phone AND phone IS NOT NULL AND TRIM(phone) <> '') AS has_phone,
  department, year, skills, tools, interested_in, looking_for, availability, bio,
  show_email, show_phone,
  CASE WHEN show_phone THEN whatsapp_available ELSE FALSE END AS whatsapp_available,
  hackathon_participated, hackathon_count, hackathon_entries,
  created_at
`;

const OPPORTUNITY_JOIN_SQL = `
  SELECT
    o.id, o.institution_id, o.post_kind, o.title, o.type, o.looking_for, o.role_needed,
    o.preferred_department, o.preferred_year, o.skills, o.description, o.past_experience,
    o.availability, o.positions_available, o.created_by_id,
    o.created_at, o.expires_at, o.status, o.interested_count, o.interested_student_ids,
    u.name AS author_name,
    u.department AS author_department,
    u.year AS author_year,
    CASE WHEN u.show_email THEN u.email ELSE '' END AS author_email,
    NULL AS author_phone,
    (u.show_phone AND u.phone IS NOT NULL AND TRIM(u.phone) <> '') AS author_has_phone,
    u.show_email AS author_show_email,
    u.show_phone AS author_show_phone,
    CASE WHEN u.show_phone THEN u.whatsapp_available ELSE FALSE END AS author_whatsapp_available,
    u.hackathon_count AS author_hackathon_count
  FROM opportunities o
  JOIN users u ON u.id = o.created_by_id
`;

function parsePagination(
  query: express.Request['query'],
  defaultLimit = 20,
  maxLimit = 50,
): { page: number; limit: number; offset: number } {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(Math.floor(rawLimit), maxLimit)
      : defaultLimit;
  return { page, limit, offset: (page - 1) * limit };
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function sanitizeHackathonEntries(entries: unknown): HackathonEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries
    .slice(0, 12)
    .map<HackathonEntry | null>((entry, idx) => {
      const obj = (entry ?? {}) as Record<string, unknown>;
      const name = String(obj.name || '').trim().slice(0, 80);
      if (!name) return null;
      return {
        id: String(obj.id || `hack_${idx + 1}`).slice(0, 40),
        name,
        role: obj.role ? String(obj.role).trim().slice(0, 50) : undefined,
        year: obj.year ? String(obj.year).trim().slice(0, 20) : undefined,
        achievement: obj.achievement ? String(obj.achievement).trim().slice(0, 60) : undefined,
      };
    })
    .filter((item): item is HackathonEntry => Boolean(item));
}

function sanitizeStringArray(arr: unknown, maxItems = 25): string[] {
  if (!Array.isArray(arr)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of arr) {
    const clean = String(raw || '').trim().slice(0, 48);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

async function resolveOrCreateSupabaseUser(
  supabaseId: string,
  email: string,
  fallbackName?: string,
): Promise<UserRow> {
  const normalized = normalizeEmail(email);
  if (!isAllowedInstitutionEmail(normalized, ALLOWED_EMAIL_DOMAIN)) {
    throw new HttpError(403, 'SKCET_EMAIL_REQUIRED', 'SKCET_EMAIL_REQUIRED');
  }

  const existing = await pool.query<UserRow>(
    'SELECT * FROM users WHERE id = $1 OR LOWER(email) = $2 LIMIT 1',
    [supabaseId, normalized],
  );
  if (existing.rows.length > 0) {
    const row = existing.rows[0];
    if (!row.name?.trim() && fallbackName?.trim()) {
      const updated = await pool.query<UserRow>(
        'UPDATE users SET name = $2 WHERE id = $1 RETURNING *',
        [row.id, fallbackName.trim()],
      );
      return updated.rows[0];
    }
    return row;
  }

  const displayName = fallbackName?.trim() || '';

  const inserted = await pool.query<UserRow>(
    `
      INSERT INTO users (
        id, institution_id, name, email, department, year,
        skills, tools, interested_in, looking_for, availability, show_email, show_phone,
        whatsapp_available, hackathon_participated, hackathon_count, hackathon_entries,
        onboarding_completed
      )
      VALUES (
        $1, 'inst_skcet', $2, $3, '', '',
        '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 'Both', 'Available', TRUE, FALSE,
        FALSE, FALSE, 0, '[]'::jsonb, FALSE
      )
      ON CONFLICT (email) DO NOTHING
      RETURNING *
    `,
    [supabaseId, displayName, normalized],
  );

  if (inserted.rows.length > 0) {
    return inserted.rows[0];
  }

  const raced = await pool.query<UserRow>('SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1', [
    normalized,
  ]);
  return raced.rows[0];
}

async function requireAuthenticatedUser(
  req: express.Request,
  res: express.Response,
  options: { bypassTokenCache?: boolean } = {},
): Promise<UserRow | null> {
  const authHeader = req.header('authorization');
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!bearer) {
    res.status(401).json({ error: 'Authentication required.' });
    return null;
  }

  const supabaseUser = await verifySupabaseAccessToken(bearer, {
    bypassCache: options.bypassTokenCache,
  });
  if (!supabaseUser?.email) {
    res.status(401).json({ error: 'Invalid or expired authentication session.' });
    return null;
  }

  const normalized = normalizeEmail(supabaseUser.email);
  if (!isAllowedInstitutionEmail(normalized, ALLOWED_EMAIL_DOMAIN)) {
    res.status(403).json({
      code: 'SKCET_EMAIL_REQUIRED',
      error: 'SKCET_EMAIL_REQUIRED',
    });
    return null;
  }

  const fullName =
    (supabaseUser.user_metadata?.full_name as string | undefined) || undefined;
  return resolveOrCreateSupabaseUser(supabaseUser.id, normalized, fullName);
}

app.get('/api/health', async (_req, res) => {
  try {
    await testDatabaseConnection();
    res.json({
      status: 'ok',
      ok: true,
      databaseConfigured: isDatabaseConfigured,
      database: 'neon-postgresql',
      supabaseConfigured: isServerSupabaseConfigured,
      uptimeSeconds: Math.round(process.uptime()),
      metrics: {
        requests: metrics.requestCount,
        slowRequests: metrics.slowRequests,
        rateLimited: metrics.status429,
        serverErrors: metrics.status5xx,
        dbErrors: metrics.dbErrors,
      },
    });
  } catch {
    metrics.dbErrors += 1;
    res.status(503).json({
      status: 'degraded',
      ok: false,
      databaseConfigured: isDatabaseConfigured,
      supabaseConfigured: isServerSupabaseConfigured,
      error: 'The service is temporarily busy. Please try again.',
    });
  }
});

// Lazily ensure schema + indexes once per cold start
app.use('/api', async (req, res, next) => {
  if (req.path === '/health') {
    next();
    return;
  }
  try {
    await ensureSchemaOnce();
    next();
  } catch (err) {
    handleRouteError(err, req, res, 'Database is temporarily unavailable.');
  }
});

app.get('/api/institution', readRateLimit, async (req, res) => {
  try {
    const now = Date.now();
    if (cachedInstitution && cachedInstitutionExpiresAt > now) {
      res.json({ institution: cachedInstitution });
      return;
    }

    const instRes = await pool.query<InstitutionRow>(
      'SELECT * FROM institutions ORDER BY created_at ASC LIMIT 1',
    );
    if (instRes.rows.length === 0) {
      res.status(404).json({ error: 'Institution configuration not found.' });
      return;
    }
    cachedInstitution = mapInstitution(instRes.rows[0]);
    cachedInstitutionExpiresAt = now + INSTITUTION_CACHE_TTL_MS;
    res.json({ institution: cachedInstitution });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to load institution configuration.');
  }
});

app.get('/api/bootstrap', readRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const [instRes, invitesRes, interestedRes, notifsRes, unreadRes, bookmarksRes, recentTeams] =
      await Promise.all([
        pool.query<InstitutionRow>('SELECT * FROM institutions ORDER BY created_at ASC LIMIT 1'),
        pool.query<OpportunityJoinedRow>(
          `${OPPORTUNITY_JOIN_SQL} WHERE o.status = 'active' AND o.post_kind = 'INVITE' ORDER BY o.created_at DESC LIMIT 8`,
        ),
        pool.query<OpportunityJoinedRow>(
          `${OPPORTUNITY_JOIN_SQL} WHERE o.status = 'active' AND o.post_kind = 'INTERESTED' ORDER BY o.created_at DESC LIMIT 8`,
        ),
        pool.query<NotificationRow>(
          'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 25',
          [authUser.id],
        ),
        pool.query<{ unread_count: number }>(
          'SELECT COUNT(*)::int AS unread_count FROM notifications WHERE user_id = $1 AND read = FALSE',
          [authUser.id],
        ),
        pool.query<{ opportunity_id: string }>(
          'SELECT opportunity_id FROM opportunity_bookmarks WHERE user_id = $1 LIMIT 100',
          [authUser.id],
        ),
        listRecentTeams(authUser.id, 6),
      ]);

    const combinedOpps = [...invitesRes.rows, ...interestedRes.rows].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );

    res.json({
      institution: mapInstitution(instRes.rows[0]),
      currentUser: mapUser(authUser),
      opportunities: combinedOpps.map(mapOpportunity),
      teams: recentTeams,
      notifications: notifsRes.rows.map(mapNotification),
      unreadCount: unreadRes.rows[0]?.unread_count ?? 0,
      savedOpportunityIds: bookmarksRes.rows.map((r) => r.opportunity_id),
    });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to load workspace data right now.');
  }
});

app.post('/api/auth/supabase-sync', authSyncRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res, { bypassTokenCache: true });
    if (!authUser) return;

    const fallbackName = String(req.body?.name || '').trim();
    let resolvedUser = authUser;
    if (!authUser.name?.trim() && fallbackName) {
      const updated = await pool.query<UserRow>(
        'UPDATE users SET name = $2 WHERE id = $1 RETURNING *',
        [authUser.id, fallbackName],
      );
      resolvedUser = updated.rows[0];
    }

    res.json({
      user: mapUser(resolvedUser),
      profileComplete: isUserProfileComplete(resolvedUser),
    });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to sync your profile right now.');
  }
});

app.post('/api/auth/onboarding', writeRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res, { bypassTokenCache: true });
    if (!authUser) return;

    const {
      name,
      department,
      year,
      skills,
      tools,
      interestedIn,
      lookingFor,
      availability,
      phone,
      showPhone,
      whatsappAvailable,
      hackathonExperience,
    } = req.body;

    const cleanName = String(name || '').trim();
    const cleanDept = String(department || '').trim();
    const cleanYear = String(year || '').trim();

    if (!cleanName || !cleanDept || !cleanYear) {
      res.status(400).json({ error: 'Full name, department, and year are required.' });
      return;
    }

    if (
      !DEFAULT_INSTITUTION.departments.includes(
        cleanDept as (typeof DEFAULT_INSTITUTION.departments)[number],
      )
    ) {
      res.status(400).json({ error: 'Please select a valid department.' });
      return;
    }

    if (!DEFAULT_INSTITUTION.years.includes(cleanYear as (typeof DEFAULT_INSTITUTION.years)[number])) {
      res.status(400).json({ error: 'Please select a valid year.' });
      return;
    }

    const cleanPhone = typeof phone === 'string' && phone.trim() ? phone.trim() : null;
    const hackObj = (hackathonExperience ?? {}) as {
      participated?: boolean;
      count?: number;
      entries?: unknown;
    };
    const hackEntries = sanitizeHackathonEntries(hackObj.entries);
    const hackCount = Math.max(0, Math.min(99, Number(hackObj.count || hackEntries.length || 0)));
    const hackParticipated = Boolean(hackObj.participated || hackCount > 0 || hackEntries.length > 0);

    const result = await pool.query<UserRow>(
      `
        UPDATE users
        SET
          name = $2,
          department = $3,
          year = $4,
          skills = $5::jsonb,
          tools = $6::jsonb,
          interested_in = $7::jsonb,
          looking_for = $8,
          availability = $9,
          phone = $10,
          show_email = TRUE,
          show_phone = $11,
          whatsapp_available = $12,
          hackathon_participated = $13,
          hackathon_count = $14,
          hackathon_entries = $15::jsonb,
          onboarding_completed = TRUE
        WHERE id = $1
        RETURNING *
      `,
      [
        authUser.id,
        cleanName,
        cleanDept,
        cleanYear,
        JSON.stringify(sanitizeStringArray(skills)),
        JSON.stringify(sanitizeStringArray(tools)),
        JSON.stringify(sanitizeStringArray(interestedIn, 10)),
        lookingFor || 'Both',
        availability || 'Available',
        cleanPhone,
        Boolean(showPhone && cleanPhone),
        Boolean(whatsappAvailable && cleanPhone),
        hackParticipated,
        hackParticipated ? hackCount : 0,
        JSON.stringify(hackParticipated ? hackEntries : []),
      ],
    );

    res.json({ user: mapUser(result.rows[0]) });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to save your profile right now. Please try again.');
  }
});

app.patch('/api/users/me', writeRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const body = req.body;
    const nextPhone = body.phone !== undefined ? String(body.phone || '').trim() || null : authUser.phone;
    const nextShowPhone = body.contactPreferences?.showPhone ?? authUser.show_phone;
    const nextWhatsapp = body.contactPreferences?.whatsappAvailable ?? authUser.whatsapp_available;

    const hackPayload = body.hackathonExperience;
    const nextHackEntries =
      hackPayload !== undefined
        ? sanitizeHackathonEntries(hackPayload?.entries)
        : authUser.hackathon_entries;
    const nextHackCount =
      hackPayload !== undefined
        ? Math.max(0, Math.min(99, Number(hackPayload?.count ?? nextHackEntries.length ?? 0)))
        : authUser.hackathon_count;
    const nextHackParticipated =
      hackPayload !== undefined
        ? Boolean(hackPayload?.participated || nextHackCount > 0 || nextHackEntries.length > 0)
        : authUser.hackathon_participated;

    const updatedRes = await pool.query<UserRow>(
      `
        UPDATE users
        SET
          name = $2,
          department = $3,
          year = $4,
          bio = $5,
          skills = $6::jsonb,
          tools = $7::jsonb,
          interested_in = $8::jsonb,
          looking_for = $9,
          availability = $10,
          phone = $11,
          show_email = $12,
          show_phone = $13,
          whatsapp_available = $14,
          hackathon_participated = $15,
          hackathon_count = $16,
          hackathon_entries = $17::jsonb,
          notif_new_opportunities = $18,
          notif_matching_opportunities = $19,
          notif_contact_requests = $20,
          notif_opportunity_updates = $21
        WHERE id = $1
        RETURNING *
      `,
      [
        authUser.id,
        body.name !== undefined ? String(body.name).trim() || authUser.name : authUser.name,
        body.department ?? authUser.department,
        body.year ?? authUser.year,
        body.bio !== undefined ? body.bio : authUser.bio,
        JSON.stringify(body.skills !== undefined ? sanitizeStringArray(body.skills) : authUser.skills),
        JSON.stringify(body.tools !== undefined ? sanitizeStringArray(body.tools) : authUser.tools),
        JSON.stringify(
          body.interestedIn !== undefined
            ? sanitizeStringArray(body.interestedIn, 10)
            : authUser.interested_in,
        ),
        body.lookingFor ?? authUser.looking_for,
        body.availability ?? authUser.availability,
        nextPhone,
        body.contactPreferences?.showEmail ?? authUser.show_email,
        Boolean(nextShowPhone && nextPhone),
        Boolean(nextWhatsapp && nextPhone),
        nextHackParticipated,
        nextHackParticipated ? nextHackCount : 0,
        JSON.stringify(nextHackParticipated ? nextHackEntries : []),
        body.notificationPreferences?.newOpportunities ?? authUser.notif_new_opportunities,
        body.notificationPreferences?.matchingOpportunities ?? authUser.notif_matching_opportunities,
        body.notificationPreferences?.contactRequests ?? authUser.notif_contact_requests,
        body.notificationPreferences?.opportunityUpdates ?? authUser.notif_opportunity_updates,
      ],
    );

    res.json({ user: mapUser(updatedRes.rows[0]) });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to update preferences right now.');
  }
});

app.get('/api/students', readRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const { page, limit, offset } = parsePagination(req.query, 18, 30);
    const params: unknown[] = [authUser.id];
    const clauses: string[] = [
      'onboarding_completed = TRUE',
      "TRIM(name) <> ''",
      "TRIM(department) <> ''",
      "TRIM(year) <> ''",
      'id <> $1',
    ];

    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const department = typeof req.query.department === 'string' ? req.query.department.trim() : '';
    const year = typeof req.query.year === 'string' ? req.query.year.trim() : '';
    const skill = typeof req.query.skill === 'string' ? req.query.skill.trim() : '';
    const interestedIn =
      typeof req.query.interestedIn === 'string' ? req.query.interestedIn.trim() : '';
    const availability =
      typeof req.query.availability === 'string' ? req.query.availability.trim() : '';
    const minHackathons = Number(req.query.minHackathons);

    if (department && department !== 'All') {
      params.push(department);
      clauses.push(`department = $${params.length}`);
    }
    if (year && year !== 'All') {
      params.push(year);
      clauses.push(`year = $${params.length}`);
    }
    if (availability && availability !== 'All') {
      params.push(availability);
      clauses.push(`availability = $${params.length}`);
    }
    if (Number.isFinite(minHackathons) && minHackathons > 0) {
      params.push(Math.floor(minHackathons));
      clauses.push(`hackathon_count >= $${params.length}`);
    }
    if (skill && skill !== 'All') {
      params.push(skill);
      clauses.push(
        `(EXISTS (SELECT 1 FROM jsonb_array_elements_text(skills) s WHERE LOWER(s) = LOWER($${params.length})) OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(tools) t WHERE LOWER(t) = LOWER($${params.length})))`,
      );
    }
    if (interestedIn && interestedIn !== 'All') {
      params.push(JSON.stringify([interestedIn]));
      clauses.push(`interested_in @> $${params.length}::jsonb`);
    }
    if (q) {
      params.push(`%${escapeLikePattern(q.toLowerCase())}%`);
      const p = `$${params.length}`;
      clauses.push(
        `(LOWER(name) LIKE ${p} ESCAPE '\\' OR LOWER(department) LIKE ${p} ESCAPE '\\' OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(skills) s WHERE LOWER(s) LIKE ${p} ESCAPE '\\') OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(tools) t WHERE LOWER(t) LIKE ${p} ESCAPE '\\'))`,
      );
    }

    const whereSql = `WHERE ${clauses.join(' AND ')}`;
    const filterParams = [...params];

    params.push(limit);
    const limitIdx = `$${params.length}`;
    params.push(offset);
    const offsetIdx = `$${params.length}`;

    const [countRes, rowsRes] = await Promise.all([
      pool.query<{ total: number }>(`SELECT COUNT(*)::int AS total FROM users ${whereSql}`, filterParams),
      pool.query<PublicStudentRow>(
        `SELECT ${PUBLIC_STUDENT_LIST_COLUMNS} FROM users ${whereSql} ORDER BY created_at DESC LIMIT ${limitIdx} OFFSET ${offsetIdx}`,
        params,
      ),
    ]);

    const total = countRes.rows[0]?.total ?? 0;
    const students = rowsRes.rows.map(mapPublicStudent);

    res.json({
      students,
      total,
      page,
      limit,
      hasMore: offset + students.length < total,
    });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to load students right now.');
  }
});

app.get('/api/students/:id', readRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const result = await pool.query<PublicStudentRow>(
      `SELECT ${PUBLIC_STUDENT_DETAIL_COLUMNS} FROM users WHERE id = $1 AND onboarding_completed = TRUE AND TRIM(name) <> '' AND TRIM(department) <> '' AND TRIM(year) <> ''`,
      [req.params.id],
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }
    const mapped = mapPublicStudent(result.rows[0]);
    // Do not expose raw phone string in standard profile JSON unless needed; direct actions use /connect
    res.json({ student: { ...mapped, phone: undefined } });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to load student profile right now.');
  }
});

// Backend-authorized Connect actions: Call (tel:) / WhatsApp (wa.me) / Email
app.get('/api/students/:id/connect', contactRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const result = await pool.query<{
      id: string;
      name: string;
      email: string;
      phone: string | null;
      show_email: boolean;
      show_phone: boolean;
      whatsapp_available: boolean;
    }>(
      `
        SELECT id, name, email, phone, show_email, show_phone, whatsapp_available
        FROM users
        WHERE id = $1
          AND onboarding_completed = TRUE
          AND TRIM(name) <> ''
          AND TRIM(department) <> ''
          AND TRIM(year) <> ''
      `,
      [req.params.id],
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }

    const target = result.rows[0];
    const canEmail = Boolean(target.show_email && target.email);
    const telHref = target.show_phone ? buildTelHref(target.phone) : null;
    const whatsappHref =
      target.show_phone && target.whatsapp_available
        ? buildWhatsAppHref(
            target.phone,
            `Hi ${target.name.split(' ')[0]}, I found your profile on LetJoin (SKCET) and would like to connect for a collaboration.`,
          )
        : null;

    res.json({
      studentId: target.id,
      name: target.name,
      canEmail,
      email: canEmail ? target.email : undefined,
      canCall: Boolean(telHref),
      telHref: telHref ?? undefined,
      canWhatsApp: Boolean(whatsappHref),
      whatsappHref: whatsappHref ?? undefined,
    });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to load contact options right now.');
  }
});

app.get('/api/opportunities', readRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const { page, limit, offset } = parsePagination(req.query, 12, 30);
    const mine = req.query.mine === 'true';
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const postKindFilter =
      typeof req.query.postKind === 'string' ? req.query.postKind.trim().toUpperCase() : '';

    const params: unknown[] = [];
    const clauses: string[] = [];

    if (mine) {
      params.push(authUser.id);
      clauses.push(`o.created_by_id = $${params.length}`);
      if (statusFilter === 'active') {
        clauses.push(`o.status = 'active'`);
      } else if (statusFilter === 'expired') {
        clauses.push(`o.status <> 'active'`);
      }
    } else {
      clauses.push(`o.status = 'active'`);
    }

    if (postKindFilter === 'INVITE' || postKindFilter === 'INTERESTED') {
      params.push(postKindFilter);
      clauses.push(`o.post_kind = $${params.length}`);
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';
    const department = typeof req.query.department === 'string' ? req.query.department.trim() : '';
    const year = typeof req.query.year === 'string' ? req.query.year.trim() : '';
    const skill = typeof req.query.skill === 'string' ? req.query.skill.trim() : '';
    const availability =
      typeof req.query.availability === 'string' ? req.query.availability.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'newest';

    if (type && type !== 'All') {
      params.push(type);
      clauses.push(`o.type = $${params.length}`);
    }
    if (department && department !== 'All') {
      params.push(department);
      clauses.push(
        `(o.preferred_department = $${params.length} OR o.preferred_department = 'Any' OR u.department = $${params.length})`,
      );
    }
    if (year && year !== 'All') {
      params.push(year);
      clauses.push(`(o.preferred_year = $${params.length} OR o.preferred_year = 'Any')`);
    }
    if (availability && availability !== 'All') {
      params.push(availability);
      clauses.push(`o.availability = $${params.length}`);
    }
    if (skill && skill !== 'All') {
      params.push(skill);
      clauses.push(
        `EXISTS (SELECT 1 FROM jsonb_array_elements_text(o.skills) s WHERE LOWER(s) = LOWER($${params.length}))`,
      );
    }
    if (q) {
      params.push(`%${escapeLikePattern(q.toLowerCase())}%`);
      const p = `$${params.length}`;
      clauses.push(
        `(LOWER(o.title) LIKE ${p} ESCAPE '\\' OR LOWER(o.role_needed) LIKE ${p} ESCAPE '\\' OR LOWER(o.description) LIKE ${p} ESCAPE '\\' OR LOWER(u.name) LIKE ${p} ESCAPE '\\' OR LOWER(u.department) LIKE ${p} ESCAPE '\\' OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(o.skills) s WHERE LOWER(s) LIKE ${p} ESCAPE '\\'))`,
      );
    }

    const whereSql = `WHERE ${clauses.join(' AND ')}`;
    const filterParams = [...params];

    let orderSql = 'ORDER BY o.created_at DESC';
    if (sort === 'expiring' || sort === 'expiring_soon') {
      orderSql = 'ORDER BY o.expires_at ASC, o.created_at DESC';
    } else if (sort === 'relevant') {
      params.push(authUser.department);
      const deptIdx = `$${params.length}`;
      params.push(authUser.year);
      const yearIdx = `$${params.length}`;
      params.push(JSON.stringify(authUser.skills ?? []));
      const skillsIdx = `$${params.length}`;
      orderSql = `ORDER BY (
        (CASE WHEN o.preferred_department = ${deptIdx} THEN 2 WHEN o.preferred_department = 'Any' THEN 1 ELSE 0 END) +
        (CASE WHEN o.preferred_year = ${yearIdx} OR o.preferred_year = 'Any' THEN 2 ELSE 0 END) +
        (SELECT COUNT(*)::int * 3 FROM jsonb_array_elements_text(o.skills) s WHERE s = ANY(SELECT jsonb_array_elements_text(${skillsIdx}::jsonb)))
      ) DESC, o.created_at DESC`;
    }

    params.push(limit);
    const limitIdx = `$${params.length}`;
    params.push(offset);
    const offsetIdx = `$${params.length}`;

    const [countRes, rowsRes] = await Promise.all([
      pool.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM opportunities o JOIN users u ON u.id = o.created_by_id ${whereSql}`,
        filterParams,
      ),
      pool.query<OpportunityJoinedRow>(
        `${OPPORTUNITY_JOIN_SQL} ${whereSql} ${orderSql} LIMIT ${limitIdx} OFFSET ${offsetIdx}`,
        params,
      ),
    ]);

    const total = countRes.rows[0]?.total ?? 0;
    const opportunities = rowsRes.rows.map(mapOpportunity);

    res.json({
      opportunities,
      total,
      page,
      limit,
      hasMore: offset + opportunities.length < total,
    });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to load opportunities right now.');
  }
});

app.get('/api/opportunities/:id', readRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const result = await pool.query<OpportunityJoinedRow>(
      `${OPPORTUNITY_JOIN_SQL} WHERE o.id = $1`,
      [req.params.id],
    );
    if (
      result.rows.length === 0 ||
      (result.rows[0].status !== 'active' && result.rows[0].created_by_id !== authUser.id)
    ) {
      res.status(404).json({ error: 'Opportunity not found' });
      return;
    }
    res.json({ opportunity: mapOpportunity(result.rows[0]) });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to load opportunity details right now.');
  }
});

app.post('/api/opportunities', writeRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const {
      id: requestedId,
      postKind: rawPostKind,
      title,
      type,
      lookingFor,
      roleNeeded,
      preferredDepartment,
      preferredYear,
      skills,
      description,
      pastExperience,
      availability,
      expiryDays,
      positionsAvailable,
    } = req.body;

    const postKind: PostKind =
      String(rawPostKind || 'INVITE').toUpperCase() === 'INTERESTED' ? 'INTERESTED' : 'INVITE';

    const cleanTitle = String(title || '').trim();
    const cleanRoleNeeded = String(roleNeeded || (postKind === 'INTERESTED' ? type : '')).trim();
    const cleanDescription = String(description || '').trim();
    const cleanPastExperience = pastExperience ? String(pastExperience).trim().slice(0, 500) : null;

    if (!cleanTitle || !cleanRoleNeeded || !cleanDescription) {
      res.status(400).json({ error: 'Title, focus/role, and description are required.' });
      return;
    }

    // Server-side double-submit protection: reuse existing post if submitted twice within 15s
    const duplicateCheck = await pool.query<{ id: string }>(
      `
        SELECT id FROM opportunities
        WHERE created_by_id = $1
          AND post_kind = $2
          AND status = 'active'
          AND LOWER(TRIM(title)) = LOWER($3)
          AND LOWER(TRIM(role_needed)) = LOWER($4)
          AND created_at >= NOW() - INTERVAL '15 seconds'
        ORDER BY created_at DESC
        LIMIT 1
      `,
      [authUser.id, postKind, cleanTitle, cleanRoleNeeded],
    );

    if (duplicateCheck.rows.length > 0) {
      const existingRes = await pool.query<OpportunityJoinedRow>(
        `${OPPORTUNITY_JOIN_SQL} WHERE o.id = $1`,
        [duplicateCheck.rows[0].id],
      );
      res.status(200).json({ opportunity: mapOpportunity(existingRes.rows[0]) });
      return;
    }

    const id =
      typeof requestedId === 'string' && requestedId.startsWith('opp_')
        ? requestedId
        : `opp_${globalThis.crypto.randomUUID().slice(0, 12)}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + Number(expiryDays || 14) * 24 * 60 * 60 * 1000);
    const cleanSkills = sanitizeStringArray(skills, 15);
    const cleanPrefDept = String(preferredDepartment || 'Any').trim() || 'Any';
    const cleanPrefYear = String(preferredYear || 'Any').trim() || 'Any';
    const cleanAvailability = String(availability || 'This Week').trim();

    await pool.query(
      `
        INSERT INTO opportunities (
          id, institution_id, post_kind, title, type, looking_for, role_needed,
          preferred_department, preferred_year, skills, description, past_experience,
          availability, positions_available, created_by_id,
          created_at, expires_at, status, interested_count, interested_student_ids
        )
        VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10::jsonb, $11, $12,
          $13, $14, $15,
          $16, $17, 'active', 0, '[]'::jsonb
        )
      `,
      [
        id,
        authUser.institution_id,
        postKind,
        cleanTitle,
        type,
        lookingFor || (postKind === 'INTERESTED' ? 'Collaborator' : 'Team Member'),
        cleanRoleNeeded,
        cleanPrefDept,
        cleanPrefYear,
        JSON.stringify(cleanSkills),
        cleanDescription,
        cleanPastExperience,
        cleanAvailability,
        postKind === 'INTERESTED' ? 1 : Math.max(1, Math.min(20, Number(positionsAvailable || 1))),
        authUser.id,
        now.toISOString(),
        expiresAt.toISOString(),
      ],
    );

    const createdRes = await pool.query<OpportunityJoinedRow>(
      `${OPPORTUNITY_JOIN_SQL} WHERE o.id = $1`,
      [id],
    );

    // Two-Way Cross-Department Deterministic Matching + single batched INSERT
    // Isolated in try/catch so notification issues never break post creation (graceful degradation).
    try {
      const createdIso = now.toISOString();

      if (postKind === 'INVITE') {
        // Scenario 1: INVITE -> notify relevant INTERESTED / matching students (cross-department allowed)
        const [candidatesRes, interestedPostsRes] = await Promise.all([
          pool.query<{
            id: string;
            department: string;
            year: string;
            skills: string[];
            tools: string[];
            interested_in: string[];
            availability: string;
          }>(
            `
              SELECT id, department, year, skills, tools, interested_in, availability
              FROM users
              WHERE id <> $1
                AND onboarding_completed = TRUE
                AND TRIM(name) <> ''
                AND TRIM(department) <> ''
                AND TRIM(year) <> ''
                AND notif_matching_opportunities = TRUE
                AND availability <> 'Not Available'
              ORDER BY created_at DESC
              LIMIT 1000
            `,
            [authUser.id],
          ),
          pool.query<{
            created_by_id: string;
            type: string;
            skills: string[];
            title: string;
          }>(
            `
              SELECT created_by_id, type, skills, title
              FROM opportunities
              WHERE post_kind = 'INTERESTED'
                AND status = 'active'
                AND created_by_id <> $1
              ORDER BY created_at DESC
              LIMIT 1000
            `,
            [authUser.id],
          ),
        ]);

        const postsByUser = new Map<
          string,
          Array<{ type: string; skills: string[]; title?: string }>
        >();
        for (const p of interestedPostsRes.rows) {
          const list = postsByUser.get(p.created_by_id) ?? [];
          list.push({ type: p.type, skills: p.skills ?? [], title: p.title });
          postsByUser.set(p.created_by_id, list);
        }

        const scoredRecipients = candidatesRes.rows
          .map((candidate) => ({
            userId: candidate.id,
            score: scoreInviteToStudentMatch(
              {
                type,
                skills: cleanSkills,
                preferredDepartment: cleanPrefDept,
                preferredYear: cleanPrefYear,
                availability: cleanAvailability,
                title: cleanTitle,
                roleNeeded: cleanRoleNeeded,
              },
              {
                department: candidate.department,
                year: candidate.year,
                skills: candidate.skills ?? [],
                tools: candidate.tools ?? [],
                interestedIn: candidate.interested_in ?? [],
                availability: candidate.availability,
              },
              postsByUser.get(candidate.id) ?? [],
            ),
          }))
          .filter((item) => item.score >= MATCH_SCORE_THRESHOLD)
          .sort((a, b) => b.score - a.score)
          .slice(0, 250);

        if (scoredRecipients.length > 0) {
          const recipientIds = scoredRecipients.map((r) => r.userId);
          const notifTitle = 'New Invite matching your interests';
          const notifMessage = `${authUser.name} (${authUser.department}) posted "${cleanTitle}" looking for ${cleanRoleNeeded}.`;

          await pool.query(
            `
              INSERT INTO notifications (
                id, user_id, type, title, message, related_opportunity_id, related_student_id,
                created_at, read, action_url
              )
              SELECT
                'notif_' || md5($1 || ':' || recipient_id || ':new_matching_opportunity'),
                recipient_id,
                'new_matching_opportunity',
                $2,
                $3,
                $1,
                $4,
                $5,
                FALSE,
                $6
              FROM unnest($7::text[]) AS recipient_id
              ON CONFLICT DO NOTHING
            `,
            [
              id,
              notifTitle,
              notifMessage,
              authUser.id,
              createdIso,
              `/opportunities/${id}`,
              recipientIds,
            ],
          );
        }
      } else {
        // Scenario 2: INTERESTED -> notify relevant INVITE creators (cross-department allowed)
        const inviteCandidatesRes = await pool.query<{
          id: string;
          created_by_id: string;
          type: string;
          skills: string[];
          preferred_department: string;
          preferred_year: string;
          availability: string;
          title: string;
          role_needed: string;
        }>(
          `
            SELECT
              o.id, o.created_by_id, o.type, o.skills, o.preferred_department,
              o.preferred_year, o.availability, o.title, o.role_needed
            FROM opportunities o
            JOIN users u ON u.id = o.created_by_id
            WHERE o.post_kind = 'INVITE'
              AND o.status = 'active'
              AND o.created_by_id <> $1
              AND u.notif_matching_opportunities = TRUE
            ORDER BY o.created_at DESC
            LIMIT 1000
          `,
          [authUser.id],
        );

        const bestByCreator = new Map<string, number>();
        for (const invite of inviteCandidatesRes.rows) {
          const score = scoreInterestedToInviteMatch(
            {
              type,
              skills: cleanSkills,
              availability: cleanAvailability,
              title: cleanTitle,
              roleNeeded: cleanRoleNeeded,
              department: authUser.department,
              year: authUser.year,
              interestedIn: authUser.interested_in ?? [],
            },
            {
              type: invite.type,
              skills: invite.skills ?? [],
              preferredDepartment: invite.preferred_department,
              preferredYear: invite.preferred_year,
              availability: invite.availability,
              title: invite.title,
              roleNeeded: invite.role_needed,
            },
          );
          if (score >= MATCH_SCORE_THRESHOLD) {
            const prev = bestByCreator.get(invite.created_by_id) ?? 0;
            if (score > prev) {
              bestByCreator.set(invite.created_by_id, score);
            }
          }
        }

        const creatorIds = Array.from(bestByCreator.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 250)
          .map(([creatorId]) => creatorId);

        if (creatorIds.length > 0) {
          const notifTitle = 'A student is interested in opportunities like yours';
          const notifMessage = `${authUser.name} (${authUser.department}) posted "${cleanTitle}" (${type}).`;

          await pool.query(
            `
              INSERT INTO notifications (
                id, user_id, type, title, message, related_opportunity_id, related_student_id,
                created_at, read, action_url
              )
              SELECT
                'notif_' || md5($1 || ':' || creator_id || ':interested_match'),
                creator_id,
                'interested_match',
                $2,
                $3,
                $1,
                $4,
                $5,
                FALSE,
                $6
              FROM unnest($7::text[]) AS creator_id
              ON CONFLICT DO NOTHING
            `,
            [
              id,
              notifTitle,
              notifMessage,
              authUser.id,
              createdIso,
              `/opportunities/${id}`,
              creatorIds,
            ],
          );
        }
      }
    } catch (notifErr) {
      console.warn(
        JSON.stringify({
          level: 'warn',
          event: 'opportunity_notification_batch_failed',
          code: (notifErr as { code?: string }).code || 'NOTIF_ERR',
        }),
      );
    }

    res.status(201).json({ opportunity: mapOpportunity(createdRes.rows[0]) });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to post right now.');
  }
});

app.patch('/api/opportunities/:id', writeRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const existingRes = await pool.query<OpportunityJoinedRow>(
      `${OPPORTUNITY_JOIN_SQL} WHERE o.id = $1`,
      [req.params.id],
    );
    if (existingRes.rows.length === 0) {
      res.status(404).json({ error: 'Opportunity not found' });
      return;
    }

    const existing = existingRes.rows[0];
    if (existing.created_by_id !== authUser.id) {
      res.status(403).json({ error: 'You do not have permission to edit this post.' });
      return;
    }

    const body = req.body;
    const isClosing = body.status === 'closed' && existing.status !== 'closed';
    let createdNotification: NotificationItemData | null = null;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      await client.query(
        `
          UPDATE opportunities
          SET
            post_kind = $2,
            title = $3,
            type = $4,
            looking_for = $5,
            role_needed = $6,
            preferred_department = $7,
            preferred_year = $8,
            skills = $9::jsonb,
            description = $10,
            past_experience = $11,
            availability = $12,
            positions_available = $13,
            status = $14
          WHERE id = $1
        `,
        [
          existing.id,
          body.postKind ?? existing.post_kind,
          body.title !== undefined ? String(body.title).trim() : existing.title,
          body.type ?? existing.type,
          body.lookingFor ?? existing.looking_for,
          body.roleNeeded !== undefined ? String(body.roleNeeded).trim() : existing.role_needed,
          body.preferredDepartment ?? existing.preferred_department,
          body.preferredYear ?? existing.preferred_year,
          JSON.stringify(
            body.skills !== undefined ? sanitizeStringArray(body.skills, 15) : existing.skills,
          ),
          body.description !== undefined ? String(body.description).trim() : existing.description,
          body.pastExperience !== undefined
            ? String(body.pastExperience || '').trim().slice(0, 500) || null
            : existing.past_experience,
          body.availability ?? existing.availability,
          body.positionsAvailable !== undefined
            ? Math.max(1, Math.min(20, Number(body.positionsAvailable)))
            : existing.positions_available,
          body.status ?? existing.status,
        ],
      );

      if (isClosing && authUser.notif_opportunity_updates) {
        const notifId = `notif_${globalThis.crypto.randomUUID().slice(0, 12)}`;
        const notifRes = await client.query<NotificationRow>(
          `
            INSERT INTO notifications (
              id, user_id, type, title, message, created_at, read, action_url, related_opportunity_id
            )
            VALUES ($1, $2, 'opportunity_closed', 'Post closed', $3, NOW(), FALSE, '/my-posts', $4)
            ON CONFLICT DO NOTHING
            RETURNING *
          `,
          [
            notifId,
            existing.created_by_id,
            `"${existing.title}" has been closed and moved out of active listings.`,
            existing.id,
          ],
        );
        if (notifRes.rows.length > 0) {
          createdNotification = mapNotification(notifRes.rows[0]);
        }
      }

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK').catch(() => {});
      throw txErr;
    } finally {
      client.release();
    }

    const updatedRes = await pool.query<OpportunityJoinedRow>(
      `${OPPORTUNITY_JOIN_SQL} WHERE o.id = $1`,
      [existing.id],
    );

    res.json({
      opportunity: mapOpportunity(updatedRes.rows[0]),
      notification: createdNotification,
    });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to update post right now.');
  }
});

app.delete('/api/opportunities/:id', writeRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const existingRes = await pool.query<{ created_by_id: string }>(
      'SELECT created_by_id FROM opportunities WHERE id = $1',
      [req.params.id],
    );
    if (existingRes.rows.length === 0) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }
    if (existingRes.rows[0].created_by_id !== authUser.id) {
      res.status(403).json({ error: 'You do not have permission to delete this post.' });
      return;
    }

    await pool.query('DELETE FROM opportunities WHERE id = $1 AND created_by_id = $2', [
      req.params.id,
      authUser.id,
    ]);
    res.json({ ok: true, id: req.params.id });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to delete post right now.');
  }
});

app.post('/api/opportunities/:id/bookmark', writeRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const opportunityId = req.params.id;
    const oppExists = await pool.query('SELECT 1 FROM opportunities WHERE id = $1', [opportunityId]);
    if (oppExists.rows.length === 0) {
      res.status(404).json({ error: 'Opportunity not found' });
      return;
    }

    const deleted = await pool.query(
      'DELETE FROM opportunity_bookmarks WHERE user_id = $1 AND opportunity_id = $2 RETURNING opportunity_id',
      [authUser.id, opportunityId],
    );

    if (deleted.rows.length > 0) {
      res.json({ saved: false });
      return;
    }

    await pool.query(
      'INSERT INTO opportunity_bookmarks (user_id, opportunity_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [authUser.id, opportunityId],
    );
    res.json({ saved: true });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to update bookmark right now.');
  }
});

app.get('/api/notifications', readRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const { page, limit, offset } = parsePagination(req.query, 30, 50);

    const [countsRes, rowsRes] = await Promise.all([
      pool.query<{ total: number; unread_count: number }>(
        `
          SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE read = FALSE)::int AS unread_count
          FROM notifications
          WHERE user_id = $1
        `,
        [authUser.id],
      ),
      pool.query<NotificationRow>(
        'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
        [authUser.id, limit, offset],
      ),
    ]);

    const total = countsRes.rows[0]?.total ?? 0;
    const unreadCount = countsRes.rows[0]?.unread_count ?? 0;
    const notifications = rowsRes.rows.map(mapNotification);

    res.json({
      notifications,
      unreadCount,
      total,
      page,
      limit,
      hasMore: offset + notifications.length < total,
    });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to load notifications right now.');
  }
});

app.patch('/api/notifications/:id/read', writeRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const updated = await pool.query(
      'UPDATE notifications SET read = TRUE WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, authUser.id],
    );
    if (updated.rows.length === 0) {
      res.status(404).json({ error: 'Notification not found' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to update notification right now.');
  }
});

app.patch('/api/notifications/read-all', writeRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    await pool.query('UPDATE notifications SET read = TRUE WHERE user_id = $1 AND read = FALSE', [
      authUser.id,
    ]);
    res.json({ ok: true });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to mark notifications as read right now.');
  }
});

app.post('/api/notifications/subscribe', writeRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const { endpoint, permissionState, userAgent } = req.body;
    const cleanEndpoint = String(
      endpoint || 'https://push.peergrid.example/vapid-placeholder',
    ).trim();
    const id = `sub_${globalThis.crypto.randomUUID().slice(0, 12)}`;

    const result = await pool.query(
      `
        INSERT INTO notification_subscriptions (id, user_id, endpoint, permission_state, user_agent)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (user_id, endpoint)
        DO UPDATE SET
          permission_state = EXCLUDED.permission_state,
          user_agent = EXCLUDED.user_agent,
          subscribed_at = NOW()
        RETURNING *
      `,
      [
        id,
        authUser.id,
        cleanEndpoint,
        String(permissionState || 'default'),
        userAgent ? String(userAgent).slice(0, 255) : null,
      ],
    );

    res.status(201).json({
      subscription: {
        id: result.rows[0].id,
        userId: result.rows[0].user_id,
        endpoint: result.rows[0].endpoint,
        permissionState: result.rows[0].permission_state,
        subscribedAt: new Date(result.rows[0].subscribed_at).toISOString(),
        userAgent: result.rows[0].user_agent ?? undefined,
      },
    });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to save notification subscription right now.');
  }
});

app.post('/api/connections', contactRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const { receiverId, opportunityId, status } = req.body;
    const cleanReceiverId = String(receiverId || '').trim();
    const cleanOppId = opportunityId ? String(opportunityId).trim() : null;
    const nextStatus =
      status === 'ACCEPTED' || status === 'DECLINED' ? status : 'PENDING';

    if (!cleanReceiverId) {
      res.status(400).json({ error: 'Receiver is required.' });
      return;
    }
    if (cleanReceiverId === authUser.id) {
      res.status(400).json({ error: 'You cannot connect with yourself.' });
      return;
    }

    const receiverCheck = await pool.query('SELECT 1 FROM users WHERE id = $1 AND onboarding_completed = TRUE', [
      cleanReceiverId,
    ]);
    if (receiverCheck.rows.length === 0) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }

    const connId = `conn_${globalThis.crypto.randomUUID().slice(0, 12)}`;
    const result = await pool.query<{
      id: string;
      sender_id: string;
      receiver_id: string;
      opportunity_id: string | null;
      status: string;
      created_at: Date;
    }>(
      `
        INSERT INTO connections (id, sender_id, receiver_id, opportunity_id, status)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (sender_id, receiver_id)
        DO UPDATE SET
          status = EXCLUDED.status,
          opportunity_id = COALESCE(EXCLUDED.opportunity_id, connections.opportunity_id)
        RETURNING *
      `,
      [connId, authUser.id, cleanReceiverId, cleanOppId, nextStatus],
    );

    const row = result.rows[0];
    res.status(201).json({
      connection: {
        id: row.id,
        senderId: row.sender_id,
        receiverId: row.receiver_id,
        opportunityId: row.opportunity_id ?? undefined,
        status: row.status,
        createdAt: row.created_at.toISOString(),
      },
    });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to update connection right now.');
  }
});

app.post('/api/contact-requests', contactRateLimit, async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const { recipientStudentId, opportunityId, channel, message } = req.body;
    const cleanRecipientId = String(recipientStudentId || '').trim();
    const cleanOppId = opportunityId ? String(opportunityId).trim() : null;
    const cleanMessage = String(message || '').trim();

    if (!cleanRecipientId) {
      res.status(400).json({ error: 'Recipient student is required.' });
      return;
    }
    if (cleanRecipientId === authUser.id) {
      res.status(400).json({ error: 'You cannot send a contact request to yourself.' });
      return;
    }

    const id = `creq_${globalThis.crypto.randomUUID().slice(0, 12)}`;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const recipientCheck = await client.query<{ id: string }>(
        'SELECT id FROM users WHERE id = $1 AND onboarding_completed = TRUE',
        [cleanRecipientId],
      );
      if (recipientCheck.rows.length === 0) {
        throw new HttpError(404, 'Student not found');
      }

      // Duplicate submission protection within 30s window
      const recentDup = await client.query(
        `
          SELECT 1 FROM contact_requests
          WHERE sender_id = $1
            AND recipient_student_id = $2
            AND COALESCE(opportunity_id, '') = COALESCE($3, '')
            AND created_at >= NOW() - INTERVAL '30 seconds'
          LIMIT 1
        `,
        [authUser.id, cleanRecipientId, cleanOppId],
      );
      if (recentDup.rows.length > 0) {
        throw new HttpError(
          409,
          'You already sent a collaboration request to this student a moment ago.',
        );
      }

      await client.query(
        `
          INSERT INTO contact_requests (id, sender_id, recipient_student_id, opportunity_id, channel, message)
          VALUES ($1, $2, $3, $4, $5, $6)
        `,
        [
          id,
          authUser.id,
          cleanRecipientId,
          cleanOppId,
          channel || 'in_app',
          cleanMessage.slice(0, 500),
        ],
      );

      await client.query(
        `
          INSERT INTO connections (id, sender_id, receiver_id, opportunity_id, status)
          VALUES ($1, $2, $3, $4, 'PENDING')
          ON CONFLICT (sender_id, receiver_id) DO NOTHING
        `,
        [`conn_${globalThis.crypto.randomUUID().slice(0, 12)}`, authUser.id, cleanRecipientId, cleanOppId],
      );

      let relatedOppTitle: string | null = null;
      if (cleanOppId) {
        const oppRes = await client.query<{
          title: string;
          interested_student_ids: string[];
        }>(
          'SELECT title, interested_student_ids FROM opportunities WHERE id = $1 FOR UPDATE',
          [cleanOppId],
        );
        if (oppRes.rows.length > 0) {
          relatedOppTitle = oppRes.rows[0].title;
          const ids = oppRes.rows[0].interested_student_ids ?? [];
          if (!ids.includes(authUser.id)) {
            await client.query(
              `
                UPDATE opportunities
                SET interested_count = interested_count + 1,
                    interested_student_ids = $2::jsonb
                WHERE id = $1
              `,
              [cleanOppId, JSON.stringify([...ids, authUser.id])],
            );
          }
        }
      }

      const notifId = `notif_${globalThis.crypto.randomUUID().slice(0, 12)}`;
      const notifMessage = relatedOppTitle
        ? `${authUser.name} wants to connect regarding "${relatedOppTitle}".`
        : `${authUser.name} (${authUser.department}) wants to connect with you.`;

      await client.query(
        `
          INSERT INTO notifications (
            id, user_id, type, title, message, created_at, read,
            action_url, related_opportunity_id, related_student_id
          )
          VALUES ($1, $2, 'contact_request', 'Connection request', $3, NOW(), FALSE, $4, $5, $6)
        `,
        [
          notifId,
          cleanRecipientId,
          notifMessage,
          `/students/${authUser.id}`,
          cleanOppId,
          authUser.id,
        ],
      );

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK').catch(() => {});
      throw txErr;
    } finally {
      client.release();
    }

    res.status(201).json({ ok: true, id });
  } catch (err) {
    handleRouteError(err, req, res, 'Unable to send collaboration request right now.');
  }
});

app.use('/api', createTeamsRouter(requireAuthenticatedUser));

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use(globalErrorHandler);
