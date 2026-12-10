import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import dotenv from 'dotenv';
import express from 'express';
import { pool, isDatabaseConfigured } from '../server/db.ts';
import { ensureSchema } from '../server/schema.ts';
import { globalErrorHandler, HttpError } from '../server/middleware.ts';
import type { UserRow } from '../server/mappers.ts';
import { createTeamsRouter } from '../server/teams.ts';

dotenv.config();

async function insertTestUser(params: {
  id: string;
  name: string;
  email: string;
  department: string;
  year: string;
  skills?: string[];
  interestedIn?: string[];
}): Promise<UserRow> {
  const res = await pool.query<UserRow>(
    `
      INSERT INTO users (
        id, institution_id, name, email, department, year,
        skills, tools, interested_in, looking_for, availability,
        bio, show_email, show_phone, whatsapp_available,
        hackathon_participated, hackathon_count, hackathon_entries,
        onboarding_completed, created_at
      )
      VALUES (
        $1, 'inst_skcet', $2, $3, $4, $5,
        $6::jsonb, $7::jsonb, $8::jsonb, 'Project Teammate', 'Available',
        '', TRUE, FALSE, FALSE,
        TRUE, 1, '[]'::jsonb,
        TRUE, NOW()
      )
      RETURNING *
    `,
    [
      params.id,
      params.name,
      params.email,
      params.department,
      params.year,
      JSON.stringify(params.skills ?? ['React']),
      '[]',
      JSON.stringify(params.interestedIn ?? ['Projects']),
    ],
  );
  return res.rows[0];
}

async function apiJson<T = Record<string, unknown>>(
  baseUrl: string,
  path: string,
  options: {
    method?: string;
    userId?: string;
    body?: unknown;
  } = {},
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = {};
  if (options.userId) {
    headers['x-test-user-id'] = options.userId;
    headers['authorization'] = `Bearer test-session-token-${options.userId}`;
  }
  if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  const data = (text ? JSON.parse(text) : {}) as T;
  return { status: res.status, data };
}

test('Team Formation lifecycle, notifications, IDOR security, and concurrent acceptance', async () => {
  assert.equal(
    isDatabaseConfigured,
    true,
    'DATABASE_URL must be configured to run Team Formation integration tests',
  );

  await ensureSchema();

  const suffix = globalThis.crypto.randomUUID().slice(0, 8);
  const creatorId = `u_test_creator_${suffix}`;
  const studentAId = `u_test_stda_${suffix}`;
  const studentBId = `u_test_stdb_${suffix}`;
  const outsiderId = `u_test_out_${suffix}`;
  const createdUserIds = [creatorId, studentAId, studentBId, outsiderId];
  const createdTeamIds: string[] = [];

  const usersMap = new Map<string, UserRow>();

  const testApp = express();
  testApp.use(express.json());
  testApp.use(
    '/api',
    createTeamsRouter(async (req) => {
      const uid = req.header('x-test-user-id');
      if (!uid) {
        throw new HttpError(401, 'Authentication required.', 'AUTH_REQUIRED');
      }
      const user = usersMap.get(uid);
      if (!user) {
        throw new HttpError(401, 'Unknown test user.', 'AUTH_REQUIRED');
      }
      return user;
    }),
  );
  testApp.use(globalErrorHandler);

  let server: http.Server | null = null;

  try {
    // Seed isolated test students across different departments & unrelated skills (verifies ZERO skill matching)
    usersMap.set(
      creatorId,
      await insertTestUser({
        id: creatorId,
        name: 'Creator Test',
        email: `creator_${suffix}@skcet.ac.in`,
        department: 'CSE',
        year: '3rd',
        skills: ['Python'],
        interestedIn: ['Hackathons'],
      }),
    );
    usersMap.set(
      studentAId,
      await insertTestUser({
        id: studentAId,
        name: 'Mechanical Student',
        email: `stda_${suffix}@skcet.ac.in`,
        department: 'Mechanical',
        year: '2nd',
        skills: ['AutoCAD'], // Intentionally unrelated to ML / AI to verify ZERO skill matching
        interestedIn: ['Collaborations'],
      }),
    );
    usersMap.set(
      studentBId,
      await insertTestUser({
        id: studentBId,
        name: 'ECE Student',
        email: `stdb_${suffix}@skcet.ac.in`,
        department: 'ECE',
        year: '4th',
        skills: ['Embedded C'],
        interestedIn: ['Research'],
      }),
    );
    usersMap.set(
      outsiderId,
      await insertTestUser({
        id: outsiderId,
        name: 'IT Outsider',
        email: `out_${suffix}@skcet.ac.in`,
        department: 'IT',
        year: '1st',
        skills: ['Java'],
        interestedIn: ['Startups'],
      }),
    );

    server = await new Promise<http.Server>((resolve) => {
      const s = testApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // 1. Unauthenticated access must fail with 401
    const unauthRes = await apiJson(baseUrl, '/api/teams');
    assert.equal(unauthRes.status, 401);

    // 2. Create DRAFT team WITHOUT occupying a creator role slot
    const draftCreate = await apiJson<{ team: any }>(baseUrl, '/api/teams', {
      method: 'POST',
      userId: creatorId,
      body: {
        name: `Test Team ${suffix}`,
        building: 'Campus solar energy dashboard',
        description: 'Cross-department prototype team.',
        category: 'Hackathon',
        roles: [
          { name: 'ML / AI', requiredCount: 1 },
          { name: 'UI/UX', requiredCount: 2 },
        ],
        publishNow: false,
      },
    });
    assert.equal(draftCreate.status, 201);
    const draftTeam = draftCreate.data.team;
    createdTeamIds.push(draftTeam.id);
    assert.equal(draftTeam.status, 'DRAFT');
    assert.equal(draftTeam.totalRequired, 3);
    assert.equal(draftTeam.totalFilled, 0);
    assert.equal(draftTeam.creatorRoleId, undefined);

    const creatorDraftDetail = await apiJson<{ team: any }>(
      baseUrl,
      `/api/teams/${draftTeam.id}`,
      { userId: creatorId },
    );
    assert.equal(creatorDraftDetail.status, 200);
    assert.equal(creatorDraftDetail.data.team.members.length, 0);

    // DRAFT team must NOT be visible to non-creators
    const outsiderDraft = await apiJson(baseUrl, `/api/teams/${draftTeam.id}`, {
      userId: studentAId,
    });
    assert.equal(outsiderDraft.status, 404);

    // Non-creator cannot publish someone else's DRAFT team
    const outsiderPublish = await apiJson(baseUrl, `/api/teams/${draftTeam.id}/publish`, {
      method: 'POST',
      userId: studentAId,
    });
    assert.equal(outsiderPublish.status, 403);

    // Count all onboarded non-creator users in Neon BEFORE publishing to verify full fan-out
    const eligibleCountRes = await pool.query<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM users WHERE onboarding_completed = TRUE AND id <> $1`,
      [creatorId],
    );
    const expectedNotifRecipients = eligibleCountRes.rows[0].count;

    // 3. Creator publishes team -> OPEN + ALL other users notified regardless of skills/department
    const pubRes = await apiJson<{ team: any }>(baseUrl, `/api/teams/${draftTeam.id}/publish`, {
      method: 'POST',
      userId: creatorId,
    });
    assert.equal(pubRes.status, 200);
    assert.equal(pubRes.data.team.status, 'OPEN');

    const fanoutRes = await pool.query<{ user_id: string; type: string; title: string }>(
      `SELECT user_id, type, title FROM notifications WHERE related_team_id = $1 AND type = 'TEAM_CREATED'`,
      [draftTeam.id],
    );
    assert.equal(fanoutRes.rows.length, expectedNotifRecipients);
    assert.equal(
      fanoutRes.rows.some((r) => r.user_id === creatorId),
      false,
      'Creator must not receive their own TEAM_CREATED notification',
    );
    assert.equal(
      fanoutRes.rows.some((r) => r.user_id === studentAId),
      true,
      'Mechanical/AutoCAD student must still receive TEAM_CREATED notification (no skill filtering)',
    );
    assert.equal(fanoutRes.rows[0]?.title, 'New Team Available');

    // 4. Published OPEN team is now visible to students
    const viewOpen = await apiJson<{ team: any }>(baseUrl, `/api/teams/${draftTeam.id}`, {
      userId: studentAId,
    });
    assert.equal(viewOpen.status, 200);
    const mlRole = viewOpen.data.team.roles.find((r: any) => r.name === 'ML / AI');
    const uiRole = viewOpen.data.team.roles.find((r: any) => r.name === 'UI/UX');
    assert.ok(mlRole && uiRole);

    // Creator cannot request to join their own team
    const selfJoin = await apiJson(baseUrl, `/api/teams/${draftTeam.id}/requests`, {
      method: 'POST',
      userId: creatorId,
      body: { roleId: mlRole.id },
    });
    assert.equal(selfJoin.status, 400);

    // 5. Concurrent duplicate join requests from Student A -> exactly one 201 and one 409 REQUEST_ALREADY_PENDING
    const [dup1, dup2] = await Promise.all([
      apiJson<{ request?: any; code?: string }>(baseUrl, `/api/teams/${draftTeam.id}/requests`, {
        method: 'POST',
        userId: studentAId,
        body: { roleId: uiRole.id, message: 'Excited to contribute!' },
      }),
      apiJson<{ request?: any; code?: string }>(baseUrl, `/api/teams/${draftTeam.id}/requests`, {
        method: 'POST',
        userId: studentAId,
        body: { roleId: uiRole.id, message: 'Duplicate rapid click' },
      }),
    ]);
    const dupStatuses = [dup1.status, dup2.status].sort((a, b) => a - b);
    assert.deepEqual(dupStatuses, [201, 409]);

    const firstReqId = dup1.status === 201 ? dup1.data.request.id : dup2.data.request.id;

    // Student cancels then re-applies cleanly for ML / AI (1 slot)
    const cancelRes = await apiJson(baseUrl, `/api/team-requests/${firstReqId}/cancel`, {
      method: 'POST',
      userId: studentAId,
    });
    assert.equal(cancelRes.status, 200);

    const reApplyA = await apiJson<{ request: any }>(baseUrl, `/api/teams/${draftTeam.id}/requests`, {
      method: 'POST',
      userId: studentAId,
      body: { roleId: mlRole.id, message: 'Applying for ML / AI' },
    });
    assert.equal(reApplyA.status, 201);

    // Non-creator cannot view team's incoming requests list (403 IDOR check)
    const idorRequests = await apiJson(baseUrl, `/api/teams/${draftTeam.id}/requests`, {
      userId: outsiderId,
    });
    assert.equal(idorRequests.status, 403);

    // Student B also applies for the SAME single ML / AI slot (1 required)
    const applyB = await apiJson<{ request: any }>(baseUrl, `/api/teams/${draftTeam.id}/requests`, {
      method: 'POST',
      userId: studentBId,
      body: { roleId: mlRole.id, message: 'Also applying for ML / AI' },
    });
    assert.equal(applyB.status, 201);

    // 6. CONCURRENT ACCEPT RACE TEST: Creator fires two simultaneous Accept requests for the 1 ML / AI slot
    const [acceptA, acceptB] = await Promise.all([
      apiJson<{ team?: any; code?: string }>(
        baseUrl,
        `/api/teams/${draftTeam.id}/requests/${reApplyA.data.request.id}/accept`,
        { method: 'POST', userId: creatorId },
      ),
      apiJson<{ team?: any; code?: string }>(
        baseUrl,
        `/api/teams/${draftTeam.id}/requests/${applyB.data.request.id}/accept`,
        { method: 'POST', userId: creatorId },
      ),
    ]);

    const acceptStatuses = [acceptA.status, acceptB.status].sort((a, b) => a - b);
    assert.deepEqual(acceptStatuses, [200, 409], 'Concurrent accept must fill slot once and reject the second with 409');

    const winnerReqId = acceptA.status === 200 ? reApplyA.data.request.id : applyB.data.request.id;
    const loserReqId = acceptA.status === 200 ? applyB.data.request.id : reApplyA.data.request.id;
    const winnerUserId = acceptA.status === 200 ? studentAId : studentBId;
    const loserUserId = acceptA.status === 200 ? studentBId : studentAId;

    // Verify DB integrity: filled_count === 1 === required_count, never oversubscribed
    const roleCheck = await pool.query<{ filled_count: number; required_count: number }>(
      `SELECT filled_count, required_count FROM team_roles WHERE id = $1`,
      [mlRole.id],
    );
    assert.equal(roleCheck.rows[0].filled_count, 1);
    assert.equal(roleCheck.rows[0].required_count, 1);

    // New request for already full ML / AI role must fail with 409 ROLE_FULL
    const fullRoleAttempt = await apiJson<{ code: string }>(
      baseUrl,
      `/api/teams/${draftTeam.id}/requests`,
      {
        method: 'POST',
        userId: outsiderId,
        body: { roleId: mlRole.id },
      },
    );
    assert.equal(fullRoleAttempt.status, 409);
    assert.equal(fullRoleAttempt.data.code, 'ROLE_FULL');

    // Creator rejects loser's pending ML request cleanly, then re-accepts via outsider on UI/UX slot?
    // Wait: let's reject loser's ML request and verify they can re-apply for UI/UX!
    const rejectLoser = await apiJson<{ request: any }>(
      baseUrl,
      `/api/teams/${draftTeam.id}/requests/${loserReqId}/reject`,
      {
        method: 'POST',
        userId: creatorId,
        body: { reason: 'ML slot just got filled — please apply for UI/UX if interested.' },
      },
    );
    assert.equal(rejectLoser.status, 200);
    assert.equal(rejectLoser.data.request.status, 'REJECTED');

    // Creator cannot reduce ML / AI requiredCount to 0 while 1 member is filled (400 ROLE_COUNT_BELOW_FILLED)
    const badShrink = await apiJson<{ code: string }>(baseUrl, `/api/teams/${draftTeam.id}`, {
      method: 'PATCH',
      userId: creatorId,
      body: {
        roles: [
          { id: mlRole.id, name: 'ML / AI', requiredCount: 0 },
          { id: uiRole.id, name: 'UI/UX', requiredCount: 2 },
        ],
      },
    });
    assert.equal(badShrink.status, 400);

    // 7. Create a 2-slot team WITH creator occupying 1 slot -> 1 slot left -> Accept fills team -> OPEN -> FULL
    const creatorTeamRes = await apiJson<{ team: any }>(baseUrl, '/api/teams', {
      method: 'POST',
      userId: creatorId,
      body: {
        name: `Full Transition Team ${suffix}`,
        building: 'Smart campus bus tracker',
        description: 'Testing automatic FULL state transition and creator slot occupancy.',
        category: 'Project',
        roles: [{ name: 'Flutter', requiredCount: 2 }],
        creatorRoleName: 'Flutter',
        publishNow: true,
      },
    });
    assert.equal(creatorTeamRes.status, 201);
    const fullTeam = creatorTeamRes.data.team;
    createdTeamIds.push(fullTeam.id);
    assert.equal(fullTeam.status, 'OPEN');
    assert.equal(fullTeam.totalRequired, 2);
    assert.equal(fullTeam.totalFilled, 1);

    const flutterRoleId = fullTeam.roles[0].id;
    const reqA2 = await apiJson<{ request: any }>(baseUrl, `/api/teams/${fullTeam.id}/requests`, {
      method: 'POST',
      userId: studentAId,
      body: { roleId: flutterRoleId },
    });
    const reqB2 = await apiJson<{ request: any }>(baseUrl, `/api/teams/${fullTeam.id}/requests`, {
      method: 'POST',
      userId: studentBId,
      body: { roleId: flutterRoleId },
    });
    assert.equal(reqA2.status, 201);
    assert.equal(reqB2.status, 201);

    // Accept Student A -> fills final slot -> team becomes FULL and Student B's pending request becomes CLOSED_TEAM_FULL
    const fillTeamAccept = await apiJson<{ team: any }>(
      baseUrl,
      `/api/teams/${fullTeam.id}/requests/${reqA2.data.request.id}/accept`,
      { method: 'POST', userId: creatorId },
    );
    assert.equal(fillTeamAccept.status, 200);
    assert.equal(fillTeamAccept.data.team.status, 'FULL');
    assert.equal(fillTeamAccept.data.team.totalFilled, 2);

    const reqCheckB2 = await pool.query<{ status: string }>(
      `SELECT status FROM team_join_requests WHERE id = $1`,
      [reqB2.data.request.id],
    );
    assert.equal(reqCheckB2.rows[0].status, 'CLOSED_TEAM_FULL');

    // Outsider cannot request to join FULL team (409 TEAM_FULL)
    const joinFullAttempt = await apiJson<{ code: string }>(
      baseUrl,
      `/api/teams/${fullTeam.id}/requests`,
      {
        method: 'POST',
        userId: outsiderId,
        body: { roleId: flutterRoleId },
      },
    );
    assert.equal(joinFullAttempt.status, 409);
    assert.equal(joinFullAttempt.data.code, 'TEAM_FULL');

    // Student A leaves the FULL team -> role opens -> team becomes OPEN again
    const leaveRes = await apiJson(baseUrl, `/api/teams/${fullTeam.id}/leave`, {
      method: 'POST',
      userId: studentAId,
    });
    assert.equal(leaveRes.status, 200);

    const afterLeave = await apiJson<{ team: any }>(baseUrl, `/api/teams/${fullTeam.id}`, {
      userId: creatorId,
    });
    assert.equal(afterLeave.status, 200);
    assert.equal(afterLeave.data.team.status, 'OPEN');
    assert.equal(afterLeave.data.team.totalFilled, 1);

    // Winner of first team (draftTeam) and loser/outsider test Close Team workflow:
    // Submit pending request from outsider on UI/UX then Creator closes draftTeam
    const pendingBeforeClose = await apiJson<{ request: any }>(
      baseUrl,
      `/api/teams/${draftTeam.id}/requests`,
      {
        method: 'POST',
        userId: outsiderId,
        body: { roleId: uiRole.id },
      },
    );
    assert.equal(pendingBeforeClose.status, 201);

    const closeRes = await apiJson<{ team: any }>(baseUrl, `/api/teams/${draftTeam.id}/close`, {
      method: 'POST',
      userId: creatorId,
    });
    assert.equal(closeRes.status, 200);
    assert.equal(closeRes.data.team.status, 'CLOSED');

    const closedReqCheck = await pool.query<{ status: string }>(
      `SELECT status FROM team_join_requests WHERE id = $1`,
      [pendingBeforeClose.data.request.id],
    );
    assert.equal(closedReqCheck.rows[0].status, 'CLOSED_BY_CREATOR');

    // Verify accepted & rejected & full & closed notification flow all recorded cleanly
    const winnerNotifs = await pool.query<{ type: string }>(
      `SELECT type FROM notifications WHERE user_id = $1 AND related_team_id = $2`,
      [winnerUserId, draftTeam.id],
    );
    assert.ok(winnerNotifs.rows.some((r) => r.type === 'TEAM_REQUEST_ACCEPTED'));

    const loserNotifs = await pool.query<{ type: string }>(
      `SELECT type FROM notifications WHERE user_id = $1 AND related_team_id = $2`,
      [loserUserId, draftTeam.id],
    );
    assert.ok(loserNotifs.rows.some((r) => r.type === 'TEAM_REQUEST_REJECTED'));

    const outsiderClosedNotif = await pool.query<{ type: string }>(
      `SELECT type FROM notifications WHERE user_id = $1 AND related_team_id = $2`,
      [outsiderId, draftTeam.id],
    );
    assert.ok(outsiderClosedNotif.rows.some((r) => r.type === 'TEAM_CLOSED'));

    // Also avoid unused variable lint on winnerReqId/loserReqId
    assert.ok(winnerReqId && loserReqId);
  } finally {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    if (createdTeamIds.length > 0) {
      await pool.query('DELETE FROM notifications WHERE related_team_id = ANY($1)', [
        createdTeamIds,
      ]);
      await pool.query('DELETE FROM teams WHERE id = ANY($1)', [createdTeamIds]);
    }
    await pool.query('DELETE FROM notifications WHERE user_id = ANY($1)', [createdUserIds]);
    await pool.query('DELETE FROM users WHERE id = ANY($1)', [createdUserIds]);
    await pool.end();
  }
});
