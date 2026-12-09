import type {
  AvailabilityStatus,
  DepartmentCode,
  InstitutionConfig,
  InterestCategory,
  LookingForKind,
  NotificationItemData,
  NotificationType,
  Opportunity,
  OpportunityAvailability,
  OpportunityStatus,
  OpportunityType,
  Student,
  User,
  YearOfStudy,
} from '../src/types/domain.ts';

export interface InstitutionRow {
  id: string;
  code: string;
  name: string;
  full_name: string;
  email_domain: string;
  departments: DepartmentCode[];
  years: YearOfStudy[];
  skills_catalog: string[];
  interest_categories: InterestCategory[];
  opportunity_types: OpportunityType[];
}

export interface UserRow {
  id: string;
  institution_id: string;
  name: string;
  email: string;
  phone: string | null;
  department: DepartmentCode;
  year: YearOfStudy;
  skills: string[];
  interested_in: InterestCategory[];
  availability: AvailabilityStatus;
  bio: string | null;
  show_email: boolean;
  show_phone: boolean;
  notif_new_opportunities: boolean;
  notif_matching_opportunities: boolean;
  notif_contact_requests: boolean;
  notif_opportunity_updates: boolean;
  onboarding_completed: boolean;
  created_at: Date | string;
}

export interface OpportunityJoinedRow {
  id: string;
  institution_id: string;
  title: string;
  type: OpportunityType;
  looking_for: LookingForKind;
  role_needed: string;
  preferred_department: DepartmentCode | 'Any';
  preferred_year: YearOfStudy | 'Any';
  skills: string[];
  description: string;
  availability: OpportunityAvailability;
  positions_available: number;
  created_by_id: string;
  created_at: Date | string;
  expires_at: Date | string;
  status: OpportunityStatus;
  interested_count: number;
  interested_student_ids: string[];
  author_name: string;
  author_department: DepartmentCode;
  author_year: YearOfStudy;
  author_email: string;
  author_phone: string | null;
  author_show_email: boolean;
  author_show_phone: boolean;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  created_at: Date | string;
  read: boolean;
  action_url: string | null;
  related_opportunity_id: string | null;
  related_student_id: string | null;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function mapInstitution(row: InstitutionRow): InstitutionConfig {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    fullName: row.full_name,
    emailDomain: row.email_domain,
    departments: row.departments,
    years: row.years,
    skillsCatalog: row.skills_catalog,
    interestCategories: row.interest_categories,
    opportunityTypes: row.opportunity_types,
  };
}

export function isUserProfileComplete(row: Pick<UserRow, 'name' | 'department' | 'year' | 'onboarding_completed'>): boolean {
  return Boolean(
    row.onboarding_completed &&
      row.name?.trim() &&
      row.department?.trim() &&
      row.year?.trim(),
  );
}

export function mapUser(row: UserRow): User {
  return {
    id: row.id,
    institutionId: row.institution_id,
    name: row.name,
    email: row.email,
    phone: row.phone ?? undefined,
    department: row.department,
    year: row.year,
    skills: row.skills ?? [],
    interestedIn: row.interested_in ?? [],
    availability: row.availability,
    bio: row.bio ?? undefined,
    contactPreferences: {
      showEmail: row.show_email,
      showPhone: row.show_phone,
    },
    notificationPreferences: {
      newOpportunities: row.notif_new_opportunities,
      matchingOpportunities: row.notif_matching_opportunities,
      contactRequests: row.notif_contact_requests,
      opportunityUpdates: row.notif_opportunity_updates,
    },
    createdAt: toIso(row.created_at),
    onboardingCompleted: isUserProfileComplete(row),
  };
}

export interface PublicStudentRow {
  id: string;
  institution_id: string;
  name: string;
  email: string;
  phone: string | null;
  department: DepartmentCode;
  year: YearOfStudy;
  skills: string[];
  interested_in: InterestCategory[];
  availability: AvailabilityStatus;
  bio: string | null;
  show_email: boolean;
  show_phone: boolean;
  created_at: Date | string;
}

export function mapPublicStudent(row: PublicStudentRow): Student {
  return {
    id: row.id,
    institutionId: row.institution_id,
    name: row.name,
    email: row.show_email ? row.email : '',
    phone: row.show_phone ? (row.phone ?? undefined) : undefined,
    department: row.department,
    year: row.year,
    skills: row.skills ?? [],
    interestedIn: row.interested_in ?? [],
    availability: row.availability,
    bio: row.bio ?? undefined,
    contactPreferences: {
      showEmail: row.show_email,
      showPhone: row.show_phone,
    },
    createdAt: toIso(row.created_at),
  };
}

export function mapOpportunity(row: OpportunityJoinedRow): Opportunity {
  return {
    id: row.id,
    institutionId: row.institution_id,
    title: row.title,
    type: row.type,
    lookingFor: row.looking_for,
    roleNeeded: row.role_needed,
    preferredDepartment: row.preferred_department,
    preferredYear: row.preferred_year,
    skills: row.skills ?? [],
    description: row.description,
    availability: row.availability,
    positionsAvailable: row.positions_available,
    createdById: row.created_by_id,
    createdBy: {
      id: row.created_by_id,
      name: row.author_name,
      department: row.author_department,
      year: row.author_year,
      email: row.author_show_email ? row.author_email : undefined,
      phone: row.author_show_phone ? (row.author_phone ?? undefined) : undefined,
      contactPreferences: {
        showEmail: row.author_show_email,
        showPhone: row.author_show_phone,
      },
    },
    createdAt: toIso(row.created_at),
    expiresAt: toIso(row.expires_at),
    status: row.status,
    interestedCount: row.interested_count,
    interestedStudentIds: row.interested_student_ids ?? [],
  };
}

export function mapNotification(row: NotificationRow): NotificationItemData {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    title: row.title,
    message: row.message,
    createdAt: toIso(row.created_at),
    read: row.read,
    actionUrl: row.action_url ?? undefined,
    relatedOpportunityId: row.related_opportunity_id ?? undefined,
    relatedStudentId: row.related_student_id ?? undefined,
  };
}
