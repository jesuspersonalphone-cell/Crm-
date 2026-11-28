// Core Entity Types
export interface Account {
  id: string;
  organizationId: string;
  companyName: string;
  industry?: string;
  companySize?: string;
  headcount?: number | null;
  location?: string | null;
  overview?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Contact {
  id: string;
  accountId: string;
  name: string;
  title?: string;
  role?: string;
  isOwner?: boolean | null;
  relationship?: string;
  phone?: string;
  email?: string;
  doNotCall: boolean;
  consentStatus?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Opportunity {
  id: string;
  accountId: string;
  owner?: string;
  name: string;
  stage: string;
  value: number;
  closeDate?: string;
  forecastCategory?: string;
  lastActivityDate?: string;
  movement?: string;
  riskReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  id: string;
  accountId?: string;
  opportunityId?: string;
  type: string;
  date: string;
  owner: string;
  notes?: string;
  outcome?: string;
  createdAt: string;
}

export interface Meeting {
  id: string;
  accountId?: string;
  opportunityId?: string;
  date: string;
  rep: string;
  transcript?: string;
  summary?: MeetingSummary;
  createdAt: string;
}

export interface MeetingSummary {
  bullets: string[];
  rise: {
    rapport: string | null;
    identify: string | null;
    solidify: string | null;
    evaluate: string | null;
  };
  nextSteps: NextStep[];
  objections: string[];
  decisions: string[];
  commitments: {
    customer: Commitment[];
    rep: Commitment[];
  };
}

export interface NextStep {
  action: string;
  owner: string;
  dueDate: string | null;
}

export interface Commitment {
  description: string;
  owner: string;
  dueDate: string | null;
  status: string;
}

export interface Call {
  id: string;
  accountId?: string;
  contactId?: string;
  opportunityId?: string;
  rep: string;
  direction: 'inbound' | 'outbound';
  startedAt: string;
  endedAt?: string;
  durationSeconds?: number;
  disposition: string;
  outcome?: string;
  recordingConsent: boolean;
  transcript?: string;
  notes?: string;
  followUpRequired: boolean;
  createdAt: string;
}

export interface DialerQueue {
  id: string;
  name: string;
  owner: string;
  contactIds: string[];
  status: 'active' | 'paused' | 'completed';
  createdAt: string;
}

export interface Integration {
  id: string;
  organizationId: string;
  provider: string;
  status: IntegrationStatus;
  connectedAccount?: string;
  scopes: string[];
  lastSyncAt?: string;
  syncHealth: SyncHealth;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  action: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

// Refactored Outbound Sales Interaction Types
export interface SalesInteractionBase {
  interactionCount: number;
  interactionNotes: string;
  campaign?: string | null;
  dateTime: string; // ISO 8601 date-time string
  companyName: string;
  contactName: string;
  isOwner?: boolean | null;
  painPoint?: string | null;
  contactRole?: string | null;
  industry?: string | null;
  typeOfService?: string | null;
  serviceCalls?: number | null;
  headcount?: number | null;
  location?: string | null;
  internalCommunicationChannel?: string | null;
  activelyHiring?: boolean | null;
  hiringProcess?: string | null;
  pointOfInterest?: string | null;
  serviceProvider?: string | null;
  system?: string | null;
  verifiedBy?: string | null;
  lastContact?: string | null; // ISO 8601 date-time string
  stepsTaken?: string[] | null;
  outcome: string;
}

export type ContactRequirement =
  | { phone: string; email?: string | null }
  | { email: string; phone?: string | null };

export type SalesInteractionRecord = SalesInteractionBase & ContactRequirement;

// User & Auth Types
export interface User {
  id: string;
  email: string;
  name: string;
  role: 'rep' | 'manager' | 'admin' | 'client_operator';
  organizationId: string;
  organizationName: string;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isDemoMode: boolean;
  isLoading: boolean;
}

// Dashboard & UI Types
export interface KPI {
  label: string;
  value: number;
  target?: number;
  variance?: number;
  trend: 'up' | 'down' | 'flat';
}

export interface ModuleCard {
  id: string;
  name: string;
  description: string;
  actionLabel: string;
  route: string;
  count?: number;
  status?: string;
}

// AI/LLM Request Types
export interface SummarizeRequest {
  transcript: string;
  accountName?: string;
  meetingDate?: string;
  rep?: string;
}

export interface FollowUpRequest {
  context: string;
  recipientName?: string;
  recipientCompany?: string;
  senderName?: string;
  tone: 'consultative' | 'executive' | 'warm';
}

export interface BriefRequest {
  accountName: string;
  notes?: string;
  crmData?: string;
}

export interface RecapRequest {
  metrics: {
    callsCompleted: number;
    meetingsBooked: number;
    meetingsCompleted: number;
    opportunitiesCreated: number;
    pipelineCreated: number;
  };
  targets: {
    callTarget: number;
    meetingTarget: number;
    pipelineTarget: number;
  };
}

// Shared Enums & Union Types
export type ExportFormat = 'markdown' | 'json' | 'csv' | 'pdf';
export type CopyDestination = 'clipboard' | 'slack' | 'email';
export type DataIntegrity = 'confirmed' | 'inferred' | 'unavailable';
export type CallStatus =
  | 'ready'
  | 'called'
  | 'voicemail'
  | 'no_answer'
  | 'busy'
  | 'do_not_call'
  | 'completed';
export type IntegrationStatus =
  | 'connected'
  | 'syncing'
  | 'degraded'
  | 'error'
  | 'disconnected';
export type SyncHealth = 'healthy' | 'warning' | 'error';

export type ItineraryCategory =
  | 'dial_block'
  | 'meeting'
  | 'follow_up'
  | 'research'
  | 'admin';

export interface ItineraryItem {
  id: string;
  time: string; // HH:mm 24h format e.g. "08:30"
  durationMinutes: number;
  title: string;
  category: ItineraryCategory;
  accountId?: string;
  contactId?: string;
  notes?: string;
  completed: boolean;
  priority: 'high' | 'medium' | 'low';
}

export type CallTimerStatus = 'idle' | 'running' | 'paused';

export interface ActiveCallTimer {
  status: CallTimerStatus;
  startedAtMs: number | null;
  accumulatedMs: number;
  contactId?: string;
  contactName?: string;
  accountName?: string;
  phoneNumber?: string;
}

export interface CRMSettings {
  personalMode: boolean;
  superUserEnabled: boolean;
  superUserUnlocked: boolean;
  superUserPin: string;
  ownerName: string;
  ownerEmail: string;
  organizationName: string;
  autoStartTimerOnDial: boolean;
  playDtmfTones: boolean;
  defaultCountryCode: string;
  apkPackageId: string;
}

export interface AccountRiseNote {
  id: string;
  accountId: string;
  contactId?: string;
  contactName?: string;
  title: string;
  markdown: string;
  author: string;
  callDurationSeconds?: number;
  createdAt: string;
  updatedAt: string;
}

export type WorkflowEntityType = 'contact' | 'user' | 'deal' | 'opportunity';
export type WorkflowStageStatus =
  | 'pending'
  | 'in_progress'
  | 'blocked'
  | 'completed';

export interface WorkflowStep {
  id: string;
  title: string;
  assignee: string;
  status: WorkflowStageStatus;
  dueDate?: string;
}

export interface WorkflowTrackerItem {
  id: string;
  title: string;
  entityType: WorkflowEntityType;
  accountId?: string;
  contactId?: string;
  opportunityId?: string;
  ownerName: string;
  priority: 'high' | 'medium' | 'low';
  currentStage: string;
  steps: WorkflowStep[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type LeadStageKey =
  | 'Cold Outreach'
  | 'Discovery'
  | 'Qualified'
  | 'Proposal'
  | 'Negotiation';

export type PlaybookIndustry =
  | 'Commercial HVAC'
  | 'Fleet & Logistics'
  | 'Commercial Construction'
  | 'Wholesale Distribution'
  | 'Facility Maintenance'
  | 'Field Service SaaS'
  | 'General B2B';

export interface TalkTrackScript {
  id: string;
  industry: PlaybookIndustry;
  stage: LeadStageKey;
  title: string;
  opener: string;
  valueHook: string;
  discoveryQuestions: string[];
  nextStepAsk: string;
  isCustom?: boolean;
}

export interface ObjectionScript {
  id: string;
  industry: PlaybookIndustry | 'All Industries';
  stage: LeadStageKey | 'All Stages';
  objection: string;
  acknowledge: string;
  response: string;
  pivotQuestion: string;
  isCustom?: boolean;
}

export interface FollowUpTask {
  id: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  priority: 'high' | 'medium' | 'low';
  category: 'call' | 'email' | 'proposal' | 'follow_up' | 'admin';
  accountId?: string;
  contactId?: string;
  opportunityId?: string;
  assignedTo: string;
  notes?: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface CadenceStepTemplate {
  id: string;
  dayOffset: number;
  channel: 'Call' | 'Email' | 'LinkedIn' | 'SMS';
  instruction: string;
}

export interface CadenceEnrollment {
  id: string;
  contactId: string;
  accountId: string;
  currentStepIndex: number;
  status: 'active' | 'paused' | 'completed' | 'replied';
  enrolledAt: string;
  lastTouchedAt?: string;
}

export interface CadenceSequence {
  id: string;
  name: string;
  targetPersona: string;
  steps: CadenceStepTemplate[];
  enrollments: CadenceEnrollment[];
  createdAt: string;
}
