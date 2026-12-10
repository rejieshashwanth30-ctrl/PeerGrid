import type {
  AvailabilityStatus,
  DepartmentCode,
  HackathonEntry,
  InstitutionConfig,
  InterestCategory,
  LookingForKind,
  NotificationItemData,
  NotificationType,
  Opportunity,
  OpportunityAvailability,
  OpportunityStatus,
  OpportunityType,
  PostKind,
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
  tools: string[];
  interested_in: InterestCategory[];
  looking_for: LookingForKind;
  availability: AvailabilityStatus;
  bio: string | null;
  show_email: boolean;
  show_phone: boolean;
  whatsapp_available: boolean;
  hackathon_participated: boolean;
  hackathon_count: number;
  hackathon_entries: HackathonEntry[];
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
  post_kind: PostKind;
  title: string;
  type: OpportunityType;
  looking_for: LookingForKind;
  role_needed: string;
  preferred_department: DepartmentCode | 'Any';
  preferred_year: YearOfStudy | 'Any';
  skills: string[];
  description: string;
  past_experience: string | null;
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
  author_has_phone?: boolean;
  author_show_email: boolean;
  author_show_phone: boolean;
  author_whatsapp_available: boolean;
  author_hackathon_count: number;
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
  related_team_id: string | null;
}

export interface PublicStudentRow {
  id: string;
  institution_id: string;
  name: string;
  email: string;
  phone: string | null;
  has_phone?: boolean;
  department: DepartmentCode;
  year: YearOfStudy;
  skills: string[];
  tools: string[];
  interested_in: InterestCategory[];
  looking_for: LookingForKind;
  availability: AvailabilityStatus;
  bio: string | null;
  show_email: boolean;
  show_phone: boolean;
  whatsapp_available: boolean;
  hackathon_participated: boolean;
  hackathon_count: number;
  hackathon_entries: HackathonEntry[];
  created_at: Date | string;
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

export function isUserProfileComplete(
  row: Pick<UserRow, 'name' | 'department' | 'year' | 'onboarding_completed'>,
): boolean {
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
    tools: row.tools ?? [],
    interestedIn: row.interested_in ?? [],
    lookingFor: row.looking_for || 'Both',
    availability: row.availability,
    bio: row.bio ?? undefined,
    hackathonExperience: {
      participated: Boolean(row.hackathon_participated),
      count: Number(row.hackathon_count || 0),
      entries: Array.isArray(row.hackathon_entries) ? row.hackathon_entries : [],
    },
    contactPreferences: {
      showEmail: row.show_email,
      showPhone: row.show_phone,
      whatsappAvailable: Boolean(row.whatsapp_available),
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

export function mapPublicStudent(row: PublicStudentRow): Student {
  const canSharePhone = Boolean(row.show_phone);
  const rawPhone = canSharePhone ? (row.phone ?? undefined) : undefined;
  return {
    id: row.id,
    institutionId: row.institution_id,
    name: row.name,
    email: row.show_email ? row.email : '',
    phone: rawPhone,
    hasPhone: canSharePhone && Boolean(row.has_phone ?? row.phone),
    department: row.department,
    year: row.year,
    skills: row.skills ?? [],
    tools: row.tools ?? [],
    interestedIn: row.interested_in ?? [],
    lookingFor: row.looking_for || 'Both',
    availability: row.availability,
    bio: row.bio ?? undefined,
    hackathonExperience: {
      participated: Boolean(row.hackathon_participated),
      count: Number(row.hackathon_count || 0),
      entries: Array.isArray(row.hackathon_entries) ? row.hackathon_entries : [],
    },
    contactPreferences: {
      showEmail: row.show_email,
      showPhone: row.show_phone,
      whatsappAvailable: canSharePhone && Boolean(row.whatsapp_available),
    },
    createdAt: toIso(row.created_at),
  };
}

export function mapOpportunity(row: OpportunityJoinedRow): Opportunity {
  const canSharePhone = Boolean(row.author_show_phone);
  return {
    id: row.id,
    institutionId: row.institution_id,
    postKind: row.post_kind || 'INVITE',
    title: row.title,
    type: row.type,
    lookingFor: row.looking_for,
    roleNeeded: row.role_needed,
    preferredDepartment: row.preferred_department,
    preferredYear: row.preferred_year,
    skills: row.skills ?? [],
    description: row.description,
    pastExperience: row.past_experience ?? undefined,
    availability: row.availability,
    positionsAvailable: row.positions_available,
    createdById: row.created_by_id,
    createdBy: {
      id: row.created_by_id,
      name: row.author_name,
      department: row.author_department,
      year: row.author_year,
      email: row.author_show_email ? row.author_email : undefined,
      phone: canSharePhone ? (row.author_phone ?? undefined) : undefined,
      hasPhone: canSharePhone && Boolean(row.author_has_phone ?? row.author_phone),
      hackathonCount: Number(row.author_hackathon_count || 0),
      contactPreferences: {
        showEmail: row.author_show_email,
        showPhone: row.author_show_phone,
        whatsappAvailable: canSharePhone && Boolean(row.author_whatsapp_available),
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
    relatedTeamId: row.related_team_id ?? undefined,
  };
}
