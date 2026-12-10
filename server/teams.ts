import express from 'express';
import { TEAM_CATEGORY_OPTIONS } from '../src/config/institution.ts';
import type {
  AvailabilityStatus,
  DepartmentCode,
  Team,
  TeamCategory,
  TeamJoinRequest,
  TeamJoinRequestStatus,
  TeamMember,
  TeamRole,
  TeamStatus,
  YearOfStudy,
} from '../src/types/domain.ts';
import { pool } from './db.ts';
import type { UserRow } from './mappers.ts';
import { HttpError, handleRouteError, readRateLimit, writeRateLimit } from './middleware.ts';

type RequireAuthFn = (
  req: express.Request,
  res: express.Response,
) => Promise<UserRow | null>;

interface TeamRow {
  id: string;
  institution_id: string;
  creator_id: string;
  creator_name: string;
  creator_department: DepartmentCode;
  creator_year: YearOfStudy;
  name: string;
  building: string;
  description: string;
  category: TeamCategory;
  status: TeamStatus;
  creator_role_id: string | null;
  deadline: Date | string | null;
  start_date: Date | string | null;
  expected_duration: string | null;
  created_at: Date | string;
  updated_at: Date | string;
  published_at: Date | string | null;
}

interface TeamRoleRow {
  id: string;
  team_id: string;
  name: string;
  required_count: number;
  filled_count: number;
  created_at: Date | string;
}

interface TeamMemberJoinedRow {
  id: string;
  team_id: string;
  user_id: string;
  role_id: string;
  role_name: string;
  is_creator: boolean;
  name: string;
  department: DepartmentCode;
  year: YearOfStudy;
  availability: AvailabilityStatus;
  joined_at: Date | string;
}

interface TeamJoinRequestJoinedRow {
  id: string;
  team_id: string;
  team_name?: string;
  team_category?: TeamCategory;
  team_status?: TeamStatus;
  user_id: string;
  role_id: string;
  role_name: string;
  message: string | null;
  status: TeamJoinRequestStatus;
  rejection_reason: string | null;
  created_at: Date | string;
  responded_at: Date | string | null;
  applicant_name?: string;
  applicant_department?: DepartmentCode;
  applicant_year?: YearOfStudy;
  applicant_skills?: string[];
  applicant_availability?: AvailabilityStatus;
  applicant_hackathon_count?: number;
}

function toIso(value: Date | string | null | undefined): string | undefined {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function parsePagination(
  query: express.Request['query'],
  defaultLimit = 12,
  maxLimit = 30,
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

function sanitizeOptionalDate(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const parsed = new Date(String(raw));
  if (Number.isNaN(parsed.getTime())) {
    throw new HttpError(400, 'Please enter a valid date.', 'INVALID_DATE');
  }
  return parsed.toISOString();
}

function normalizeRolesInput(
  rawRoles: unknown,
): Array<{ id?: string; name: string; requiredCount: number }> {
  if (!Array.isArray(rawRoles) || rawRoles.length === 0) {
    throw new HttpError(400, 'Add at least one team role requirement.', 'ROLE_REQUIRED');
  }
  if (rawRoles.length > 12) {
    throw new HttpError(400, 'A team can define up to 12 roles.', 'TOO_MANY_ROLES');
  }

  const seenNames = new Set<string>();
  const normalized: Array<{ id?: string; name: string; requiredCount: number }> = [];

  for (const item of rawRoles) {
    const obj = (item ?? {}) as { id?: unknown; name?: unknown; requiredCount?: unknown };
    const name = String(obj.name || '').trim().slice(0, 60);
    const requiredCount = Number(obj.requiredCount);

    if (!name) {
      throw new HttpError(400, 'Every role must have a name.', 'INVALID_ROLE');
    }
    const lower = name.toLowerCase();
    if (seenNames.has(lower)) {
      throw new HttpError(400, `Duplicate role "${name}" is not allowed.`, 'DUPLICATE_ROLE');
    }
    if (!Number.isInteger(requiredCount) || requiredCount < 1 || requiredCount > 25) {
      throw new HttpError(
        400,
        `Role "${name}" must require between 1 and 25 members.`,
        'INVALID_ROLE_COUNT',
      );
    }
    seenNames.add(lower);
    normalized.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : undefined,
      name,
      requiredCount,
    });
  }

  return normalized;
}

function mapRole(row: TeamRoleRow): TeamRole {
  return {
    id: row.id,
    teamId: row.team_id,
    name: row.name,
    requiredCount: row.required_count,
    filledCount: row.filled_count,
    openCount: Math.max(0, row.required_count - row.filled_count),
    createdAt: toIso(row.created_at)!,
  };
}

function mapMember(row: TeamMemberJoinedRow): TeamMember {
  return {
    id: row.id,
    teamId: row.team_id,
    userId: row.user_id,
    roleId: row.role_id,
    roleName: row.role_name,
    isCreator: Boolean(row.is_creator),
    name: row.name,
    department: row.department,
    year: row.year,
    availability: row.availability,
    joinedAt: toIso(row.joined_at)!,
  };
}

function mapJoinRequest(row: TeamJoinRequestJoinedRow): TeamJoinRequest {
  return {
    id: row.id,
    teamId: row.team_id,
    teamName: row.team_name,
    teamCategory: row.team_category,
    teamStatus: row.team_status,
    userId: row.user_id,
    roleId: row.role_id,
    roleName: row.role_name,
    message: row.message ?? undefined,
    status: row.status,
    rejectionReason: row.rejection_reason ?? undefined,
    createdAt: toIso(row.created_at)!,
    respondedAt: toIso(row.responded_at),
    applicant: row.applicant_name
      ? {
          id: row.user_id,
          name: row.applicant_name,
          department: row.applicant_department!,
          year: row.applicant_year!,
          skills: row.applicant_skills ?? [],
          availability: row.applicant_availability!,
          hackathonCount: Number(row.applicant_hackathon_count || 0),
        }
      : undefined,
  };
}

async function recordAuditLog(
  client: { query: typeof pool.query },
  teamId: string,
  actorId: string,
  action: string,
  details: Record<string, unknown> = {},
): Promise<void> {
  await client.query(
    `
      INSERT INTO team_audit_logs (id, team_id, actor_id, action, details)
      VALUES ($1, $2, $3, $4, $5::jsonb)
    `,
    [`taud_${globalThis.crypto.randomUUID().slice(0, 12)}`, teamId, actorId, action, JSON.stringify(details)],
  );
}

/**
 * Notifies ALL eligible onboarded LetJoin users (except creator) when a team is published OPEN.
 * Uses a single set-based INSERT ... SELECT ON CONFLICT DO NOTHING (zero per-user loops,
 * zero skill filtering, duplicate-protected by idx_notifications_team_dedup).
 * Never throws or rolls back team creation if notification delivery has a transient error.
 */
async function fanOutTeamCreatedNotifications(
  teamId: string,
  teamName: string,
  roleNames: string[],
  creatorId: string,
): Promise<void> {
  try {
    const rolesSummary = roleNames.slice(0, 4).join(' · ') + (roleNames.length > 4 ? ` +${roleNames.length - 4}` : '');
    const title = 'New Team Available';
    const message = `${teamName} is looking for: ${rolesSummary}. Tap to explore the team.`;

    await pool.query(
      `
        INSERT INTO notifications (
          id, user_id, type, title, message, related_team_id, related_student_id,
          created_at, read, action_url
        )
        SELECT
          'notif_' || md5($1 || ':' || u.id || ':TEAM_CREATED'),
          u.id,
          'TEAM_CREATED',
          $2,
          $3,
          $1,
          $4,
          NOW(),
          FALSE,
          $5
        FROM users u
        WHERE u.id <> $4
          AND u.onboarding_completed = TRUE
          AND TRIM(u.name) <> ''
          AND TRIM(u.department) <> ''
          AND TRIM(u.year) <> ''
        ON CONFLICT DO NOTHING
      `,
      [teamId, title, message, creatorId, `/teams/${teamId}`],
    );
  } catch (err) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        event: 'team_created_notification_fanout_failed',
        teamId,
        code: (err as { code?: string }).code || 'NOTIF_ERR',
      }),
    );
  }
}

async function hydrateTeams(teamRows: TeamRow[], currentUserId: string): Promise<Team[]> {
  if (teamRows.length === 0) return [];
  const teamIds = teamRows.map((t) => t.id);

  const [rolesRes, myRequestsRes, myMembershipRes, pendingCountsRes] = await Promise.all([
    pool.query<TeamRoleRow>(
      'SELECT id, team_id, name, required_count, filled_count, created_at FROM team_roles WHERE team_id = ANY($1) ORDER BY created_at ASC',
      [teamIds],
    ),
    pool.query<TeamJoinRequestJoinedRow>(
      `
        SELECT DISTINCT ON (r.team_id)
          r.id, r.team_id, r.user_id, r.role_id, tr.name AS role_name,
          r.message, r.status, r.rejection_reason, r.created_at, r.responded_at
        FROM team_join_requests r
        JOIN team_roles tr ON tr.id = r.role_id
        WHERE r.team_id = ANY($1) AND r.user_id = $2
        ORDER BY r.team_id, (r.status = 'PENDING') DESC, r.created_at DESC
      `,
      [teamIds, currentUserId],
    ),
    pool.query<{ team_id: string }>(
      'SELECT team_id FROM team_members WHERE team_id = ANY($1) AND user_id = $2',
      [teamIds, currentUserId],
    ),
    pool.query<{ team_id: string; count: number }>(
      `
        SELECT team_id, COUNT(*)::int AS count
        FROM team_join_requests
        WHERE team_id = ANY($1) AND status = 'PENDING'
        GROUP BY team_id
      `,
      [teamIds],
    ),
  ]);

  const rolesByTeam = new Map<string, TeamRole[]>();
  for (const row of rolesRes.rows) {
    const list = rolesByTeam.get(row.team_id) ?? [];
    list.push(mapRole(row));
    rolesByTeam.set(row.team_id, list);
  }

  const myReqByTeam = new Map<string, TeamJoinRequest>();
  for (const row of myRequestsRes.rows) {
    myReqByTeam.set(row.team_id, mapJoinRequest(row));
  }

  const memberSet = new Set(myMembershipRes.rows.map((r) => r.team_id));
  const pendingCountMap = new Map(pendingCountsRes.rows.map((r) => [r.team_id, r.count]));

  return teamRows.map((row) => {
    const roles = rolesByTeam.get(row.id) ?? [];
    const totalRequired = roles.reduce((sum, r) => sum + r.requiredCount, 0);
    const totalFilled = roles.reduce((sum, r) => sum + r.filledCount, 0);

    return {
      id: row.id,
      institutionId: row.institution_id,
      creatorId: row.creator_id,
      creator: {
        id: row.creator_id,
        name: row.creator_name,
        department: row.creator_department,
        year: row.creator_year,
      },
      name: row.name,
      building: row.building,
      description: row.description,
      category: row.category,
      status: row.status,
      creatorRoleId: row.creator_role_id ?? undefined,
      deadline: toIso(row.deadline),
      startDate: toIso(row.start_date),
      expectedDuration: row.expected_duration ?? undefined,
      roles,
      totalRequired,
      totalFilled,
      pendingRequestsCount:
        row.creator_id === currentUserId ? (pendingCountMap.get(row.id) ?? 0) : undefined,
      myJoinRequest: myReqByTeam.get(row.id) ?? null,
      amIMember: memberSet.has(row.id),
      createdAt: toIso(row.created_at)!,
      updatedAt: toIso(row.updated_at)!,
      publishedAt: toIso(row.published_at),
    };
  });
}

const TEAM_SELECT_SQL = `
  SELECT
    t.id, t.institution_id, t.creator_id,
    u.name AS creator_name,
    u.department AS creator_department,
    u.year AS creator_year,
    t.name, t.building, t.description, t.category, t.status,
    t.creator_role_id, t.deadline, t.start_date, t.expected_duration,
    t.created_at, t.updated_at, t.published_at
  FROM teams t
  JOIN users u ON u.id = t.creator_id
`;

export function createTeamsRouter(requireAuthenticatedUser: RequireAuthFn): express.Router {
  const router = express.Router();

  // Create team (either immediately published as OPEN or saved as DRAFT)
  router.post('/teams', writeRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      const {
        name,
        building,
        description,
        category,
        roles: rawRoles,
        creatorRoleName,
        deadline,
        startDate,
        expectedDuration,
        publishNow,
      } = req.body;

      const cleanName = String(name || '').trim().slice(0, 100);
      const cleanBuilding = String(building || '').trim().slice(0, 180);
      const cleanDesc = String(description || '').trim().slice(0, 1000);
      const cleanCategory = String(category || 'Project').trim();
      const shouldPublish = publishNow !== false;

      if (cleanName.length < 3) {
        throw new HttpError(400, 'Team name must be at least 3 characters.', 'INVALID_TEAM_NAME');
      }
      if (cleanBuilding.length < 3) {
        throw new HttpError(400, 'Please describe what you are building.', 'INVALID_BUILDING');
      }
      if (cleanDesc.length < 10) {
        throw new HttpError(400, 'Description must be at least 10 characters.', 'INVALID_DESCRIPTION');
      }
      if (!TEAM_CATEGORY_OPTIONS.includes(cleanCategory as (typeof TEAM_CATEGORY_OPTIONS)[number])) {
        throw new HttpError(400, 'Please select a valid category.', 'INVALID_CATEGORY');
      }

      const roles = normalizeRolesInput(rawRoles);
      const cleanDeadline = sanitizeOptionalDate(deadline);
      const cleanStartDate = sanitizeOptionalDate(startDate);
      const cleanDuration = expectedDuration ? String(expectedDuration).trim().slice(0, 60) : null;
      const cleanCreatorRole = creatorRoleName ? String(creatorRoleName).trim() : '';

      const totalRequired = roles.reduce((s, r) => s + r.requiredCount, 0);
      if (cleanCreatorRole) {
        const matchedRole = roles.find((r) => r.name.toLowerCase() === cleanCreatorRole.toLowerCase());
        if (!matchedRole) {
          throw new HttpError(400, 'Selected creator role was not found in team requirements.', 'ROLE_NOT_FOUND');
        }
        if (shouldPublish && totalRequired <= 1) {
          throw new HttpError(
            400,
            'Add at least one open slot for other students when selecting a role for yourself.',
            'NO_OPEN_SLOTS',
          );
        }
      }

      // Duplicate creation protection within 15s window for double-clicks
      const dupCheck = await pool.query<{ id: string }>(
        `
          SELECT id FROM teams
          WHERE creator_id = $1
            AND LOWER(TRIM(name)) = LOWER($2)
            AND created_at >= NOW() - INTERVAL '15 seconds'
          ORDER BY created_at DESC
          LIMIT 1
        `,
        [authUser.id, cleanName],
      );
      if (dupCheck.rows.length > 0) {
        const existingRows = await pool.query<TeamRow>(`${TEAM_SELECT_SQL} WHERE t.id = $1`, [
          dupCheck.rows[0].id,
        ]);
        const [hydrated] = await hydrateTeams(existingRows.rows, authUser.id);
        res.status(200).json({ team: hydrated });
        return;
      }

      const teamId = `team_${globalThis.crypto.randomUUID().slice(0, 12)}`;
      let creatorRoleId: string | null = null;
      const initialStatus: TeamStatus = shouldPublish ? 'OPEN' : 'DRAFT';

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        await client.query(
          `
            INSERT INTO teams (
              id, institution_id, creator_id, name, building, description,
              category, status, deadline, start_date, expected_duration, published_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          `,
          [
            teamId,
            authUser.institution_id,
            authUser.id,
            cleanName,
            cleanBuilding,
            cleanDesc,
            cleanCategory,
            initialStatus,
            cleanDeadline,
            cleanStartDate,
            cleanDuration,
            shouldPublish ? new Date().toISOString() : null,
          ],
        );

        for (const r of roles) {
          const roleId = `role_${globalThis.crypto.randomUUID().slice(0, 12)}`;
          const isCreatorRole =
            Boolean(cleanCreatorRole) && r.name.toLowerCase() === cleanCreatorRole.toLowerCase();
          const initialFilled = isCreatorRole ? 1 : 0;

          await client.query(
            `
              INSERT INTO team_roles (id, team_id, name, required_count, filled_count)
              VALUES ($1, $2, $3, $4, $5)
            `,
            [roleId, teamId, r.name, r.requiredCount, initialFilled],
          );

          if (isCreatorRole) {
            creatorRoleId = roleId;
            await client.query('UPDATE teams SET creator_role_id = $2 WHERE id = $1', [
              teamId,
              roleId,
            ]);
            await client.query(
              `
                INSERT INTO team_members (id, team_id, user_id, role_id, is_creator)
                VALUES ($1, $2, $3, $4, TRUE)
              `,
              [`tmem_${globalThis.crypto.randomUUID().slice(0, 12)}`, teamId, authUser.id, roleId],
            );
          }
        }

        await recordAuditLog(client, teamId, authUser.id, 'TEAM_CREATED', {
          status: initialStatus,
          roleCount: roles.length,
          totalRequired,
        });
        if (shouldPublish) {
          await recordAuditLog(client, teamId, authUser.id, 'TEAM_PUBLISHED', { totalRequired });
          if (creatorRoleId) {
            await recordAuditLog(client, teamId, authUser.id, 'MEMBER_JOINED', {
              userId: authUser.id,
              roleId: creatorRoleId,
              isCreator: true,
            });
          }
        }

        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }

      if (shouldPublish) {
        await fanOutTeamCreatedNotifications(
          teamId,
          cleanName,
          roles.map((r) => r.name),
          authUser.id,
        );
      }

      const createdRows = await pool.query<TeamRow>(`${TEAM_SELECT_SQL} WHERE t.id = $1`, [teamId]);
      const [team] = await hydrateTeams(createdRows.rows, authUser.id);
      res.status(201).json({ team });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to create team right now.');
    }
  });

  // Discover OPEN / FULL teams (never exposes other users' DRAFT teams)
  router.get('/teams', readRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      const { page, limit, offset } = parsePagination(req.query, 12, 30);
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const status = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';

      const params: unknown[] = [];
      const clauses: string[] = [];

      if (status === 'OPEN' || status === 'FULL') {
        params.push(status);
        clauses.push(`t.status = $${params.length}`);
      } else {
        clauses.push(`t.status IN ('OPEN', 'FULL')`);
      }

      if (category && category !== 'All') {
        params.push(category);
        clauses.push(`t.category = $${params.length}`);
      }

      if (q) {
        params.push(`%${escapeLikePattern(q.toLowerCase())}%`);
        const p = `$${params.length}`;
        clauses.push(
          `(LOWER(t.name) LIKE ${p} ESCAPE '\\' OR LOWER(t.building) LIKE ${p} ESCAPE '\\' OR LOWER(t.description) LIKE ${p} ESCAPE '\\' OR LOWER(u.name) LIKE ${p} ESCAPE '\\' OR EXISTS (SELECT 1 FROM team_roles tr WHERE tr.team_id = t.id AND LOWER(tr.name) LIKE ${p} ESCAPE '\\'))`,
        );
      }

      const whereSql = `WHERE ${clauses.join(' AND ')}`;
      const filterParams = [...params];

      params.push(limit);
      const limitIdx = `$${params.length}`;
      params.push(offset);
      const offsetIdx = `$${params.length}`;

      const [countRes, rowsRes] = await Promise.all([
        pool.query<{ total: number }>(
          `SELECT COUNT(*)::int AS total FROM teams t JOIN users u ON u.id = t.creator_id ${whereSql}`,
          filterParams,
        ),
        pool.query<TeamRow>(
          `${TEAM_SELECT_SQL} ${whereSql} ORDER BY (t.status = 'OPEN') DESC, t.created_at DESC LIMIT ${limitIdx} OFFSET ${offsetIdx}`,
          params,
        ),
      ]);

      const total = countRes.rows[0]?.total ?? 0;
      const teams = await hydrateTeams(rowsRes.rows, authUser.id);

      res.json({
        teams,
        total,
        page,
        limit,
        hasMore: offset + teams.length < total,
      });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to load teams right now.');
    }
  });

  // Current user's created + joined teams
  router.get('/me/teams', readRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      const rowsRes = await pool.query<TeamRow>(
        `
          ${TEAM_SELECT_SQL}
          WHERE t.creator_id = $1
             OR EXISTS (SELECT 1 FROM team_members tm WHERE tm.team_id = t.id AND tm.user_id = $1)
          ORDER BY t.created_at DESC
          LIMIT 50
        `,
        [authUser.id],
      );

      const teams = await hydrateTeams(rowsRes.rows, authUser.id);
      res.json({ teams });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to load your teams right now.');
    }
  });

  // Current user's submitted team join requests
  router.get('/me/team-requests', readRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      const resRows = await pool.query<TeamJoinRequestJoinedRow>(
        `
          SELECT
            r.id, r.team_id,
            t.name AS team_name,
            t.category AS team_category,
            t.status AS team_status,
            r.user_id, r.role_id,
            tr.name AS role_name,
            r.message, r.status, r.rejection_reason,
            r.created_at, r.responded_at
          FROM team_join_requests r
          JOIN teams t ON t.id = r.team_id
          JOIN team_roles tr ON tr.id = r.role_id
          WHERE r.user_id = $1
          ORDER BY (r.status = 'PENDING') DESC, r.created_at DESC
          LIMIT 50
        `,
        [authUser.id],
      );

      res.json({ requests: resRows.rows.map(mapJoinRequest) });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to load your team requests right now.');
    }
  });

  // Single team view (hides DRAFT from non-creators; never exposes private phones)
  router.get('/teams/:teamId', readRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      const rowsRes = await pool.query<TeamRow>(`${TEAM_SELECT_SQL} WHERE t.id = $1`, [
        req.params.teamId,
      ]);
      if (rowsRes.rows.length === 0) {
        res.status(404).json({ code: 'TEAM_NOT_FOUND', error: 'Team not found.' });
        return;
      }

      const teamRow = rowsRes.rows[0];
      if (teamRow.status === 'DRAFT' && teamRow.creator_id !== authUser.id) {
        res.status(404).json({ code: 'TEAM_NOT_FOUND', error: 'Team not found.' });
        return;
      }

      const [hydrated, membersRes] = await Promise.all([
        hydrateTeams([teamRow], authUser.id),
        pool.query<TeamMemberJoinedRow>(
          `
            SELECT
              tm.id, tm.team_id, tm.user_id, tm.role_id,
              tr.name AS role_name,
              tm.is_creator,
              u.name, u.department, u.year, u.availability,
              tm.joined_at
            FROM team_members tm
            JOIN team_roles tr ON tr.id = tm.role_id
            JOIN users u ON u.id = tm.user_id
            WHERE tm.team_id = $1
            ORDER BY tm.is_creator DESC, tm.joined_at ASC
          `,
          [teamRow.id],
        ),
      ]);

      const team = hydrated[0];
      team.members = membersRes.rows.map(mapMember);
      res.json({ team });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to load team details right now.');
    }
  });

  // Publish DRAFT team -> OPEN
  router.post('/teams/:teamId/publish', writeRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      let teamName = '';
      let roleNames: string[] = [];

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const teamRes = await client.query<{
          id: string;
          creator_id: string;
          name: string;
          status: TeamStatus;
        }>('SELECT id, creator_id, name, status FROM teams WHERE id = $1 FOR UPDATE', [
          req.params.teamId,
        ]);

        if (teamRes.rows.length === 0) {
          throw new HttpError(404, 'Team not found.', 'TEAM_NOT_FOUND');
        }
        const team = teamRes.rows[0];
        if (team.creator_id !== authUser.id) {
          throw new HttpError(403, 'Only the team creator can publish this team.', 'NOT_TEAM_CREATOR');
        }
        if (team.status !== 'DRAFT') {
          throw new HttpError(400, 'This team has already been published.', 'TEAM_ALREADY_PUBLISHED');
        }

        const rolesRes = await client.query<TeamRoleRow>(
          'SELECT id, team_id, name, required_count, filled_count, created_at FROM team_roles WHERE team_id = $1 FOR UPDATE',
          [team.id],
        );
        const totalOpen = rolesRes.rows.reduce(
          (sum, r) => sum + Math.max(0, r.required_count - r.filled_count),
          0,
        );
        if (totalOpen <= 0) {
          throw new HttpError(
            400,
            'At least one open role slot is required before publishing.',
            'NO_OPEN_SLOTS',
          );
        }

        await client.query(
          "UPDATE teams SET status = 'OPEN', published_at = NOW(), updated_at = NOW() WHERE id = $1",
          [team.id],
        );

        await recordAuditLog(client, team.id, authUser.id, 'TEAM_PUBLISHED', {
          totalRequired: rolesRes.rows.reduce((s, r) => s + r.required_count, 0),
        });

        teamName = team.name;
        roleNames = rolesRes.rows.map((r) => r.name);

        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }

      const teamId = String(req.params.teamId);
      await fanOutTeamCreatedNotifications(teamId, teamName, roleNames, authUser.id);

      const updatedRows = await pool.query<TeamRow>(`${TEAM_SELECT_SQL} WHERE t.id = $1`, [
        teamId,
      ]);
      const [team] = await hydrateTeams(updatedRows.rows, authUser.id);
      res.json({ team });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to publish team right now.');
    }
  });

  // Update team & safely update requirements (never drops below filled_count)
  router.patch('/teams/:teamId', writeRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      const body = req.body;
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const teamRes = await client.query<{
          id: string;
          creator_id: string;
          name: string;
          building: string;
          description: string;
          category: TeamCategory;
          status: TeamStatus;
          deadline: Date | null;
          start_date: Date | null;
          expected_duration: string | null;
        }>('SELECT * FROM teams WHERE id = $1 FOR UPDATE', [req.params.teamId]);

        if (teamRes.rows.length === 0) {
          throw new HttpError(404, 'Team not found.', 'TEAM_NOT_FOUND');
        }
        const existing = teamRes.rows[0];
        if (existing.creator_id !== authUser.id) {
          throw new HttpError(403, 'Only the team creator can edit this team.', 'NOT_TEAM_CREATOR');
        }
        if (existing.status === 'CLOSED') {
          throw new HttpError(400, 'Closed teams cannot be edited.', 'TEAM_CLOSED');
        }

        const nextName =
          body.name !== undefined ? String(body.name || '').trim().slice(0, 100) : existing.name;
        const nextBuilding =
          body.building !== undefined
            ? String(body.building || '').trim().slice(0, 180)
            : existing.building;
        const nextDesc =
          body.description !== undefined
            ? String(body.description || '').trim().slice(0, 1000)
            : existing.description;
        const nextCategory =
          body.category !== undefined ? String(body.category || '').trim() : existing.category;

        if (nextName.length < 3 || nextBuilding.length < 3 || nextDesc.length < 10) {
          throw new HttpError(400, 'Please enter valid team details.', 'INVALID_TEAM_DETAILS');
        }
        if (!TEAM_CATEGORY_OPTIONS.includes(nextCategory as (typeof TEAM_CATEGORY_OPTIONS)[number])) {
          throw new HttpError(400, 'Please select a valid category.', 'INVALID_CATEGORY');
        }

        const nextDeadline =
          body.deadline !== undefined
            ? sanitizeOptionalDate(body.deadline)
            : existing.deadline?.toISOString() ?? null;
        const nextStartDate =
          body.startDate !== undefined
            ? sanitizeOptionalDate(body.startDate)
            : existing.start_date?.toISOString() ?? null;
        const nextDuration =
          body.expectedDuration !== undefined
            ? String(body.expectedDuration || '').trim().slice(0, 60) || null
            : existing.expected_duration;

        let nextStatus: TeamStatus = existing.status;

        if (body.roles !== undefined) {
          const desiredRoles = normalizeRolesInput(body.roles);
          const currentRolesRes = await client.query<TeamRoleRow>(
            'SELECT id, team_id, name, required_count, filled_count, created_at FROM team_roles WHERE team_id = $1 FOR UPDATE',
            [existing.id],
          );

          const byId = new Map(currentRolesRes.rows.map((r) => [r.id, r]));
          const byLowerName = new Map(currentRolesRes.rows.map((r) => [r.name.toLowerCase(), r]));
          const matchedIds = new Set<string>();

          for (const desired of desiredRoles) {
            const match =
              (desired.id ? byId.get(desired.id) : undefined) ??
              byLowerName.get(desired.name.toLowerCase());

            if (match) {
              if (desired.requiredCount < match.filled_count) {
                throw new HttpError(
                  400,
                  `Cannot reduce "${match.name}" to ${desired.requiredCount} because ${match.filled_count} members are already in this role.`,
                  'ROLE_COUNT_BELOW_FILLED',
                );
              }
              matchedIds.add(match.id);
              await client.query(
                'UPDATE team_roles SET name = $2, required_count = $3, updated_at = NOW() WHERE id = $1',
                [match.id, desired.name, desired.requiredCount],
              );
            } else {
              const newRoleId = `role_${globalThis.crypto.randomUUID().slice(0, 12)}`;
              matchedIds.add(newRoleId);
              await client.query(
                'INSERT INTO team_roles (id, team_id, name, required_count, filled_count) VALUES ($1, $2, $3, $4, 0)',
                [newRoleId, existing.id, desired.name, desired.requiredCount],
              );
            }
          }

          for (const oldRole of currentRolesRes.rows) {
            if (!matchedIds.has(oldRole.id)) {
              if (oldRole.filled_count > 0) {
                throw new HttpError(
                  400,
                  `Cannot remove role "${oldRole.name}" while ${oldRole.filled_count} members occupy it.`,
                  'ROLE_HAS_MEMBERS',
                );
              }
              await client.query('DELETE FROM team_roles WHERE id = $1', [oldRole.id]);
            }
          }

          const updatedRolesRes = await client.query<{ required_count: number; filled_count: number }>(
            'SELECT required_count, filled_count FROM team_roles WHERE team_id = $1',
            [existing.id],
          );
          const hasOpenSlots = updatedRolesRes.rows.some((r) => r.filled_count < r.required_count);

          if (existing.status === 'OPEN' && !hasOpenSlots) {
            nextStatus = 'FULL';
            const closedPending = await client.query<{ user_id: string }>(
              `
                UPDATE team_join_requests
                SET status = 'CLOSED_TEAM_FULL', updated_at = NOW(), responded_at = NOW()
                WHERE team_id = $1 AND status = 'PENDING'
                RETURNING user_id
              `,
              [existing.id],
            );
            if (closedPending.rows.length > 0) {
              const userIds = Array.from(new Set(closedPending.rows.map((r) => r.user_id)));
              await client.query(
                `
                  INSERT INTO notifications (
                    id, user_id, type, title, message, related_team_id, created_at, read, action_url
                  )
                  SELECT
                    'notif_' || md5($1 || ':' || uid || ':TEAM_FULL'),
                    uid,
                    'TEAM_FULL',
                    'Team Full',
                    $2,
                    $1,
                    NOW(),
                    FALSE,
                    $3
                  FROM unnest($4::text[]) AS uid
                  ON CONFLICT DO NOTHING
                `,
                [
                  existing.id,
                  `${nextName} has reached its required team size before your request could be accepted.`,
                  `/teams/${existing.id}`,
                  userIds,
                ],
              );
            }
          } else if (existing.status === 'FULL' && hasOpenSlots) {
            nextStatus = 'OPEN';
          }
        }

        await client.query(
          `
            UPDATE teams
            SET
              name = $2,
              building = $3,
              description = $4,
              category = $5,
              status = $6,
              deadline = $7,
              start_date = $8,
              expected_duration = $9,
              updated_at = NOW()
            WHERE id = $1
          `,
          [
            existing.id,
            nextName,
            nextBuilding,
            nextDesc,
            nextCategory,
            nextStatus,
            nextDeadline,
            nextStartDate,
            nextDuration,
          ],
        );

        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }

      const updatedRows = await pool.query<TeamRow>(`${TEAM_SELECT_SQL} WHERE t.id = $1`, [
        req.params.teamId,
      ]);
      const [team] = await hydrateTeams(updatedRows.rows, authUser.id);
      res.json({ team });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to update team right now.');
    }
  });

  // Close team (creator only; marks pending requests CLOSED_BY_CREATOR & notifies applicants)
  router.post('/teams/:teamId/close', writeRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const teamRes = await client.query<{
          id: string;
          creator_id: string;
          name: string;
          status: TeamStatus;
        }>('SELECT id, creator_id, name, status FROM teams WHERE id = $1 FOR UPDATE', [
          req.params.teamId,
        ]);

        if (teamRes.rows.length === 0) {
          throw new HttpError(404, 'Team not found.', 'TEAM_NOT_FOUND');
        }
        const team = teamRes.rows[0];
        if (team.creator_id !== authUser.id) {
          throw new HttpError(403, 'Only the team creator can close this team.', 'NOT_TEAM_CREATOR');
        }
        if (team.status === 'CLOSED') {
          throw new HttpError(400, 'This team is already closed.', 'TEAM_ALREADY_CLOSED');
        }

        await client.query("UPDATE teams SET status = 'CLOSED', updated_at = NOW() WHERE id = $1", [
          team.id,
        ]);

        const closedPending = await client.query<{ user_id: string }>(
          `
            UPDATE team_join_requests
            SET status = 'CLOSED_BY_CREATOR', updated_at = NOW(), responded_at = NOW()
            WHERE team_id = $1 AND status = 'PENDING'
            RETURNING user_id
          `,
          [team.id],
        );

        if (closedPending.rows.length > 0) {
          const userIds = Array.from(new Set(closedPending.rows.map((r) => r.user_id)));
          await client.query(
            `
              INSERT INTO notifications (
                id, user_id, type, title, message, related_team_id, created_at, read, action_url
              )
              SELECT
                'notif_' || md5($1 || ':' || uid || ':TEAM_CLOSED'),
                uid,
                'TEAM_CLOSED',
                'Team Closed',
                $2,
                $1,
                NOW(),
                FALSE,
                $3
              FROM unnest($4::text[]) AS uid
              ON CONFLICT DO NOTHING
            `,
            [
              team.id,
              `${team.name} was closed by the creator and is no longer accepting requests.`,
              `/teams/${team.id}`,
              userIds,
            ],
          );
        }

        await recordAuditLog(client, team.id, authUser.id, 'TEAM_CLOSED', {});

        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }

      const updatedRows = await pool.query<TeamRow>(`${TEAM_SELECT_SQL} WHERE t.id = $1`, [
        req.params.teamId,
      ]);
      const [team] = await hydrateTeams(updatedRows.rows, authUser.id);
      res.json({ team });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to close team right now.');
    }
  });

  // Student submits Request to Join for a specific open role
  router.post('/teams/:teamId/requests', writeRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      const roleId = String(req.body?.roleId || '').trim();
      const cleanMessage = req.body?.message
        ? String(req.body.message).trim().slice(0, 400)
        : null;

      if (!roleId) {
        throw new HttpError(400, 'Please select a role you want to join as.', 'ROLE_NOT_FOUND');
      }

      let requestId = '';
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const teamRes = await client.query<{
          id: string;
          creator_id: string;
          name: string;
          status: TeamStatus;
        }>('SELECT id, creator_id, name, status FROM teams WHERE id = $1 FOR UPDATE', [
          req.params.teamId,
        ]);

        if (teamRes.rows.length === 0) {
          throw new HttpError(404, 'Team not found.', 'TEAM_NOT_FOUND');
        }
        const team = teamRes.rows[0];
        if (team.status === 'FULL') {
          throw new HttpError(409, 'This team has already reached full capacity.', 'TEAM_FULL');
        }
        if (team.status !== 'OPEN') {
          throw new HttpError(400, 'This team is not open for join requests.', 'TEAM_NOT_OPEN');
        }
        if (team.creator_id === authUser.id) {
          throw new HttpError(400, 'You cannot send a join request to your own team.', 'CREATOR_CANNOT_REQUEST');
        }

        const memberCheck = await client.query(
          'SELECT 1 FROM team_members WHERE team_id = $1 AND user_id = $2 LIMIT 1',
          [team.id, authUser.id],
        );
        if (memberCheck.rows.length > 0) {
          throw new HttpError(409, 'You are already a member of this team.', 'ALREADY_MEMBER');
        }

        const pendingCheck = await client.query(
          "SELECT 1 FROM team_join_requests WHERE team_id = $1 AND user_id = $2 AND status = 'PENDING' LIMIT 1",
          [team.id, authUser.id],
        );
        if (pendingCheck.rows.length > 0) {
          throw new HttpError(
            409,
            'You already have a pending join request for this team.',
            'REQUEST_ALREADY_PENDING',
          );
        }

        const roleRes = await client.query<TeamRoleRow>(
          'SELECT id, team_id, name, required_count, filled_count, created_at FROM team_roles WHERE id = $1 AND team_id = $2 FOR UPDATE',
          [roleId, team.id],
        );
        if (roleRes.rows.length === 0) {
          throw new HttpError(404, 'Selected role was not found in this team.', 'ROLE_NOT_FOUND');
        }
        const role = roleRes.rows[0];
        if (role.filled_count >= role.required_count) {
          throw new HttpError(
            409,
            `The "${role.name}" role is already full.`,
            'ROLE_FULL',
          );
        }

        requestId = `treq_${globalThis.crypto.randomUUID().slice(0, 12)}`;
        await client.query(
          `
            INSERT INTO team_join_requests (id, team_id, user_id, role_id, message, status)
            VALUES ($1, $2, $3, $4, $5, 'PENDING')
          `,
          [requestId, team.id, authUser.id, role.id, cleanMessage],
        );

        await client.query(
          `
            INSERT INTO notifications (
              id, user_id, type, title, message, related_team_id, related_student_id,
              created_at, read, action_url
            )
            VALUES ($1, $2, 'TEAM_JOIN_REQUEST', 'New Team Join Request', $3, $4, $5, NOW(), FALSE, $6)
          `,
          [
            `notif_${globalThis.crypto.randomUUID().slice(0, 12)}`,
            team.creator_id,
            `${authUser.name} (${authUser.department}) requested to join "${team.name}" as ${role.name}.`,
            team.id,
            authUser.id,
            `/teams/${team.id}?tab=requests`,
          ],
        );

        await recordAuditLog(client, team.id, authUser.id, 'JOIN_REQUEST_CREATED', {
          requestId,
          roleId: role.id,
          roleName: role.name,
        });

        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        // Unique index violation on concurrent double-request
        if ((txErr as { code?: string }).code === '23505') {
          handleRouteError(
            new HttpError(
              409,
              'You already have a pending join request for this team.',
              'REQUEST_ALREADY_PENDING',
            ),
            req,
            res,
            'Unable to send request.',
          );
          return;
        }
        throw txErr;
      } finally {
        client.release();
      }

      const createdRes = await pool.query<TeamJoinRequestJoinedRow>(
        `
          SELECT
            r.id, r.team_id, r.user_id, r.role_id, tr.name AS role_name,
            r.message, r.status, r.rejection_reason, r.created_at, r.responded_at
          FROM team_join_requests r
          JOIN team_roles tr ON tr.id = r.role_id
          WHERE r.id = $1
        `,
        [requestId],
      );

      res.status(201).json({ request: mapJoinRequest(createdRes.rows[0]) });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to submit join request right now.');
    }
  });

  // Creator views all requests for their team (strictly creator-only!)
  router.get('/teams/:teamId/requests', readRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      const teamRes = await pool.query<{ creator_id: string }>(
        'SELECT creator_id FROM teams WHERE id = $1',
        [req.params.teamId],
      );
      if (teamRes.rows.length === 0) {
        res.status(404).json({ code: 'TEAM_NOT_FOUND', error: 'Team not found.' });
        return;
      }
      if (teamRes.rows[0].creator_id !== authUser.id) {
        res.status(403).json({
          code: 'NOT_TEAM_CREATOR',
          error: 'Only the team creator can view join requests.',
        });
        return;
      }

      const rowsRes = await pool.query<TeamJoinRequestJoinedRow>(
        `
          SELECT
            r.id, r.team_id, r.user_id, r.role_id,
            tr.name AS role_name,
            r.message, r.status, r.rejection_reason,
            r.created_at, r.responded_at,
            u.name AS applicant_name,
            u.department AS applicant_department,
            u.year AS applicant_year,
            u.skills AS applicant_skills,
            u.availability AS applicant_availability,
            u.hackathon_count AS applicant_hackathon_count
          FROM team_join_requests r
          JOIN team_roles tr ON tr.id = r.role_id
          JOIN users u ON u.id = r.user_id
          WHERE r.team_id = $1
          ORDER BY (r.status = 'PENDING') DESC, r.created_at ASC
          LIMIT 100
        `,
        [req.params.teamId],
      );

      res.json({ requests: rowsRes.rows.map(mapJoinRequest) });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to load team requests right now.');
    }
  });

  // Creator accepts a PENDING request (transactional + row-locked concurrency protection)
  router.post('/teams/:teamId/requests/:requestId/accept', writeRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const teamRes = await client.query<{
          id: string;
          creator_id: string;
          name: string;
          status: TeamStatus;
        }>('SELECT id, creator_id, name, status FROM teams WHERE id = $1 FOR UPDATE', [
          req.params.teamId,
        ]);

        if (teamRes.rows.length === 0) {
          throw new HttpError(404, 'Team not found.', 'TEAM_NOT_FOUND');
        }
        const team = teamRes.rows[0];
        if (team.creator_id !== authUser.id) {
          throw new HttpError(403, 'Only the team creator can accept requests.', 'NOT_TEAM_CREATOR');
        }
        if (team.status === 'FULL') {
          throw new HttpError(409, 'This team has already reached full capacity.', 'TEAM_FULL');
        }
        if (team.status !== 'OPEN') {
          throw new HttpError(400, 'This team is not open for accepting members.', 'TEAM_NOT_OPEN');
        }

        const reqRes = await client.query<{
          id: string;
          user_id: string;
          role_id: string;
          status: TeamJoinRequestStatus;
        }>(
          'SELECT id, user_id, role_id, status FROM team_join_requests WHERE id = $1 AND team_id = $2 FOR UPDATE',
          [req.params.requestId, team.id],
        );
        if (reqRes.rows.length === 0) {
          throw new HttpError(404, 'Join request not found.', 'REQUEST_NOT_FOUND');
        }
        const joinReq = reqRes.rows[0];
        if (joinReq.status !== 'PENDING') {
          throw new HttpError(
            409,
            'This request has already been processed.',
            'REQUEST_ALREADY_PROCESSED',
          );
        }

        const existingMember = await client.query(
          'SELECT 1 FROM team_members WHERE team_id = $1 AND user_id = $2 LIMIT 1',
          [team.id, joinReq.user_id],
        );
        if (existingMember.rows.length > 0) {
          throw new HttpError(409, 'This student is already a team member.', 'ALREADY_MEMBER');
        }

        // Atomic conditional increment ensures role can NEVER exceed required_count
        const roleUpdate = await client.query<TeamRoleRow>(
          `
            UPDATE team_roles
            SET filled_count = filled_count + 1, updated_at = NOW()
            WHERE id = $1 AND team_id = $2 AND filled_count < required_count
            RETURNING id, team_id, name, required_count, filled_count, created_at
          `,
          [joinReq.role_id, team.id],
        );
        if (roleUpdate.rows.length === 0) {
          throw new HttpError(
            409,
            'This role is no longer available. Another team member was accepted first.',
            'ROLE_FULL',
          );
        }
        const updatedRole = roleUpdate.rows[0];

        const memberId = `tmem_${globalThis.crypto.randomUUID().slice(0, 12)}`;
        await client.query(
          `
            INSERT INTO team_members (id, team_id, user_id, role_id, is_creator)
            VALUES ($1, $2, $3, $4, FALSE)
          `,
          [memberId, team.id, joinReq.user_id, updatedRole.id],
        );

        await client.query(
          `
            UPDATE team_join_requests
            SET status = 'ACCEPTED', responded_at = NOW(), updated_at = NOW()
            WHERE id = $1
          `,
          [joinReq.id],
        );

        // Notify accepted student
        await client.query(
          `
            INSERT INTO notifications (
              id, user_id, type, title, message, related_team_id, created_at, read, action_url
            )
            VALUES ($1, $2, 'TEAM_REQUEST_ACCEPTED', 'Request Accepted', $3, $4, NOW(), FALSE, $5)
          `,
          [
            `notif_${globalThis.crypto.randomUUID().slice(0, 12)}`,
            joinReq.user_id,
            `You have been accepted into ${team.name} as ${updatedRole.name}.`,
            team.id,
            `/teams/${team.id}`,
          ],
        );

        // Check whether all required positions across the entire team are now filled
        const allRolesRes = await client.query<{ required_count: number; filled_count: number }>(
          'SELECT required_count, filled_count FROM team_roles WHERE team_id = $1 FOR UPDATE',
          [team.id],
        );
        const allFilled = allRolesRes.rows.every((r) => r.filled_count >= r.required_count);

        if (allFilled) {
          await client.query("UPDATE teams SET status = 'FULL', updated_at = NOW() WHERE id = $1", [
            team.id,
          ]);

          const closedPending = await client.query<{ user_id: string }>(
            `
              UPDATE team_join_requests
              SET status = 'CLOSED_TEAM_FULL', responded_at = NOW(), updated_at = NOW()
              WHERE team_id = $1 AND status = 'PENDING'
              RETURNING user_id
            `,
            [team.id],
          );

          if (closedPending.rows.length > 0) {
            const pendingUserIds = Array.from(new Set(closedPending.rows.map((r) => r.user_id)));
            await client.query(
              `
                INSERT INTO notifications (
                  id, user_id, type, title, message, related_team_id, created_at, read, action_url
                )
                SELECT
                  'notif_' || md5($1 || ':' || uid || ':TEAM_FULL'),
                  uid,
                  'TEAM_FULL',
                  'Team Full',
                  $2,
                  $1,
                  NOW(),
                  FALSE,
                  $3
                FROM unnest($4::text[]) AS uid
                ON CONFLICT DO NOTHING
              `,
              [
                team.id,
                `${team.name} has reached its required team size before your request could be accepted.`,
                `/teams/${team.id}`,
                pendingUserIds,
              ],
            );
          }
        }

        await recordAuditLog(client, team.id, authUser.id, 'REQUEST_ACCEPTED', {
          requestId: joinReq.id,
          applicantId: joinReq.user_id,
          roleId: updatedRole.id,
          teamBecameFull: allFilled,
        });
        await recordAuditLog(client, team.id, joinReq.user_id, 'MEMBER_JOINED', {
          memberId,
          roleId: updatedRole.id,
        });

        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }

      const [teamRows, reqRows] = await Promise.all([
        pool.query<TeamRow>(`${TEAM_SELECT_SQL} WHERE t.id = $1`, [req.params.teamId]),
        pool.query<TeamJoinRequestJoinedRow>(
          `
            SELECT
              r.id, r.team_id, r.user_id, r.role_id, tr.name AS role_name,
              r.message, r.status, r.rejection_reason, r.created_at, r.responded_at
            FROM team_join_requests r
            JOIN team_roles tr ON tr.id = r.role_id
            WHERE r.id = $1
          `,
          [req.params.requestId],
        ),
      ]);
      const [team] = await hydrateTeams(teamRows.rows, authUser.id);
      res.json({ team, request: mapJoinRequest(reqRows.rows[0]) });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to accept request right now.');
    }
  });

  // Creator rejects a PENDING request
  router.post('/teams/:teamId/requests/:requestId/reject', writeRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      const reason = req.body?.reason ? String(req.body.reason).trim().slice(0, 300) : null;

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const teamRes = await client.query<{
          id: string;
          creator_id: string;
          name: string;
        }>('SELECT id, creator_id, name FROM teams WHERE id = $1 FOR UPDATE', [req.params.teamId]);

        if (teamRes.rows.length === 0) {
          throw new HttpError(404, 'Team not found.', 'TEAM_NOT_FOUND');
        }
        const team = teamRes.rows[0];
        if (team.creator_id !== authUser.id) {
          throw new HttpError(403, 'Only the team creator can reject requests.', 'NOT_TEAM_CREATOR');
        }

        const updatedReq = await client.query<{
          id: string;
          user_id: string;
          role_id: string;
        }>(
          `
            UPDATE team_join_requests
            SET status = 'REJECTED', rejection_reason = $3, responded_at = NOW(), updated_at = NOW()
            WHERE id = $1 AND team_id = $2 AND status = 'PENDING'
            RETURNING id, user_id, role_id
          `,
          [req.params.requestId, team.id, reason],
        );

        if (updatedReq.rows.length === 0) {
          const checkExists = await client.query(
            'SELECT status FROM team_join_requests WHERE id = $1 AND team_id = $2',
            [req.params.requestId, team.id],
          );
          if (checkExists.rows.length === 0) {
            throw new HttpError(404, 'Join request not found.', 'REQUEST_NOT_FOUND');
          }
          throw new HttpError(
            409,
            'This request has already been processed.',
            'REQUEST_ALREADY_PROCESSED',
          );
        }

        const rejected = updatedReq.rows[0];
        await client.query(
          `
            INSERT INTO notifications (
              id, user_id, type, title, message, related_team_id, created_at, read, action_url
            )
            VALUES ($1, $2, 'TEAM_REQUEST_REJECTED', 'Team Request Update', $3, $4, NOW(), FALSE, $5)
          `,
          [
            `notif_${globalThis.crypto.randomUUID().slice(0, 12)}`,
            rejected.user_id,
            `Your request to join ${team.name} was not accepted.`,
            team.id,
            `/teams/${team.id}`,
          ],
        );

        await recordAuditLog(client, team.id, authUser.id, 'REQUEST_REJECTED', {
          requestId: rejected.id,
          applicantId: rejected.user_id,
        });

        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }

      const reqRows = await pool.query<TeamJoinRequestJoinedRow>(
        `
          SELECT
            r.id, r.team_id, r.user_id, r.role_id, tr.name AS role_name,
            r.message, r.status, r.rejection_reason, r.created_at, r.responded_at
          FROM team_join_requests r
          JOIN team_roles tr ON tr.id = r.role_id
          WHERE r.id = $1
        `,
        [req.params.requestId],
      );
      res.json({ request: mapJoinRequest(reqRows.rows[0]) });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to reject request right now.');
    }
  });

  // Student cancels their own PENDING request
  router.post('/team-requests/:requestId/cancel', writeRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const existingRes = await client.query<{
          id: string;
          team_id: string;
          user_id: string;
          status: TeamJoinRequestStatus;
        }>('SELECT id, team_id, user_id, status FROM team_join_requests WHERE id = $1 FOR UPDATE', [
          req.params.requestId,
        ]);

        if (existingRes.rows.length === 0) {
          throw new HttpError(404, 'Join request not found.', 'REQUEST_NOT_FOUND');
        }
        const existing = existingRes.rows[0];
        if (existing.user_id !== authUser.id) {
          throw new HttpError(403, 'You can only cancel your own join request.', 'UNAUTHORIZED');
        }
        if (existing.status !== 'PENDING') {
          throw new HttpError(
            409,
            'Only pending requests can be cancelled.',
            'REQUEST_ALREADY_PROCESSED',
          );
        }

        await client.query(
          `
            UPDATE team_join_requests
            SET status = 'CANCELLED', responded_at = NOW(), updated_at = NOW()
            WHERE id = $1
          `,
          [existing.id],
        );

        await recordAuditLog(client, existing.team_id, authUser.id, 'REQUEST_CANCELLED', {
          requestId: existing.id,
        });

        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }

      res.json({ ok: true, id: req.params.requestId, status: 'CANCELLED' });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to cancel request right now.');
    }
  });

  // Accepted non-creator member leaves a team (creator must Close instead; re-opens FULL -> OPEN)
  router.post('/teams/:teamId/leave', writeRateLimit, async (req, res) => {
    try {
      const authUser = await requireAuthenticatedUser(req, res);
      if (!authUser) return;

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const teamRes = await client.query<{
          id: string;
          creator_id: string;
          name: string;
          status: TeamStatus;
        }>('SELECT id, creator_id, name, status FROM teams WHERE id = $1 FOR UPDATE', [
          req.params.teamId,
        ]);
        if (teamRes.rows.length === 0) {
          throw new HttpError(404, 'Team not found.', 'TEAM_NOT_FOUND');
        }
        const team = teamRes.rows[0];
        if (team.creator_id === authUser.id) {
          throw new HttpError(
            400,
            'Team creators cannot leave their own team. Close the team instead.',
            'CREATOR_CANNOT_LEAVE',
          );
        }

        const deletedMember = await client.query<{ id: string; role_id: string }>(
          'DELETE FROM team_members WHERE team_id = $1 AND user_id = $2 RETURNING id, role_id',
          [team.id, authUser.id],
        );
        if (deletedMember.rows.length === 0) {
          throw new HttpError(404, 'You are not a member of this team.', 'NOT_TEAM_MEMBER');
        }

        await client.query(
          'UPDATE team_roles SET filled_count = GREATEST(0, filled_count - 1), updated_at = NOW() WHERE id = $1',
          [deletedMember.rows[0].role_id],
        );

        if (team.status === 'FULL') {
          await client.query("UPDATE teams SET status = 'OPEN', updated_at = NOW() WHERE id = $1", [
            team.id,
          ]);
        }

        await client.query(
          `
            INSERT INTO notifications (
              id, user_id, type, title, message, related_team_id, related_student_id,
              created_at, read, action_url
            )
            VALUES ($1, $2, 'system_notification', 'Team Member Left', $3, $4, $5, NOW(), FALSE, $6)
          `,
          [
            `notif_${globalThis.crypto.randomUUID().slice(0, 12)}`,
            team.creator_id,
            `${authUser.name} left ${team.name}. Their role slot is open again.`,
            team.id,
            authUser.id,
            `/teams/${team.id}`,
          ],
        );

        await recordAuditLog(client, team.id, authUser.id, 'MEMBER_LEFT', {
          roleId: deletedMember.rows[0].role_id,
        });

        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }

      res.json({ ok: true });
    } catch (err) {
      handleRouteError(err, req, res, 'Unable to leave team right now.');
    }
  });

  return router;
}

export async function listRecentTeams(currentUserId: string, limit = 6): Promise<Team[]> {
  const safeLimit = Math.max(1, Math.min(limit, 12));
  const rowsRes = await pool.query<TeamRow>(
    `${TEAM_SELECT_SQL} WHERE t.status IN ('OPEN', 'FULL') ORDER BY (t.status = 'OPEN') DESC, t.created_at DESC LIMIT $1`,
    [safeLimit],
  );
  return hydrateTeams(rowsRes.rows, currentUserId);
}
