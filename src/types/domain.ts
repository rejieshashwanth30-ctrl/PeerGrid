export type DepartmentCode =
  | 'AIML'
  | 'CSE'
  | 'ECE'
  | 'EEE'
  | 'Mechanical'
  | 'Civil'
  | 'IT'
  | 'Other';

export type YearOfStudy = '1st' | '2nd' | '3rd' | '4th';

export type AvailabilityStatus = 'Available' | 'Limited' | 'Not Available';

export type InterestCategory =
  | 'Hackathons'
  | 'Research'
  | 'Projects'
  | 'Competitions'
  | 'Startups'
  | 'Open Source'
  | 'Collaborations'
  | 'Other';

export type OpportunityType =
  | 'Hackathon'
  | 'Research'
  | 'Project'
  | 'Startup'
  | 'Collaboration'
  | 'Competition'
  | 'Other';

export type PostKind = 'INVITE' | 'INTERESTED';

export type LookingForKind = 'Team Member' | 'Collaborator' | 'Both';

export type OpportunityAvailability = 'Immediately' | 'This Week' | 'Flexible';

export type OpportunityExpiryDays = 7 | 14 | 30;

export type OpportunityStatus = 'active' | 'expired' | 'closed';

export type OpportunitySort = 'newest' | 'relevant' | 'expiring_soon';

export type NotificationType =
  | 'new_matching_opportunity'
  | 'interested_match'
  | 'opportunity_interest'
  | 'contact_request'
  | 'opportunity_expiring_soon'
  | 'opportunity_closed'
  | 'system_notification'
  | 'TEAM_CREATED'
  | 'TEAM_JOIN_REQUEST'
  | 'TEAM_REQUEST_ACCEPTED'
  | 'TEAM_REQUEST_REJECTED'
  | 'TEAM_FULL'
  | 'TEAM_CLOSED';

export type TeamStatus = 'DRAFT' | 'OPEN' | 'FULL' | 'CLOSED';

export type TeamCategory =
  | 'Hackathon'
  | 'Project'
  | 'Research'
  | 'Competition'
  | 'Startup'
  | 'Academic'
  | 'Other';

export type TeamJoinRequestStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'CLOSED_TEAM_FULL'
  | 'CLOSED_BY_CREATOR';

export type ConnectionStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';

export type PushPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export interface InstitutionConfig {
  id: string;
  code: string;
  name: string;
  fullName: string;
  emailDomain: string;
  departments: DepartmentCode[];
  years: YearOfStudy[];
  skillsCatalog: string[];
  interestCategories: InterestCategory[];
  opportunityTypes: OpportunityType[];
}

export interface ContactPreferences {
  showEmail: boolean;
  showPhone: boolean;
  whatsappAvailable?: boolean;
}

export interface NotificationPreferences {
  newOpportunities: boolean;
  matchingOpportunities: boolean;
  contactRequests: boolean;
  opportunityUpdates: boolean;
}

export interface HackathonEntry {
  id: string;
  name: string;
  role?: string;
  year?: string;
  achievement?: string;
}

export interface HackathonExperience {
  participated: boolean;
  count: number;
  entries: HackathonEntry[];
}

export interface User {
  id: string;
  institutionId: string;
  name: string;
  email: string;
  phone?: string;
  department: DepartmentCode;
  year: YearOfStudy;
  skills: string[];
  tools?: string[];
  interestedIn: InterestCategory[];
  lookingFor?: LookingForKind;
  availability: AvailabilityStatus;
  bio?: string;
  hackathonExperience?: HackathonExperience;
  contactPreferences: ContactPreferences;
  notificationPreferences: NotificationPreferences;
  createdAt: string;
  onboardingCompleted: boolean;
}

/** Public-facing student view respects contactPreferences when returned from API */
export type Student = Omit<User, 'notificationPreferences' | 'onboardingCompleted'> & {
  hasPhone?: boolean;
};

export interface OpportunityAuthorSummary {
  id: string;
  name: string;
  department: DepartmentCode;
  year: YearOfStudy;
  email?: string;
  phone?: string;
  hasPhone?: boolean;
  hackathonCount?: number;
  contactPreferences: ContactPreferences;
}

export interface Opportunity {
  id: string;
  institutionId: string;
  postKind: PostKind;
  title: string;
  type: OpportunityType;
  lookingFor: LookingForKind;
  roleNeeded: string;
  preferredDepartment: DepartmentCode | 'Any';
  preferredYear: YearOfStudy | 'Any';
  skills: string[];
  description: string;
  pastExperience?: string;
  availability: OpportunityAvailability;
  positionsAvailable: number;
  createdById: string;
  createdBy: OpportunityAuthorSummary;
  createdAt: string;
  expiresAt: string;
  status: OpportunityStatus;
  interestedCount: number;
  interestedStudentIds: string[];
}

export interface NotificationItemData {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  actionUrl?: string;
  relatedOpportunityId?: string;
  relatedStudentId?: string;
  relatedTeamId?: string;
}

export interface NotificationSubscription {
  id: string;
  userId: string;
  endpoint: string;
  permissionState: PushPermissionState;
  subscribedAt: string;
  userAgent?: string;
}

export interface ConnectionRecord {
  id: string;
  senderId: string;
  receiverId: string;
  opportunityId?: string;
  status: ConnectionStatus;
  createdAt: string;
}

export interface ConnectActionResponse {
  studentId: string;
  name: string;
  canEmail: boolean;
  email?: string;
  canCall: boolean;
  telHref?: string;
  canWhatsApp: boolean;
  whatsappHref?: string;
}

export interface StudentFilterQuery {
  search?: string;
  department?: DepartmentCode | 'All';
  year?: YearOfStudy | 'All';
  skills?: string[];
  interestedIn?: InterestCategory | 'All';
  availability?: AvailabilityStatus | 'All';
}

export interface OpportunityFilterQuery {
  search?: string;
  postKind?: PostKind | 'All';
  type?: OpportunityType | 'All';
  department?: DepartmentCode | 'All';
  year?: YearOfStudy | 'All';
  skills?: string[];
  availability?: OpportunityAvailability | 'All';
  sort?: OpportunitySort;
  includeClosedOrExpired?: boolean;
}

export interface CreateOpportunityPayload {
  postKind?: PostKind;
  title: string;
  type: OpportunityType;
  lookingFor: LookingForKind;
  roleNeeded: string;
  preferredDepartment: DepartmentCode | 'Any';
  preferredYear: YearOfStudy | 'Any';
  skills: string[];
  description: string;
  pastExperience?: string;
  availability: OpportunityAvailability;
  expiryDays: OpportunityExpiryDays;
  positionsAvailable?: number;
}

export interface UpdateOpportunityPayload {
  postKind?: PostKind;
  title?: string;
  type?: OpportunityType;
  lookingFor?: LookingForKind;
  roleNeeded?: string;
  preferredDepartment?: DepartmentCode | 'Any';
  preferredYear?: YearOfStudy | 'Any';
  skills?: string[];
  description?: string;
  pastExperience?: string;
  availability?: OpportunityAvailability;
  status?: OpportunityStatus;
  positionsAvailable?: number;
}

export interface ContactRequestPayload {
  recipientStudentId: string;
  opportunityId?: string;
  channel: 'email' | 'phone' | 'whatsapp' | 'in_app';
  message: string;
}

export interface TeamRole {
  id: string;
  teamId: string;
  name: string;
  requiredCount: number;
  filledCount: number;
  openCount: number;
  createdAt: string;
}

export interface TeamCreatorSummary {
  id: string;
  name: string;
  department: DepartmentCode;
  year: YearOfStudy;
}

export interface TeamMember {
  id: string;
  teamId: string;
  userId: string;
  roleId: string;
  roleName: string;
  isCreator: boolean;
  name: string;
  department: DepartmentCode;
  year: YearOfStudy;
  availability: AvailabilityStatus;
  joinedAt: string;
}

export interface TeamJoinRequest {
  id: string;
  teamId: string;
  teamName?: string;
  teamCategory?: TeamCategory;
  teamStatus?: TeamStatus;
  userId: string;
  roleId: string;
  roleName: string;
  message?: string;
  status: TeamJoinRequestStatus;
  rejectionReason?: string;
  createdAt: string;
  respondedAt?: string;
  applicant?: {
    id: string;
    name: string;
    department: DepartmentCode;
    year: YearOfStudy;
    skills: string[];
    availability: AvailabilityStatus;
    hackathonCount: number;
  };
}

export interface Team {
  id: string;
  institutionId: string;
  creatorId: string;
  creator: TeamCreatorSummary;
  name: string;
  building: string;
  description: string;
  category: TeamCategory;
  status: TeamStatus;
  creatorRoleId?: string;
  deadline?: string;
  startDate?: string;
  expectedDuration?: string;
  roles: TeamRole[];
  members?: TeamMember[];
  totalRequired: number;
  totalFilled: number;
  pendingRequestsCount?: number;
  myJoinRequest?: TeamJoinRequest | null;
  amIMember?: boolean;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export interface CreateTeamRoleInput {
  id?: string;
  name: string;
  requiredCount: number;
}

export interface CreateTeamPayload {
  name: string;
  building: string;
  description: string;
  category: TeamCategory;
  roles: CreateTeamRoleInput[];
  creatorRoleName?: string;
  deadline?: string;
  startDate?: string;
  expectedDuration?: string;
  publishNow?: boolean;
}

export interface UpdateTeamPayload {
  name?: string;
  building?: string;
  description?: string;
  category?: TeamCategory;
  roles?: CreateTeamRoleInput[];
  deadline?: string | null;
  startDate?: string | null;
  expectedDuration?: string | null;
}
