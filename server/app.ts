import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { DEFAULT_INSTITUTION } from '../src/config/institution.ts';
import type { NotificationItemData } from '../src/types/domain.ts';
import {
  ALLOWED_EMAIL_DOMAIN,
  isAllowedInstitutionEmail,
  normalizeEmail,
} from '../src/utils/emailDomain.ts';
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
  type UserRow,
} from './mappers.ts';
import { ensureSchema } from './schema.ts';
import { isServerSupabaseConfigured, verifySupabaseAccessToken } from './supabase.ts';

dotenv.config();

export const app = express();

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin requests (no Origin header) and dev localhost, or explicitly configured origins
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
      // Same-origin deployment on Vercel where Origin matches VERCEL_URL/VERCEL_PROJECT_PRODUCTION_URL
      const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
      if (vercelHost && origin === `https://${vercelHost}`) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
  }),
);

app.use(express.json());

let schemaInitPromise: Promise<void> | null = null;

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

const OPPORTUNITY_JOIN_SQL = `
  SELECT
    o.*,
    u.name AS author_name,
    u.department AS author_department,
    u.year AS author_year,
    u.email AS author_email,
    u.phone AS author_phone,
    u.show_email AS author_show_email,
    u.show_phone AS author_show_phone
  FROM opportunities o
  JOIN users u ON u.id = o.created_by_id
`;

async function resolveOrCreateSupabaseUser(
  supabaseId: string,
  email: string,
  fallbackName?: string,
): Promise<UserRow> {
  const normalized = normalizeEmail(email);
  if (!isAllowedInstitutionEmail(normalized, ALLOWED_EMAIL_DOMAIN)) {
    throw new Error('SKCET_EMAIL_REQUIRED');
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
        skills, interested_in, availability, show_email, show_phone,
        onboarding_completed
      )
      VALUES ($1, 'inst_skcet', $2, $3, '', '', '[]'::jsonb, '[]'::jsonb, 'Available', TRUE, FALSE, FALSE)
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
): Promise<UserRow | null> {
  const authHeader = req.header('authorization');
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (bearer) {
    const supabaseUser = await verifySupabaseAccessToken(bearer);
    if (supabaseUser?.email) {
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
    res.status(401).json({ error: 'Invalid or expired authentication session.' });
    return null;
  }

  res.status(401).json({ error: 'Authentication required.' });
  return null;
}

app.get('/api/health', async (_req, res) => {
  try {
    const db = await testDatabaseConnection();
    res.json({
      ok: true,
      databaseConfigured: isDatabaseConfigured,
      database: 'neon-postgresql',
      supabaseConfigured: isServerSupabaseConfigured,
      now: db.now,
    });
  } catch {
    res.status(503).json({
      ok: false,
      databaseConfigured: isDatabaseConfigured,
      supabaseConfigured: isServerSupabaseConfigured,
    });
  }
});

// Lazily ensure schema for all data routes in serverless or long-running mode
app.use('/api', async (req, res, next) => {
  if (req.path === '/health') {
    next();
    return;
  }
  try {
    await ensureSchemaOnce();
    next();
  } catch {
    res.status(503).json({ error: 'Database is temporarily unavailable.' });
  }
});

app.get('/api/institution', async (_req, res) => {
  try {
    const instRes = await pool.query<InstitutionRow>(
      'SELECT * FROM institutions ORDER BY created_at ASC LIMIT 1',
    );
    if (instRes.rows.length === 0) {
      res.status(404).json({ error: 'Institution configuration not found.' });
      return;
    }
    res.json({ institution: mapInstitution(instRes.rows[0]) });
  } catch {
    res.status(500).json({ error: 'Unable to load institution configuration.' });
  }
});

app.get('/api/bootstrap', async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const [instRes, usersRes, oppsRes, notifsRes, bookmarksRes] = await Promise.all([
      pool.query<InstitutionRow>('SELECT * FROM institutions ORDER BY created_at ASC LIMIT 1'),
      pool.query<UserRow>(
        "SELECT * FROM users WHERE onboarding_completed = TRUE AND TRIM(name) <> '' AND TRIM(department) <> '' AND TRIM(year) <> '' AND id <> $1 ORDER BY created_at DESC",
        [authUser.id],
      ),
      pool.query<OpportunityJoinedRow>(
        `${OPPORTUNITY_JOIN_SQL} WHERE o.status = 'active' OR o.created_by_id = $1 ORDER BY o.created_at DESC`,
        [authUser.id],
      ),
      pool.query<NotificationRow>(
        'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC',
        [authUser.id],
      ),
      pool.query<{ opportunity_id: string }>(
        'SELECT opportunity_id FROM opportunity_bookmarks WHERE user_id = $1',
        [authUser.id],
      ),
    ]);

    res.json({
      institution: mapInstitution(instRes.rows[0]),
      currentUser: mapUser(authUser),
      students: usersRes.rows.map(mapPublicStudent),
      opportunities: oppsRes.rows.map(mapOpportunity),
      notifications: notifsRes.rows.map(mapNotification),
      savedOpportunityIds: bookmarksRes.rows.map((r) => r.opportunity_id),
    });
  } catch {
    res.status(500).json({ error: 'Unable to load workspace data right now.' });
  }
});

app.post('/api/auth/supabase-sync', async (req, res) => {
  try {
    const authHeader = req.header('authorization');
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!bearer) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const verifiedUser = await verifySupabaseAccessToken(bearer);
    if (!verifiedUser?.email) {
      res.status(401).json({ error: 'Invalid authentication session.' });
      return;
    }

    const normalized = normalizeEmail(verifiedUser.email);
    if (!isAllowedInstitutionEmail(normalized, ALLOWED_EMAIL_DOMAIN)) {
      res.status(403).json({
        code: 'SKCET_EMAIL_REQUIRED',
        error: 'SKCET_EMAIL_REQUIRED',
      });
      return;
    }

    const fallbackName =
      (verifiedUser.user_metadata?.full_name as string | undefined) ||
      String(req.body?.name || '').trim() ||
      undefined;

    const userRow = await resolveOrCreateSupabaseUser(
      verifiedUser.id,
      normalized,
      fallbackName,
    );

    res.json({
      user: mapUser(userRow),
      profileComplete: isUserProfileComplete(userRow),
    });
  } catch {
    res.status(500).json({ error: 'Unable to sync your profile right now.' });
  }
});

app.post('/api/auth/onboarding', async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const {
      name,
      department,
      year,
      skills,
      interestedIn,
      availability,
      phone,
      showPhone,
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

    const result = await pool.query<UserRow>(
      `
        UPDATE users
        SET
          name = $2,
          department = $3,
          year = $4,
          skills = $5::jsonb,
          interested_in = $6::jsonb,
          availability = $7,
          phone = $8,
          show_email = TRUE,
          show_phone = $9,
          onboarding_completed = TRUE
        WHERE id = $1
        RETURNING *
      `,
      [
        authUser.id,
        cleanName,
        cleanDept,
        cleanYear,
        JSON.stringify(Array.isArray(skills) ? skills : []),
        JSON.stringify(Array.isArray(interestedIn) ? interestedIn : []),
        availability || 'Available',
        cleanPhone,
        Boolean(showPhone && cleanPhone),
      ],
    );

    res.json({ user: mapUser(result.rows[0]) });
  } catch {
    res.status(500).json({ error: 'Unable to save your profile right now. Please try again.' });
  }
});

app.patch('/api/users/me', async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const body = req.body;

    const updatedRes = await pool.query<UserRow>(
      `
        UPDATE users
        SET
          name = $2,
          department = $3,
          year = $4,
          bio = $5,
          skills = $6::jsonb,
          interested_in = $7::jsonb,
          availability = $8,
          phone = $9,
          show_email = $10,
          show_phone = $11,
          notif_new_opportunities = $12,
          notif_matching_opportunities = $13,
          notif_contact_requests = $14,
          notif_opportunity_updates = $15
        WHERE id = $1
        RETURNING *
      `,
      [
        authUser.id,
        body.name !== undefined ? String(body.name).trim() || authUser.name : authUser.name,
        body.department ?? authUser.department,
        body.year ?? authUser.year,
        body.bio !== undefined ? body.bio : authUser.bio,
        JSON.stringify(body.skills ?? authUser.skills),
        JSON.stringify(body.interestedIn ?? authUser.interested_in),
        body.availability ?? authUser.availability,
        body.phone !== undefined ? body.phone || null : authUser.phone,
        body.contactPreferences?.showEmail ?? authUser.show_email,
        body.contactPreferences?.showPhone ?? authUser.show_phone,
        body.notificationPreferences?.newOpportunities ?? authUser.notif_new_opportunities,
        body.notificationPreferences?.matchingOpportunities ?? authUser.notif_matching_opportunities,
        body.notificationPreferences?.contactRequests ?? authUser.notif_contact_requests,
        body.notificationPreferences?.opportunityUpdates ?? authUser.notif_opportunity_updates,
      ],
    );

    res.json({ user: mapUser(updatedRes.rows[0]) });
  } catch {
    res.status(500).json({ error: 'Unable to update preferences right now.' });
  }
});

app.get('/api/students', async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const result = await pool.query<UserRow>(
      "SELECT * FROM users WHERE onboarding_completed = TRUE AND TRIM(name) <> '' AND TRIM(department) <> '' AND TRIM(year) <> '' AND id <> $1 ORDER BY created_at DESC",
      [authUser.id],
    );
    res.json({ students: result.rows.map(mapPublicStudent) });
  } catch {
    res.status(500).json({ error: 'Unable to load students right now.' });
  }
});

app.get('/api/students/:id', async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const result = await pool.query<UserRow>(
      "SELECT * FROM users WHERE id = $1 AND onboarding_completed = TRUE AND TRIM(name) <> '' AND TRIM(department) <> '' AND TRIM(year) <> ''",
      [req.params.id],
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }
    res.json({ student: mapPublicStudent(result.rows[0]) });
  } catch {
    res.status(500).json({ error: 'Unable to load student profile right now.' });
  }
});

app.get('/api/opportunities', async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const result = await pool.query<OpportunityJoinedRow>(
      `${OPPORTUNITY_JOIN_SQL} WHERE o.status = 'active' OR o.created_by_id = $1 ORDER BY o.created_at DESC`,
      [authUser.id],
    );
    res.json({ opportunities: result.rows.map(mapOpportunity) });
  } catch {
    res.status(500).json({ error: 'Unable to load opportunities right now.' });
  }
});

app.get('/api/opportunities/:id', async (req, res) => {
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
  } catch {
    res.status(500).json({ error: 'Unable to load opportunity details right now.' });
  }
});

app.post('/api/opportunities', async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const {
      id: requestedId,
      title,
      type,
      lookingFor,
      roleNeeded,
      preferredDepartment,
      preferredYear,
      skills,
      description,
      availability,
      expiryDays,
      positionsAvailable,
    } = req.body;

    if (
      !String(title || '').trim() ||
      !String(roleNeeded || '').trim() ||
      !String(description || '').trim()
    ) {
      res.status(400).json({ error: 'Title, role needed, and description are required.' });
      return;
    }

    const id =
      typeof requestedId === 'string' && requestedId.startsWith('opp_')
        ? requestedId
        : `opp_${Date.now()}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + Number(expiryDays || 14) * 24 * 60 * 60 * 1000);

    await pool.query(
      `
        INSERT INTO opportunities (
          id, institution_id, title, type, looking_for, role_needed,
          preferred_department, preferred_year, skills, description,
          availability, positions_available, created_by_id,
          created_at, expires_at, status, interested_count, interested_student_ids
        )
        VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9::jsonb, $10,
          $11, $12, $13,
          $14, $15, 'active', 0, '[]'::jsonb
        )
      `,
      [
        id,
        authUser.institution_id,
        String(title).trim(),
        type,
        lookingFor,
        String(roleNeeded).trim(),
        preferredDepartment,
        preferredYear,
        JSON.stringify(Array.isArray(skills) ? skills : []),
        String(description).trim(),
        availability,
        Number(positionsAvailable || 1),
        authUser.id,
        now.toISOString(),
        expiresAt.toISOString(),
      ],
    );

    const createdRes = await pool.query<OpportunityJoinedRow>(
      `${OPPORTUNITY_JOIN_SQL} WHERE o.id = $1`,
      [id],
    );

    const normalizedSkills = new Set(
      (Array.isArray(skills) ? skills : []).map((s: unknown) => String(s).trim().toLowerCase()).filter(Boolean),
    );
    const cleanPrefDept = String(preferredDepartment || '').trim();
    const candidatesRes = await pool.query<UserRow>(
      "SELECT id, department, skills FROM users WHERE id <> $1 AND onboarding_completed = TRUE AND TRIM(name) <> '' AND TRIM(department) <> '' AND TRIM(year) <> '' AND notif_matching_opportunities = TRUE",
      [authUser.id],
    );
    const matchingRecipients = candidatesRes.rows.filter((candidate) => {
      const deptMatch = cleanPrefDept && cleanPrefDept !== 'Any' && candidate.department === cleanPrefDept;
      const candidateSkills = Array.isArray(candidate.skills) ? candidate.skills : [];
      const skillMatch = candidateSkills.some((s) => normalizedSkills.has(String(s).trim().toLowerCase()));
      return deptMatch || skillMatch;
    });

    if (matchingRecipients.length > 0) {
      const notifTitle = `New match: ${String(title).trim()}`;
      const notifMessage = `${authUser.name} posted a ${type || 'collaboration'} looking for ${String(roleNeeded).trim()}.`;
      const createdIso = now.toISOString();
      for (const recipient of matchingRecipients) {
        await pool.query(
          `
            INSERT INTO notifications (
              id, user_id, type, title, message, related_opportunity_id, created_at, read, action_url
            )
            VALUES ($1, $2, 'new_matching_opportunity', $3, $4, $5, $6, FALSE, $7)
          `,
          [
            `notif_${globalThis.crypto.randomUUID()}`,
            recipient.id,
            notifTitle,
            notifMessage,
            id,
            createdIso,
            `/opportunities/${id}`,
          ],
        );
      }
    }

    res.status(201).json({ opportunity: mapOpportunity(createdRes.rows[0]) });
  } catch {
    res.status(500).json({ error: 'Unable to post opportunity right now.' });
  }
});

app.patch('/api/opportunities/:id', async (req, res) => {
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
      res.status(403).json({ error: 'You do not have permission to edit this opportunity.' });
      return;
    }

    const body = req.body;

    await pool.query(
      `
        UPDATE opportunities
        SET
          title = $2,
          type = $3,
          looking_for = $4,
          role_needed = $5,
          preferred_department = $6,
          preferred_year = $7,
          skills = $8::jsonb,
          description = $9,
          availability = $10,
          status = $11
        WHERE id = $1 AND created_by_id = $12
      `,
      [
        existing.id,
        body.title !== undefined ? String(body.title).trim() : existing.title,
        body.type ?? existing.type,
        body.lookingFor ?? existing.looking_for,
        body.roleNeeded !== undefined ? String(body.roleNeeded).trim() : existing.role_needed,
        body.preferredDepartment ?? existing.preferred_department,
        body.preferredYear ?? existing.preferred_year,
        JSON.stringify(body.skills ?? existing.skills),
        body.description !== undefined ? String(body.description).trim() : existing.description,
        body.availability ?? existing.availability,
        body.status ?? existing.status,
        authUser.id,
      ],
    );

    let createdNotification: NotificationItemData | null = null;
    if (body.status === 'closed' && existing.status !== 'closed') {
      const notifId = `notif_${Date.now()}`;
      const notifRes = await pool.query<NotificationRow>(
        `
          INSERT INTO notifications (
            id, user_id, type, title, message, created_at, read, action_url, related_opportunity_id
          )
          VALUES ($1, $2, 'opportunity_closed', 'Opportunity closed', $3, NOW(), FALSE, '/my-posts', $4)
          RETURNING *
        `,
        [
          notifId,
          existing.created_by_id,
          `"${existing.title}" has been closed and moved out of active listings.`,
          existing.id,
        ],
      );
      createdNotification = mapNotification(notifRes.rows[0]);
    }

    const updatedRes = await pool.query<OpportunityJoinedRow>(
      `${OPPORTUNITY_JOIN_SQL} WHERE o.id = $1`,
      [existing.id],
    );

    res.json({
      opportunity: mapOpportunity(updatedRes.rows[0]),
      notification: createdNotification,
    });
  } catch {
    res.status(500).json({ error: 'Unable to update opportunity right now.' });
  }
});

app.post('/api/opportunities/:id/bookmark', async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const opportunityId = req.params.id;
    const existing = await pool.query(
      'SELECT 1 FROM opportunity_bookmarks WHERE user_id = $1 AND opportunity_id = $2',
      [authUser.id, opportunityId],
    );

    if (existing.rows.length > 0) {
      await pool.query(
        'DELETE FROM opportunity_bookmarks WHERE user_id = $1 AND opportunity_id = $2',
        [authUser.id, opportunityId],
      );
      res.json({ saved: false });
    } else {
      await pool.query(
        'INSERT INTO opportunity_bookmarks (user_id, opportunity_id) VALUES ($1, $2)',
        [authUser.id, opportunityId],
      );
      res.json({ saved: true });
    }
  } catch {
    res.status(500).json({ error: 'Unable to update bookmark right now.' });
  }
});

app.get('/api/notifications', async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const result = await pool.query<NotificationRow>(
      'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC',
      [authUser.id],
    );
    res.json({ notifications: result.rows.map(mapNotification) });
  } catch {
    res.status(500).json({ error: 'Unable to load notifications right now.' });
  }
});

app.patch('/api/notifications/:id/read', async (req, res) => {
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
  } catch {
    res.status(500).json({ error: 'Unable to update notification right now.' });
  }
});

app.patch('/api/notifications/read-all', async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    await pool.query('UPDATE notifications SET read = TRUE WHERE user_id = $1', [authUser.id]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Unable to mark notifications as read right now.' });
  }
});

app.post('/api/notifications/subscribe', async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const { endpoint, permissionState, userAgent } = req.body;
    const id = `sub_${Date.now()}`;
    const result = await pool.query(
      `
        INSERT INTO notification_subscriptions (id, user_id, endpoint, permission_state, user_agent)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `,
      [
        id,
        authUser.id,
        endpoint || 'https://push.peergrid.example/vapid-placeholder',
        permissionState,
        userAgent || null,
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
  } catch {
    res.status(500).json({ error: 'Unable to save notification subscription right now.' });
  }
});

app.post('/api/contact-requests', async (req, res) => {
  try {
    const authUser = await requireAuthenticatedUser(req, res);
    if (!authUser) return;

    const { recipientStudentId, opportunityId, channel, message } = req.body;
    const id = `creq_${Date.now()}`;

    await pool.query(
      `
        INSERT INTO contact_requests (id, sender_id, recipient_student_id, opportunity_id, channel, message)
        VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [
        id,
        authUser.id,
        recipientStudentId,
        opportunityId || null,
        channel || 'in_app',
        String(message || '').trim(),
      ],
    );

    let relatedOppTitle: string | null = null;
    if (opportunityId) {
      const oppRes = await pool.query<{
        title: string;
        interested_student_ids: string[];
      }>('SELECT title, interested_student_ids FROM opportunities WHERE id = $1', [opportunityId]);
      if (oppRes.rows.length > 0) {
        relatedOppTitle = oppRes.rows[0].title;
        const ids = oppRes.rows[0].interested_student_ids ?? [];
        if (!ids.includes(authUser.id)) {
          await pool.query(
            `
              UPDATE opportunities
              SET interested_count = interested_count + 1,
                  interested_student_ids = $2::jsonb
              WHERE id = $1
            `,
            [opportunityId, JSON.stringify([...ids, authUser.id])],
          );
        }
      }
    }

    if (recipientStudentId && recipientStudentId !== authUser.id) {
      const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const notifMessage = relatedOppTitle
        ? `${authUser.name} reached out regarding "${relatedOppTitle}".`
        : `${authUser.name} (${authUser.department}) sent you a collaboration request.`;
      await pool.query(
        `
          INSERT INTO notifications (
            id, user_id, type, title, message, created_at, read,
            action_url, related_opportunity_id, related_student_id
          )
          VALUES ($1, $2, 'contact_request', 'New contact request', $3, NOW(), FALSE, $4, $5, $6)
        `,
        [
          notifId,
          recipientStudentId,
          notifMessage,
          `/students/${authUser.id}`,
          opportunityId || null,
          authUser.id,
        ],
      );
    }

    res.status(201).json({ ok: true, id });
  } catch {
    res.status(500).json({ error: 'Unable to send collaboration request right now.' });
  }
});
