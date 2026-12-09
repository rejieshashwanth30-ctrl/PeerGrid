import assert from 'node:assert/strict';
import test from 'node:test';
import { mapOpportunity, mapPublicStudent, type OpportunityJoinedRow, type UserRow } from '../server/mappers.ts';
import { collabService, scoreOpportunityRelevance } from '../src/services/collabService.ts';
import { formatRelativeTime, formatShortDate, getInitials, isToday } from '../src/utils/date.ts';
import { isAllowedInstitutionEmail, normalizeEmail } from '../src/utils/emailDomain.ts';
import { TEST_NOTIFICATIONS, TEST_OPPORTUNITIES, TEST_STUDENTS, TEST_USER } from './fixtures/testFixtures.ts';

test('institution config exposes SKCET defaults without hard-coding UI', () => {
  const inst = collabService.getInstitutionConfig();
  assert.equal(inst.code, 'SKCET');
  assert.ok(inst.departments.includes('AIML'));
  assert.ok(inst.departments.includes('CSE'));
  assert.ok(inst.departments.includes('ECE'));
  assert.deepEqual(inst.years, ['1st', '2nd', '3rd', '4th']);
});

test('filterStudents enforces privacy preferences for email and phone', () => {
  const all = collabService.filterStudents(TEST_STUDENTS, {});
  const cse = all.find((s) => s.id === 'test_stu_cse');
  const ece = all.find((s) => s.id === 'test_stu_ece');

  assert.ok(cse);
  assert.equal(cse.contactPreferences.showPhone, false);
  assert.equal(cse.phone, undefined);
  assert.equal(cse.email, 'csetest@skcet.ac.in');

  assert.ok(ece);
  assert.equal(ece.contactPreferences.showPhone, true);
  assert.ok(ece.phone && ece.phone.length > 0);
});

test('filterStudents filters by search, department, year, skill, and availability', () => {
  const eceStudents = collabService.filterStudents(TEST_STUDENTS, { department: 'ECE' });
  assert.equal(eceStudents.length, 1);
  assert.ok(eceStudents.every((s) => s.department === 'ECE'));

  const flutterDevs = collabService.filterStudents(TEST_STUDENTS, { skills: ['Flutter'] });
  assert.equal(flutterDevs.length, 2);
  assert.ok(flutterDevs.every((s) => s.skills.includes('Flutter')));

  const availableSecondYear = collabService.filterStudents(TEST_STUDENTS, {
    year: '2nd',
    availability: 'Available',
  });
  assert.equal(availableSecondYear.length, 1);
  assert.ok(availableSecondYear.every((s) => s.year === '2nd' && s.availability === 'Available'));

  const empty = collabService.filterStudents(TEST_STUDENTS, { search: 'nonexistent_skill_xyz' });
  assert.equal(empty.length, 0);
});

test('filterOpportunities filters active listings and sorts accurately', () => {
  const active = collabService.filterOpportunities(TEST_OPPORTUNITIES, {});
  assert.equal(active.length, 2);
  assert.ok(active.every((o) => o.status === 'active'));

  const expiringSoon = collabService.filterOpportunities(TEST_OPPORTUNITIES, {
    sort: 'expiring_soon',
  });
  for (let i = 1; i < expiringSoon.length; i++) {
    assert.ok(
      new Date(expiringSoon[i - 1].expiresAt).getTime() <=
        new Date(expiringSoon[i].expiresAt).getTime(),
    );
  }

  const relevant = collabService.filterOpportunities(
    TEST_OPPORTUNITIES,
    { sort: 'relevant' },
    TEST_USER,
  );
  assert.ok(
    scoreOpportunityRelevance(relevant[0], TEST_USER) >=
      scoreOpportunityRelevance(relevant[relevant.length - 1], TEST_USER),
  );
});

test('server mappers strip private email and phone fields when disabled', () => {
  const privateUserRow: UserRow = {
    id: 'stu_private',
    institution_id: 'inst_skcet',
    name: 'Private Student',
    email: 'private@skcet.ac.in',
    phone: '+91 90000 00000',
    department: 'CSE',
    year: '3rd',
    skills: ['Python'],
    interested_in: ['Projects'],
    availability: 'Available',
    bio: null,
    show_email: false,
    show_phone: false,
    notif_new_opportunities: true,
    notif_matching_opportunities: true,
    notif_contact_requests: true,
    notif_opportunity_updates: true,
    onboarding_completed: true,
    created_at: new Date(),
  };

  const publicStudent = mapPublicStudent(privateUserRow);
  assert.equal(publicStudent.email, '');
  assert.equal(publicStudent.phone, undefined);

  const oppRow: OpportunityJoinedRow = {
    id: 'opp_test',
    institution_id: 'inst_skcet',
    title: 'Test Opportunity',
    type: 'Project',
    looking_for: 'Collaborator',
    role_needed: 'Backend',
    preferred_department: 'Any',
    preferred_year: 'Any',
    skills: ['Node.js'],
    description: 'Testing server privacy sanitization.',
    availability: 'Flexible',
    positions_available: 1,
    created_by_id: 'stu_private',
    created_at: new Date(),
    expires_at: new Date(),
    status: 'active',
    interested_count: 0,
    interested_student_ids: [],
    author_name: 'Private Student',
    author_department: 'CSE',
    author_year: '3rd',
    author_email: 'private@skcet.ac.in',
    author_phone: '+91 90000 00000',
    author_show_email: false,
    author_show_phone: false,
  };

  const mappedOpp = mapOpportunity(oppRow);
  assert.equal(mappedOpp.createdBy.email, undefined);
  assert.equal(mappedOpp.createdBy.phone, undefined);
});

test('notifications cover all 6 semantic types and date helpers work', () => {
  const types = new Set(TEST_NOTIFICATIONS.map((n) => n.type));
  assert.ok(types.has('new_matching_opportunity'));
  assert.ok(types.has('opportunity_interest'));
  assert.ok(types.has('contact_request'));
  assert.ok(types.has('opportunity_expiring_soon'));
  assert.ok(types.has('opportunity_closed'));
  assert.ok(types.has('system_notification'));

  const now = new Date('2026-12-09T12:00:00Z');
  assert.equal(isToday('2026-12-09T09:00:00Z', now), true);
  assert.equal(formatRelativeTime('2026-12-09T10:00:00Z', now), '2 hours ago');
  assert.equal(formatShortDate('2026-12-20T00:00:00Z'), 'Dec 20');
  assert.equal(getInitials('Rejiesh Ashwanth V'), 'RV');
});

test('emailDomain enforces exact case-insensitive @skcet.ac.in restriction', () => {
  assert.equal(isAllowedInstitutionEmail('25am052@skcet.ac.in'), true);
  assert.equal(isAllowedInstitutionEmail('student@skcet.ac.in'), true);
  assert.equal(isAllowedInstitutionEmail('STUDENT@SKCET.AC.IN'), true);
  assert.equal(isAllowedInstitutionEmail('  student@skcet.ac.in  '), true);
  assert.equal(normalizeEmail('  STUDENT@SKCET.AC.IN  '), 'student@skcet.ac.in');

  const blockedCases = [
    'student@gmail.com',
    'student@yahoo.com',
    'student@outlook.com',
    'student@othercollege.ac.in',
    'student@skcet.com',
    'student@skcet.ac.in.example.com',
    'student@skcet.ac.in.fake',
    'student@fake-skcet.ac.in',
    '@skcet.ac.in',
    'a@b@skcet.ac.in',
    '',
  ];
  for (const candidate of blockedCases) {
    assert.equal(isAllowedInstitutionEmail(candidate), false, `Expected blocked: ${candidate}`);
  }
});
