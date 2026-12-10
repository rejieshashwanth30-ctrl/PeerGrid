import type {
  AvailabilityStatus,
  InterestCategory,
  OpportunityAvailability,
  OpportunityType,
  YearOfStudy,
} from '../types/domain.ts';

export interface InviteMatchInput {
  type: OpportunityType | string;
  skills: string[];
  preferredDepartment: string;
  preferredYear: YearOfStudy | 'Any' | string;
  availability: OpportunityAvailability | string;
  title?: string;
  roleNeeded?: string;
}

export interface StudentProfileMatchInput {
  department: string;
  year: YearOfStudy | string;
  skills: string[];
  tools?: string[];
  interestedIn: Array<InterestCategory | string>;
  availability: AvailabilityStatus | string;
}

export interface InterestedPostMatchInput {
  type: OpportunityType | string;
  skills: string[];
  availability: OpportunityAvailability | string;
  title?: string;
  roleNeeded?: string;
  department: string;
  year: YearOfStudy | string;
  interestedIn?: Array<InterestCategory | string>;
}

const OPPORTUNITY_TO_INTEREST: Record<string, string[]> = {
  hackathon: ['hackathons', 'competitions', 'projects'],
  research: ['research', 'collaborations'],
  project: ['projects', 'collaborations', 'open source'],
  startup: ['startups', 'projects', 'collaborations'],
  competition: ['competitions', 'hackathons'],
  collaboration: ['collaborations', 'projects', 'open source'],
  other: ['collaborations', 'other'],
};

function toLowerSet(values: string[] = []): Set<string> {
  return new Set(values.map((v) => v.trim().toLowerCase()).filter(Boolean));
}

function countOverlap(a: Set<string>, b: Set<string>): number {
  let count = 0;
  for (const item of a) {
    if (b.has(item)) count++;
  }
  return count;
}

export const MATCH_SCORE_THRESHOLD = 25;

/**
 * Deterministic matching score (0..100+) between an INVITE post and a student/INTERESTED profile.
 * Department is strictly an optional signal (+5 when explicitly matched), never a blocker.
 */
export function scoreInviteToStudentMatch(
  invite: InviteMatchInput,
  student: StudentProfileMatchInput,
  studentInterestedPosts: Array<{ type: string; skills: string[]; title?: string }> = [],
): number {
  if (student.availability === 'Not Available') {
    return 0;
  }

  let score = 0;

  // 1. Interest / category alignment (+40)
  const inviteTypeLower = String(invite.type || '').trim().toLowerCase();
  const mappedInterests = OPPORTUNITY_TO_INTEREST[inviteTypeLower] ?? [inviteTypeLower];
  const studentInterests = toLowerSet(student.interestedIn);

  const hasProfileInterestMatch = mappedInterests.some((interest) =>
    studentInterests.has(interest),
  );
  const hasInterestedPostTypeMatch = studentInterestedPosts.some(
    (p) => String(p.type || '').trim().toLowerCase() === inviteTypeLower,
  );

  if (hasProfileInterestMatch || hasInterestedPostTypeMatch) {
    score += 40;
  }

  // 2. Skill + tool overlap (+30 when skills overlap, up to +30)
  const inviteSkills = toLowerSet(invite.skills);
  const studentSkillPool = toLowerSet([
    ...student.skills,
    ...(student.tools ?? []),
    ...studentInterestedPosts.flatMap((p) => p.skills ?? []),
  ]);
  const overlap = countOverlap(inviteSkills, studentSkillPool);
  if (overlap > 0) {
    score += Math.min(30, overlap * 15);
  } else {
    // Also check if roleNeeded/title keywords mention a student's skill
    const inviteText = `${invite.title || ''} ${invite.roleNeeded || ''}`.toLowerCase();
    for (const s of studentSkillPool) {
      if (s.length >= 2 && inviteText.includes(s)) {
        score += 20;
        break;
      }
    }
  }

  // 3. Opportunity intent bonus (+15 if student has an active INTERESTED post)
  if (studentInterestedPosts.length > 0) {
    score += 15;
  }

  // 4. Availability match (+10)
  if (student.availability === 'Available') {
    score += 10;
  } else if (student.availability === 'Limited' && invite.availability === 'Flexible') {
    score += 6;
  }

  // 5. Year preference (+5)
  if (invite.preferredYear === 'Any' || invite.preferredYear === student.year) {
    score += 5;
  }

  // Optional department bonus only (never filters out cross-department matches)
  if (
    invite.preferredDepartment &&
    invite.preferredDepartment !== 'Any' &&
    invite.preferredDepartment === student.department
  ) {
    score += 5;
  }

  return score;
}

/**
 * Deterministic matching score when a student creates an INTERESTED post, matching against active INVITE posts.
 * Never restricts by department so cross-department Invite creators are notified.
 */
export function scoreInterestedToInviteMatch(
  interestedPost: InterestedPostMatchInput,
  invite: InviteMatchInput,
): number {
  let score = 0;

  const postTypeLower = String(interestedPost.type || '').trim().toLowerCase();
  const inviteTypeLower = String(invite.type || '').trim().toLowerCase();
  const mappedFromProfile = toLowerSet(
    (interestedPost.interestedIn ?? []).flatMap((i) => {
      const lower = i.toLowerCase();
      if (lower.startsWith('hackathon')) return ['hackathon', 'competition'];
      if (lower.startsWith('research')) return ['research'];
      if (lower.startsWith('project')) return ['project', 'collaboration'];
      if (lower.startsWith('startup')) return ['startup'];
      if (lower.startsWith('competition')) return ['competition', 'hackathon'];
      if (lower.startsWith('open source')) return ['project', 'collaboration'];
      return [lower];
    }),
  );

  // 1. Category / interest match (+40)
  if (postTypeLower && postTypeLower === inviteTypeLower) {
    score += 40;
  } else if (mappedFromProfile.has(inviteTypeLower)) {
    score += 30;
  }

  // 2. Skill overlap (+30)
  const postSkills = toLowerSet(interestedPost.skills);
  const inviteSkills = toLowerSet(invite.skills);
  const overlap = countOverlap(postSkills, inviteSkills);
  if (overlap > 0) {
    score += Math.min(30, overlap * 15);
  } else {
    const inviteText = `${invite.title || ''} ${invite.roleNeeded || ''}`.toLowerCase();
    for (const s of postSkills) {
      if (s.length >= 2 && inviteText.includes(s)) {
        score += 20;
        break;
      }
    }
  }

  // 3. Availability match (+10)
  if (
    interestedPost.availability === 'Flexible' ||
    invite.availability === 'Flexible' ||
    interestedPost.availability === invite.availability
  ) {
    score += 10;
  }

  // 4. Year preference (+5)
  if (invite.preferredYear === 'Any' || invite.preferredYear === interestedPost.year) {
    score += 5;
  }

  // Optional department affinity (+5), never blocking cross-department
  if (
    invite.preferredDepartment &&
    invite.preferredDepartment !== 'Any' &&
    invite.preferredDepartment === interestedPost.department
  ) {
    score += 5;
  }

  return score;
}
