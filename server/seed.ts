import {
  MOCK_CURRENT_USER,
  MOCK_NOTIFICATIONS,
  MOCK_OPPORTUNITIES,
  MOCK_STUDENTS,
} from '../src/data/mockData.ts';
import { pool } from './db.ts';
import { ensureSchema } from './schema.ts';

async function runDevelopmentSeed() {
  if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
    console.error('Refusing to run development seed in NODE_ENV=production without --force.');
    process.exit(1);
  }

  await ensureSchema();

  for (const student of MOCK_STUDENTS) {
    const isCurrent = student.id === MOCK_CURRENT_USER.id;
    await pool.query(
      `
        INSERT INTO users (
          id, institution_id, name, email, phone, department, year,
          skills, interested_in, availability, bio, show_email, show_phone,
          notif_new_opportunities, notif_matching_opportunities,
          notif_contact_requests, notif_opportunity_updates,
          onboarding_completed, created_at
        )
        VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8::jsonb, $9::jsonb, $10, $11, $12, $13,
          $14, $15, $16, $17, $18, $19
        )
        ON CONFLICT (id) DO NOTHING
      `,
      [
        student.id,
        student.institutionId,
        student.name,
        student.email,
        student.phone ?? null,
        student.department,
        student.year,
        JSON.stringify(student.skills),
        JSON.stringify(student.interestedIn),
        student.availability,
        student.bio ?? null,
        student.contactPreferences.showEmail,
        student.contactPreferences.showPhone,
        isCurrent ? MOCK_CURRENT_USER.notificationPreferences.newOpportunities : true,
        isCurrent ? MOCK_CURRENT_USER.notificationPreferences.matchingOpportunities : true,
        isCurrent ? MOCK_CURRENT_USER.notificationPreferences.contactRequests : true,
        isCurrent ? MOCK_CURRENT_USER.notificationPreferences.opportunityUpdates : true,
        true,
        student.createdAt,
      ],
    );
  }

  for (const opp of MOCK_OPPORTUNITIES) {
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
          $14, $15, $16, $17, $18::jsonb
        )
        ON CONFLICT (id) DO NOTHING
      `,
      [
        opp.id,
        opp.institutionId,
        opp.title,
        opp.type,
        opp.lookingFor,
        opp.roleNeeded,
        opp.preferredDepartment,
        opp.preferredYear,
        JSON.stringify(opp.skills),
        opp.description,
        opp.availability,
        opp.positionsAvailable,
        opp.createdById,
        opp.createdAt,
        opp.expiresAt,
        opp.status,
        opp.interestedCount,
        JSON.stringify(opp.interestedStudentIds),
      ],
    );
  }

  for (const notif of MOCK_NOTIFICATIONS) {
    await pool.query(
      `
        INSERT INTO notifications (
          id, user_id, type, title, message, created_at, read,
          action_url, related_opportunity_id, related_student_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (id) DO NOTHING
      `,
      [
        notif.id,
        notif.userId,
        notif.type,
        notif.title,
        notif.message,
        notif.createdAt,
        notif.read,
        notif.actionUrl ?? null,
        notif.relatedOpportunityId ?? null,
        notif.relatedStudentId ?? null,
      ],
    );
  }

  console.log('Development seed completed (existing records preserved).');
  await pool.end();
}

runDevelopmentSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
