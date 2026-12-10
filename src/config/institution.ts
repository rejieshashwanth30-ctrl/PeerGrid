import type {
  AvailabilityStatus,
  DepartmentCode,
  InstitutionConfig,
  InterestCategory,
  LookingForKind,
  OpportunityAvailability,
  OpportunityType,
  YearOfStudy,
} from '../types/domain';

export const DEFAULT_INSTITUTION: InstitutionConfig = {
  id: 'inst_skcet',
  code: 'SKCET',
  name: 'SKCET',
  fullName: 'Sri Krishna College of Engineering and Technology',
  emailDomain: 'skcet.ac.in',
  departments: ['AIML', 'CSE', 'ECE', 'EEE', 'Mechanical', 'Civil', 'IT', 'Other'],
  years: ['1st', '2nd', '3rd', '4th'],
  skillsCatalog: [
    'Python',
    'Java',
    'C++',
    'Flutter',
    'React',
    'Web Development',
    'AI/ML',
    'Data Science',
    'UI/UX',
    'IoT',
    'Embedded Systems',
    'Robotics',
    'Arduino',
    'Node.js',
    'CAD / SolidWorks',
    'PCB Design',
    'Cloud / AWS',
    'Cybersecurity',
    'MATLAB',
  ],
  interestCategories: [
    'Hackathons',
    'Research',
    'Projects',
    'Competitions',
    'Startups',
    'Open Source',
    'Collaborations',
    'Other',
  ],
  opportunityTypes: [
    'Hackathon',
    'Research',
    'Project',
    'Startup',
    'Competition',
    'Collaboration',
    'Other',
  ],
};

export const AVAILABILITY_OPTIONS: AvailabilityStatus[] = [
  'Available',
  'Limited',
  'Not Available',
];

export const LOOKING_FOR_OPTIONS: LookingForKind[] = ['Collaborator', 'Team Member', 'Both'];

export const OPPORTUNITY_AVAILABILITY_OPTIONS: OpportunityAvailability[] = [
  'Immediately',
  'This Week',
  'Flexible',
];

export const DEPARTMENT_LABELS: Record<DepartmentCode, string> = {
  AIML: 'AIML',
  CSE: 'CSE',
  ECE: 'ECE',
  EEE: 'EEE',
  Mechanical: 'Mechanical',
  Civil: 'Civil',
  IT: 'IT',
  Other: 'Other',
};

export const YEAR_LABELS: Record<YearOfStudy, string> = {
  '1st': '1st Year',
  '2nd': '2nd Year',
  '3rd': '3rd Year',
  '4th': '4th Year',
};

export const INTEREST_OPTIONS: InterestCategory[] = DEFAULT_INSTITUTION.interestCategories;
export const OPPORTUNITY_TYPE_OPTIONS: OpportunityType[] = DEFAULT_INSTITUTION.opportunityTypes;

export const TEAM_CATEGORY_OPTIONS = [
  'Hackathon',
  'Project',
  'Research',
  'Competition',
  'Startup',
  'Academic',
  'Other',
] as const;

export const SUGGESTED_TEAM_ROLES = [
  'ML / AI',
  'UI/UX',
  'Flutter',
  'Frontend',
  'Backend',
  'Full Stack',
  'IoT / Embedded',
  'Hardware',
  'Research',
  'Design',
  'Presentation',
  'Content',
  'Documentation',
  'Marketing',
  'Business',
  'Video',
] as const;
