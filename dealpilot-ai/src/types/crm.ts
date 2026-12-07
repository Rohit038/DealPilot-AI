export type NavSection =
  | 'dashboard'
  | 'leads'
  | 'accounts'
  | 'pipeline'
  | 'ai-assistant'
  | 'forecast'
  | 'activities'
  | 'reports'
  | 'settings';

export type CurrencyCode = 'INR' | 'USD';

export type LeadStatus = 'New' | 'Contacted' | 'Qualified' | 'Unqualified' | 'Converted';

export type LeadSource =
  | 'Inbound Website'
  | 'LinkedIn Outbound'
  | 'Enterprise Referral'
  | 'Tech Summit'
  | 'Partner Channel'
  | 'Webinar';

export interface Lead {
  id: string;
  contactName: string;
  companyName: string;
  jobTitle: string;
  email: string;
  phone: string;
  industry: string;
  companySize: string;
  country: string;
  leadSource: LeadSource;
  estimatedDealValue: number; // Stored in INR base currency
  leadScore: number; // 0-100
  status: LeadStatus;
  assignedRep: string;
  nextFollowUpDate: string; // YYYY-MM-DD
  createdAt: string; // YYYY-MM-DD
  notes: string;
}

export type AccountStatus = 'Active' | 'Strategic' | 'Onboarding' | 'At Risk';
export type RelationshipHealth = 'Excellent' | 'Good' | 'Needs Attention';

export interface Stakeholder {
  id: string;
  accountId: string;
  name: string;
  designation: string;
  email: string;
  phone: string;
  influenceLevel: 'High' | 'Medium' | 'Low';
  decisionAuthority:
    | 'Economic Buyer'
    | 'Executive Sponsor'
    | 'Technical Evaluator'
    | 'Champion'
    | 'Procurement Lead';
}

export interface Account {
  id: string;
  companyName: string;
  industry: string;
  website: string;
  headquarters: string;
  country: string;
  employeeCount: number;
  annualRevenue: number; // Stored in INR base currency
  technologyUsed: string[];
  accountOwner: string;
  status: AccountStatus;
  relationshipHealth: RelationshipHealth;
  notes: string;
  createdAt: string;
}

export type PipelineStage =
  | 'New Lead'
  | 'Qualified'
  | 'Discovery Meeting'
  | 'Proposal Sent'
  | 'Negotiation'
  | 'Closed Won'
  | 'Closed Lost';

export const PIPELINE_STAGES: PipelineStage[] = [
  'New Lead',
  'Qualified',
  'Discovery Meeting',
  'Proposal Sent',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
];

export interface DealInteraction {
  id: string;
  date: string;
  author: string;
  note: string;
}

export interface Opportunity {
  id: string;
  title: string;
  accountId?: string;
  companyName: string;
  dealValue: number; // Stored in INR base currency
  contactPerson: string;
  expectedCloseDate: string; // YYYY-MM-DD
  winProbability: number; // 0-100
  owner: string;
  stage: PipelineStage;
  createdAt: string;
  closedAt?: string;
  notes: string;
  nextSteps: string;
  interactions: DealInteraction[];
}

export type ActivityType =
  | 'Client Call'
  | 'Email'
  | 'Online Meeting'
  | 'In-person Meeting'
  | 'Proposal Submission'
  | 'Follow-up'
  | 'Task';

export type ActivityPriority = 'High' | 'Medium' | 'Low';
export type ActivityStatus = 'Scheduled' | 'Completed';

export interface Activity {
  id: string;
  title: string;
  associatedType: 'Lead' | 'Account' | 'Opportunity';
  associatedId?: string;
  associatedName: string;
  type: ActivityType;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  timeZone: string;
  assignedTo: string;
  priority: ActivityPriority;
  status: ActivityStatus;
  notes: string;
}

export type AIAssistantToolId =
  | 'lead_scoring'
  | 'email_generator'
  | 'sales_strategy'
  | 'meeting_summary'
  | 'account_research';

export interface AIHistoryItem {
  id: string;
  tool: AIAssistantToolId;
  title: string;
  subjectLabel: string;
  mode: 'live' | 'demo';
  createdAt: string;
  result: Record<string, unknown>;
}

export interface UserProfile {
  name: string;
  role: string;
  email: string;
  phone: string;
  avatarUrl: string;
  timeZone: string;
}

export interface CompanySettings {
  companyName: string;
  headquarters: string;
  website: string;
  fiscalYearStart: string;
}

export interface SalesTargets {
  monthlyTarget: number; // INR base
  quarterlyTarget: number; // INR base
  annualTarget: number; // INR base
}

export interface NotificationSettings {
  overdueAlerts: boolean;
  dealStageChanges: boolean;
  weeklyForecastDigest: boolean;
  aiRecommendations: boolean;
}

export interface AppSettings {
  profile: UserProfile;
  company: CompanySettings;
  targets: SalesTargets;
  currency: CurrencyCode;
  theme: 'light' | 'dark';
  notifications: NotificationSettings;
}

export interface CRMState {
  leads: Lead[];
  accounts: Account[];
  stakeholders: Stakeholder[];
  opportunities: Opportunity[];
  activities: Activity[];
  aiHistory: AIHistoryItem[];
  settings: AppSettings;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
