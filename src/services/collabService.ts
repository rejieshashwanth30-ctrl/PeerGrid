import { DEFAULT_INSTITUTION } from '../config/institution';
import type {
  InstitutionConfig,
  NotificationSubscription,
  Opportunity,
  OpportunityFilterQuery,
  PushPermissionState,
  Student,
  StudentFilterQuery,
  User,
} from '../types/domain';

function sanitizeStudentContact(student: Student): Student {
  return {
    ...student,
    email: student.contactPreferences.showEmail ? student.email : '',
    phone: student.contactPreferences.showPhone ? student.phone : undefined,
  };
}

/**
 * Pure domain query/scoring helpers shared by frontend views and unit tests.
 * All data fetching and mutations go through `apiClient` -> Express -> Neon PostgreSQL.
 */
export const collabService = {
  getInstitutionConfig(): InstitutionConfig {
    return DEFAULT_INSTITUTION;
  },

  filterStudents(students: Student[], query: StudentFilterQuery): Student[] {
    const searchLower = query.search?.trim().toLowerCase() ?? '';

    return students
      .map(sanitizeStudentContact)
      .filter((student) => {
        if (query.department && query.department !== 'All' && student.department !== query.department) {
          return false;
        }
        if (query.year && query.year !== 'All' && student.year !== query.year) {
          return false;
        }
        if (query.availability && query.availability !== 'All' && student.availability !== query.availability) {
          return false;
        }
        if (
          query.interestedIn &&
          query.interestedIn !== 'All' &&
          !student.interestedIn.includes(query.interestedIn)
        ) {
          return false;
        }
        if (query.skills && query.skills.length > 0) {
          const hasAllSkills = query.skills.every((reqSkill) =>
            student.skills.some((s) => s.toLowerCase() === reqSkill.toLowerCase()),
          );
          if (!hasAllSkills) return false;
        }
        if (searchLower) {
          const matchesName = student.name.toLowerCase().includes(searchLower);
          const matchesDept = student.department.toLowerCase().includes(searchLower);
          const matchesSkill = student.skills.some((s) => s.toLowerCase().includes(searchLower));
          const matchesInterest = student.interestedIn.some((i) => i.toLowerCase().includes(searchLower));
          if (!matchesName && !matchesDept && !matchesSkill && !matchesInterest) {
            return false;
          }
        }
        return true;
      });
  },

  getStudentById(students: Student[], id: string): Student | undefined {
    const found = students.find((s) => s.id === id);
    return found ? sanitizeStudentContact(found) : undefined;
  },

  filterOpportunities(
    opportunities: Opportunity[],
    query: OpportunityFilterQuery,
    currentUser?: User | null,
  ): Opportunity[] {
    const searchLower = query.search?.trim().toLowerCase() ?? '';

    const filtered = opportunities.filter((opp) => {
      if (!query.includeClosedOrExpired && opp.status !== 'active') {
        return false;
      }
      if (query.type && query.type !== 'All' && opp.type !== query.type) {
        return false;
      }
      if (
        query.department &&
        query.department !== 'All' &&
        opp.preferredDepartment !== query.department &&
        opp.createdBy.department !== query.department
      ) {
        return false;
      }
      if (
        query.year &&
        query.year !== 'All' &&
        opp.preferredYear !== query.year &&
        opp.createdBy.year !== query.year
      ) {
        return false;
      }
      if (query.availability && query.availability !== 'All' && opp.availability !== query.availability) {
        return false;
      }
      if (query.skills && query.skills.length > 0) {
        const hasSkill = query.skills.some((reqSkill) =>
          opp.skills.some((s) => s.toLowerCase() === reqSkill.toLowerCase()),
        );
        if (!hasSkill) return false;
      }
      if (searchLower) {
        const matchesTitle = opp.title.toLowerCase().includes(searchLower);
        const matchesRole = opp.roleNeeded.toLowerCase().includes(searchLower);
        const matchesDesc = opp.description.toLowerCase().includes(searchLower);
        const matchesAuthor = opp.createdBy.name.toLowerCase().includes(searchLower);
        const matchesDept =
          opp.createdBy.department.toLowerCase().includes(searchLower) ||
          opp.preferredDepartment.toLowerCase().includes(searchLower);
        const matchesSkill = opp.skills.some((s) => s.toLowerCase().includes(searchLower));
        if (
          !matchesTitle &&
          !matchesRole &&
          !matchesDesc &&
          !matchesAuthor &&
          !matchesDept &&
          !matchesSkill
        ) {
          return false;
        }
      }
      return true;
    });

    const sortMode = query.sort ?? 'newest';
    return [...filtered].sort((a, b) => {
      if (sortMode === 'expiring_soon') {
        return new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime();
      }
      if (sortMode === 'relevant' && currentUser) {
        return scoreOpportunityRelevance(b, currentUser) - scoreOpportunityRelevance(a, currentUser);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  },

  getOpportunityById(opportunities: Opportunity[], id: string): Opportunity | undefined {
    return opportunities.find((o) => o.id === id);
  },

  buildNotificationSubscription(
    userId: string,
    permissionState: PushPermissionState,
  ): NotificationSubscription {
    return {
      id: `sub_${Date.now()}`,
      userId,
      endpoint: 'https://push.peergrid.example/vapid-placeholder',
      permissionState,
      subscribedAt: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
    };
  },
};

export function scoreOpportunityRelevance(opp: Opportunity, user: User): number {
  let score = 0;
  const userSkillsLower = new Set(user.skills.map((s) => s.toLowerCase()));
  for (const skill of opp.skills) {
    if (userSkillsLower.has(skill.toLowerCase())) {
      score += 3;
    }
  }
  if (opp.preferredDepartment === user.department || opp.preferredDepartment === 'Any') {
    score += 2;
  }
  if (opp.preferredYear === user.year || opp.preferredYear === 'Any') {
    score += 1;
  }
  const typeToInterest: Record<string, string> = {
    Hackathon: 'Hackathons',
    Research: 'Research',
    Project: 'Projects',
    Startup: 'Startups',
    Collaboration: 'Collaborations',
  };
  const mapped = typeToInterest[opp.type];
  if (mapped && user.interestedIn.includes(mapped as User['interestedIn'][number])) {
    score += 2;
  }
  return score;
}
