import assert from 'node:assert/strict';
import test from 'node:test';
import { mapOpportunity, mapPublicStudent, type OpportunityJoinedRow, type UserRow } from '../server/mappers.ts';
import { collabService, scoreOpportunityRelevance } from '../src/services/collabService.ts';
import {
  MATCH_SCORE_THRESHOLD,
  scoreInterestedToInviteMatch,
  scoreInviteToStudentMatch,
} from '../src/services/matchingEngine.ts';
import { formatRelativeTime, formatShortDate, getInitials, isToday } from '../src/utils/date.ts';
import { isAllowedInstitutionEmail, normalizeEmail } from '../src/utils/emailDomain.ts';
import { buildTelHref, buildWhatsAppHref, normalizePhoneNumber } from '../src/utils/phone.ts';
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
    tools: ['Docker'],
    interested_in: ['Projects'],
    looking_for: 'Both',
    availability: 'Available',
    bio: null,
    show_email: false,
    show_phone: false,
    whatsapp_available: false,
    hackathon_participated: true,
    hackathon_count: 2,
    hackathon_entries: [],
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
  assert.equal(publicStudent.contactPreferences.whatsappAvailable, false);
  assert.equal(publicStudent.hackathonExperience?.count, 2);

  const oppRow: OpportunityJoinedRow = {
    id: 'opp_test',
    institution_id: 'inst_skcet',
    post_kind: 'INVITE',
    title: 'Test Opportunity',
    type: 'Project',
    looking_for: 'Collaborator',
    role_needed: 'Backend',
    preferred_department: 'Any',
    preferred_year: 'Any',
    skills: ['Node.js'],
    description: 'Testing server privacy sanitization.',
    past_experience: null,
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
    author_whatsapp_available: false,
    author_hackathon_count: 2,
  };

  const mappedOpp = mapOpportunity(oppRow);
  assert.equal(mappedOpp.postKind, 'INVITE');
  assert.equal(mappedOpp.createdBy.email, undefined);
  assert.equal(mappedOpp.createdBy.phone, undefined);
  assert.equal(mappedOpp.createdBy.hackathonCount, 2);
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

test('two-way matching engine works across departments and ignores unavailable users', () => {
  // Forward: AIML Invite -> CSE Interested student (cross-department match!)
  const crossDeptScore = scoreInviteToStudentMatch(
    {
      type: 'Hackathon',
      skills: ['UI/UX', 'Figma'],
      preferredDepartment: 'AIML',
      preferredYear: 'Any',
      availability: 'This Week',
      title: 'Looking for UI/UX designer for hackathon',
      roleNeeded: 'UI/UX Designer',
    },
    {
      department: 'CSE',
      year: '2nd',
      skills: ['UI/UX', 'React'],
      interestedIn: ['Hackathons'],
      availability: 'Available',
    },
    [{ type: 'Hackathon', skills: ['UI/UX'] }],
  );
  assert.ok(crossDeptScore >= MATCH_SCORE_THRESHOLD, `Expected match score >= ${MATCH_SCORE_THRESHOLD}, got ${crossDeptScore}`);

  // Reverse: CSE Interested -> AIML Invite creator
  const reverseScore = scoreInterestedToInviteMatch(
    {
      type: 'Hackathon',
      skills: ['AI/ML', 'Python'],
      availability: 'This Week',
      department: 'CSE',
      year: '2nd',
      interestedIn: ['Hackathons'],
    },
    {
      type: 'Hackathon',
      skills: ['Python', 'AI/ML'],
      preferredDepartment: 'AIML',
      preferredYear: 'Any',
      availability: 'This Week',
      title: 'Looking for hackathon team members',
    },
  );
  assert.ok(reverseScore >= MATCH_SCORE_THRESHOLD, `Expected reverse match >= ${MATCH_SCORE_THRESHOLD}, got ${reverseScore}`);

  // Unavailable or mismatched candidate must NOT match
  const unavailableScore = scoreInviteToStudentMatch(
    {
      type: 'Hackathon',
      skills: ['UI/UX'],
      preferredDepartment: 'Any',
      preferredYear: 'Any',
      availability: 'Immediately',
    },
    {
      department: 'CSE',
      year: '2nd',
      skills: ['UI/UX'],
      interestedIn: ['Hackathons'],
      availability: 'Not Available',
    },
  );
  assert.equal(unavailableScore, 0);

  const irrelevantScore = scoreInviteToStudentMatch(
    {
      type: 'Startup',
      skills: ['CAD / SolidWorks'],
      preferredDepartment: 'Mechanical',
      preferredYear: '4th',
      availability: 'Immediately',
    },
    {
      department: 'CSE',
      year: '1st',
      skills: ['Java'],
      interestedIn: ['Research'],
      availability: 'Limited',
    },
  );
  assert.ok(irrelevantScore < MATCH_SCORE_THRESHOLD);
});

test('phone normalization builds valid tel and WhatsApp deep links', () => {
  assert.equal(normalizePhoneNumber('98765 43210'), '+919876543210');
  assert.equal(normalizePhoneNumber('098765-43210'), '+919876543210');
  assert.equal(normalizePhoneNumber('+91 (98765) 43210'), '+919876543210');
  assert.equal(normalizePhoneNumber('+1 415 555 0199'), '+14155550199');
  assert.equal(normalizePhoneNumber('12345'), null);
  assert.equal(normalizePhoneNumber(''), null);

  assert.equal(buildTelHref('98765 43210'), 'tel:+919876543210');
  assert.equal(
    buildWhatsAppHref('+91 98765 43210', 'Hi from PeerGrid'),
    'https://wa.me/919876543210?text=Hi%20from%20PeerGrid',
  );
  assert.equal(buildWhatsAppHref('invalid'), null);
});
