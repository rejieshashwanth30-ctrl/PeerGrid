import { DEFAULT_INSTITUTION } from '../src/config/institution.ts';
import { pool } from './db.ts';

/**
 * Ensures PostgreSQL schema, columns, constraints, indexes, and default institution
 * configuration exist idempotently. Does NOT seed mock business data.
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
      tools JSONB NOT NULL DEFAULT '[]'::jsonb,
      interested_in JSONB NOT NULL DEFAULT '[]'::jsonb,
      looking_for TEXT NOT NULL DEFAULT 'Both',
      availability TEXT NOT NULL DEFAULT 'Available',
      bio TEXT,
      show_email BOOLEAN NOT NULL DEFAULT TRUE,
      show_phone BOOLEAN NOT NULL DEFAULT FALSE,
      whatsapp_available BOOLEAN NOT NULL DEFAULT FALSE,
      hackathon_participated BOOLEAN NOT NULL DEFAULT FALSE,
      hackathon_count INTEGER NOT NULL DEFAULT 0,
      hackathon_entries JSONB NOT NULL DEFAULT '[]'::jsonb,
      notif_new_opportunities BOOLEAN NOT NULL DEFAULT TRUE,
      notif_matching_opportunities BOOLEAN NOT NULL DEFAULT TRUE,
      notif_contact_requests BOOLEAN NOT NULL DEFAULT TRUE,
      notif_opportunity_updates BOOLEAN NOT NULL DEFAULT TRUE,
      onboarding_completed BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS tools JSONB NOT NULL DEFAULT '[]'::jsonb;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS looking_for TEXT NOT NULL DEFAULT 'Both';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS whatsapp_available BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS hackathon_participated BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS hackathon_count INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS hackathon_entries JSONB NOT NULL DEFAULT '[]'::jsonb;

    CREATE TABLE IF NOT EXISTS opportunities (
      id TEXT PRIMARY KEY,
      institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
      post_kind TEXT NOT NULL DEFAULT 'INVITE',
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      looking_for TEXT NOT NULL,
      role_needed TEXT NOT NULL,
      preferred_department TEXT NOT NULL,
      preferred_year TEXT NOT NULL,
      skills JSONB NOT NULL DEFAULT '[]'::jsonb,
      description TEXT NOT NULL,
      past_experience TEXT,
      availability TEXT NOT NULL,
      positions_available INTEGER NOT NULL DEFAULT 1,
      created_by_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      interested_count INTEGER NOT NULL DEFAULT 0,
      interested_student_ids JSONB NOT NULL DEFAULT '[]'::jsonb
    );

    ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS post_kind TEXT NOT NULL DEFAULT 'INVITE';
    ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS past_experience TEXT;

    CREATE TABLE IF NOT EXISTS opportunity_bookmarks (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, opportunity_id)
    );

    -- Team Formation tables
    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY,
      institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
      creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      building TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'OPEN', 'FULL', 'CLOSED')),
      creator_role_id TEXT,
      deadline TIMESTAMPTZ,
      start_date TIMESTAMPTZ,
      expected_duration TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      published_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS team_roles (
      id TEXT PRIMARY KEY,
      team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      required_count INTEGER NOT NULL CHECK (required_count >= 1 AND required_count <= 25),
      filled_count INTEGER NOT NULL DEFAULT 0 CHECK (filled_count >= 0 AND filled_count <= required_count),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id TEXT PRIMARY KEY,
      team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role_id TEXT NOT NULL REFERENCES team_roles(id) ON DELETE CASCADE,
      is_creator BOOLEAN NOT NULL DEFAULT FALSE,
      joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (team_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS team_join_requests (
      id TEXT PRIMARY KEY,
      team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role_id TEXT NOT NULL REFERENCES team_roles(id) ON DELETE CASCADE,
      message TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'CLOSED_TEAM_FULL', 'CLOSED_BY_CREATOR')),
      rejection_reason TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      responded_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS team_audit_logs (
      id TEXT PRIMARY KEY,
      team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      details JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
      related_student_id TEXT,
      related_team_id TEXT REFERENCES teams(id) ON DELETE CASCADE
    );

    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS related_team_id TEXT REFERENCES teams(id) ON DELETE CASCADE;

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

    CREATE TABLE IF NOT EXISTS connections (
      id TEXT PRIMARY KEY,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      opportunity_id TEXT REFERENCES opportunities(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Targeted production indexes matching query predicates & sort order
    CREATE INDEX IF NOT EXISTS idx_users_discover
      ON users (department, year, availability, created_at DESC)
      WHERE onboarding_completed = TRUE;

    CREATE INDEX IF NOT EXISTS idx_users_email_lower
      ON users (LOWER(email));

    CREATE INDEX IF NOT EXISTS idx_users_skills_gin
      ON users USING GIN (skills);

    CREATE INDEX IF NOT EXISTS idx_users_interests_gin
      ON users USING GIN (interested_in);

    CREATE INDEX IF NOT EXISTS idx_users_hackathon_count
      ON users (hackathon_count DESC)
      WHERE onboarding_completed = TRUE;

    CREATE INDEX IF NOT EXISTS idx_opportunities_status_created
      ON opportunities (status, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_opportunities_kind_status_created
      ON opportunities (post_kind, status, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_opportunities_owner_created
      ON opportunities (created_by_id, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_opportunities_filters
      ON opportunities (type, preferred_department, preferred_year, availability)
      WHERE status = 'active';

    CREATE INDEX IF NOT EXISTS idx_opportunities_expires
      ON opportunities (expires_at ASC)
      WHERE status = 'active';

    CREATE INDEX IF NOT EXISTS idx_opportunities_skills_gin
      ON opportunities USING GIN (skills);

    -- Team Formation indexes & unique constraints
    CREATE INDEX IF NOT EXISTS idx_teams_status_created
      ON teams (status, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_teams_creator
      ON teams (creator_id, created_at DESC);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_team_roles_unique_name
      ON team_roles (team_id, LOWER(name));

    CREATE INDEX IF NOT EXISTS idx_team_roles_team
      ON team_roles (team_id);

    CREATE INDEX IF NOT EXISTS idx_team_members_team
      ON team_members (team_id);

    CREATE INDEX IF NOT EXISTS idx_team_members_user
      ON team_members (user_id);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_team_join_requests_pending
      ON team_join_requests (team_id, user_id)
      WHERE status = 'PENDING';

    CREATE INDEX IF NOT EXISTS idx_team_join_requests_team_status
      ON team_join_requests (team_id, status, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_team_join_requests_user
      ON team_join_requests (user_id, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_team_audit_team
      ON team_audit_logs (team_id, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_notifications_user_created
      ON notifications (user_id, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
      ON notifications (user_id)
      WHERE read = FALSE;

    -- Prevent duplicate match/status notifications for the same recipient + post + type
    DELETE FROM notifications a
    USING notifications b
    WHERE a.ctid < b.ctid
      AND a.user_id = b.user_id
      AND a.related_opportunity_id IS NOT NULL
      AND a.related_opportunity_id = b.related_opportunity_id
      AND a.type = b.type
      AND a.type IN ('new_matching_opportunity', 'interested_match', 'opportunity_closed', 'opportunity_expiring_soon');

    CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedup
      ON notifications (user_id, related_opportunity_id, type)
      WHERE related_opportunity_id IS NOT NULL
        AND type IN ('new_matching_opportunity', 'interested_match', 'opportunity_closed', 'opportunity_expiring_soon');

    CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_team_dedup
      ON notifications (user_id, related_team_id, type)
      WHERE related_team_id IS NOT NULL
        AND type IN ('TEAM_CREATED', 'TEAM_FULL', 'TEAM_CLOSED');

    CREATE INDEX IF NOT EXISTS idx_contact_requests_dedup
      ON contact_requests (sender_id, recipient_student_id, opportunity_id, created_at DESC);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_connections_pair
      ON connections (sender_id, receiver_id);

    CREATE INDEX IF NOT EXISTS idx_connections_receiver
      ON connections (receiver_id, status, created_at DESC);

    -- Deduplicate any pre-existing notification subscriptions before enforcing unique index
    DELETE FROM notification_subscriptions a
    USING notification_subscriptions b
    WHERE a.ctid < b.ctid
      AND a.user_id = b.user_id
      AND a.endpoint = b.endpoint;

    CREATE UNIQUE INDEX IF NOT EXISTS idx_notif_subs_user_endpoint
      ON notification_subscriptions (user_id, endpoint);
  `);

  // Ensure institution metadata exists and reflects current catalog options idempotently
  await pool.query(
    `
      INSERT INTO institutions (
        id, code, name, full_name, email_domain,
        departments, years, skills_catalog, interest_categories, opportunity_types
      )
      VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb)
      ON CONFLICT (id) DO UPDATE SET
        skills_catalog = EXCLUDED.skills_catalog,
        interest_categories = EXCLUDED.interest_categories,
        opportunity_types = EXCLUDED.opportunity_types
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
