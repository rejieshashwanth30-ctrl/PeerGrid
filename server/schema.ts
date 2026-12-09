import { DEFAULT_INSTITUTION } from '../src/config/institution.ts';
import { pool } from './db.ts';

/**
 * Ensures PostgreSQL schema and default institution configuration exist.
 * Does NOT seed mock users, opportunities, or notifications.
 * For development sample data, run `npm run seed` explicitly.
 */
export async function ensureSchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS institutions (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email_domain TEXT NOT NULL,
      departments JSONB NOT NULL,
      years JSONB NOT NULL,
      skills_catalog JSONB NOT NULL,
      interest_categories JSONB NOT NULL,
      opportunity_types JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      department TEXT NOT NULL,
      year TEXT NOT NULL,
      skills JSONB NOT NULL DEFAULT '[]'::jsonb,
      interested_in JSONB NOT NULL DEFAULT '[]'::jsonb,
      availability TEXT NOT NULL DEFAULT 'Available',
      bio TEXT,
      show_email BOOLEAN NOT NULL DEFAULT TRUE,
      show_phone BOOLEAN NOT NULL DEFAULT FALSE,
      notif_new_opportunities BOOLEAN NOT NULL DEFAULT TRUE,
      notif_matching_opportunities BOOLEAN NOT NULL DEFAULT TRUE,
      notif_contact_requests BOOLEAN NOT NULL DEFAULT TRUE,
      notif_opportunity_updates BOOLEAN NOT NULL DEFAULT TRUE,
      onboarding_completed BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS opportunities (
      id TEXT PRIMARY KEY,
      institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      looking_for TEXT NOT NULL,
      role_needed TEXT NOT NULL,
      preferred_department TEXT NOT NULL,
      preferred_year TEXT NOT NULL,
      skills JSONB NOT NULL DEFAULT '[]'::jsonb,
      description TEXT NOT NULL,
      availability TEXT NOT NULL,
      positions_available INTEGER NOT NULL DEFAULT 1,
      created_by_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      interested_count INTEGER NOT NULL DEFAULT 0,
      interested_student_ids JSONB NOT NULL DEFAULT '[]'::jsonb
    );

    CREATE TABLE IF NOT EXISTS opportunity_bookmarks (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, opportunity_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      read BOOLEAN NOT NULL DEFAULT FALSE,
      action_url TEXT,
      related_opportunity_id TEXT,
      related_student_id TEXT
    );

    CREATE TABLE IF NOT EXISTS notification_subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint TEXT NOT NULL,
      permission_state TEXT NOT NULL,
      user_agent TEXT,
      subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS contact_requests (
      id TEXT PRIMARY KEY,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      recipient_student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      opportunity_id TEXT REFERENCES opportunities(id) ON DELETE SET NULL,
      channel TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Ensure institution metadata exists idempotently
  await pool.query(
    `
      INSERT INTO institutions (
        id, code, name, full_name, email_domain,
        departments, years, skills_catalog, interest_categories, opportunity_types
      )
      VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb)
      ON CONFLICT (id) DO UPDATE SET
        skills_catalog = EXCLUDED.skills_catalog
    `,
    [
      DEFAULT_INSTITUTION.id,
      DEFAULT_INSTITUTION.code,
      DEFAULT_INSTITUTION.name,
      DEFAULT_INSTITUTION.fullName,
      DEFAULT_INSTITUTION.emailDomain,
      JSON.stringify(DEFAULT_INSTITUTION.departments),
      JSON.stringify(DEFAULT_INSTITUTION.years),
      JSON.stringify(DEFAULT_INSTITUTION.skillsCatalog),
      JSON.stringify(DEFAULT_INSTITUTION.interestCategories),
      JSON.stringify(DEFAULT_INSTITUTION.opportunityTypes),
    ],
  );
}
