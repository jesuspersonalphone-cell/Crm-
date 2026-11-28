import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  Account,
  AccountRiseNote,
  ActiveCallTimer,
  Activity,
  AuthState,
  CadenceEnrollment,
  CadenceSequence,
  Call,
  Contact,
  CRMSettings,
  DialerQueue,
  FollowUpTask,
  Integration,
  ItineraryItem,
  Meeting,
  ObjectionScript,
  Opportunity,
  SalesInteractionRecord,
  TalkTrackScript,
  WorkflowStageStatus,
  WorkflowTrackerItem,
} from '@/types';
import {
  DEMO_USER,
  generateMockAccounts,
  generateMockActivities,
  generateMockCadences,
  generateMockCalls,
  generateMockContacts,
  generateMockDialerQueues,
  generateMockIntegrations,
  generateMockItinerary,
  generateMockMeetings,
  generateMockOpportunities,
  generateMockRiseNotes,
  generateMockSalesInteractions,
  generateMockTasks,
  generateMockWorkflows,
} from '@/lib/mock-data';

const DEFAULT_SETTINGS: CRMSettings = {
  personalMode: true,
  superUserEnabled: true,
  superUserUnlocked: true,
  superUserPin: '2468',
  ownerName: DEMO_USER.name,
  ownerEmail: DEMO_USER.email,
  organizationName: DEMO_USER.organizationName,
  autoStartTimerOnDial: true,
  playDtmfTones: true,
  defaultCountryCode: '+1',
  apkPackageId: 'org.aplusglobaloutreach.crm',
};

const DEFAULT_CALL_TIMER: ActiveCallTimer = {
  status: 'idle',
  startedAtMs: null,
  accumulatedMs: 0,
};

export function getTimerElapsedSeconds(timer: ActiveCallTimer): number {
  const runningDelta =
    timer.status === 'running' && timer.startedAtMs !== null
      ? Math.max(0, Date.now() - timer.startedAtMs)
      : 0;
  return Math.floor((timer.accumulatedMs + runningDelta) / 1000);
}

interface CRMStore {
  // Auth state
  auth: AuthState;

  // Data entities
  accounts: Account[];
  contacts: Contact[];
  opportunities: Opportunity[];
  activities: Activity[];
  meetings: Meeting[];
  calls: Call[];
  dialerQueues: DialerQueue[];
  integrations: Integration[];
  salesInteractions: SalesInteractionRecord[];
  itinerary: ItineraryItem[];
  accountRiseNotes: AccountRiseNote[];
  workflows: WorkflowTrackerItem[];
  customTalkTracks: TalkTrackScript[];
  customObjections: ObjectionScript[];
  tasks: FollowUpTask[];
  cadences: CadenceSequence[];

  // Call Timer & Settings state
  activeCallTimer: ActiveCallTimer;
  settings: CRMSettings;

  // Goals & UI state
  dailyDialGoal: number;
  activeModule: string;
  focusedAccountId: string | null;
  darkMode: boolean;
  isLoading: boolean;
  error: string | null;

  // Auth actions
  setAuth: (auth: Partial<AuthState>) => void;
  signInDemo: () => void;
  signOut: () => void;
  loadDemoData: () => void;
  resetDemoData: () => void;
  clearSession: () => void;

  // Entity actions
  addAccount: (account: Account) => void;
  updateAccount: (id: string, updates: Partial<Account>) => void;
  deleteAccount: (id: string) => void;

  addContact: (contact: Contact) => void;
  updateContact: (id: string, updates: Partial<Contact>) => void;
  deleteContact: (id: string) => void;

  addOpportunity: (opportunity: Opportunity) => void;
  updateOpportunity: (id: string, updates: Partial<Opportunity>) => void;
  deleteOpportunity: (id: string) => void;

  addActivity: (activity: Activity) => void;

  addMeeting: (meeting: Meeting) => void;
  updateMeeting: (id: string, updates: Partial<Meeting>) => void;

  addCall: (call: Call) => void;
  updateCall: (id: string, updates: Partial<Call>) => void;

  addDialerQueue: (queue: DialerQueue) => void;
  updateDialerQueue: (id: string, updates: Partial<DialerQueue>) => void;

  updateIntegration: (id: string, updates: Partial<Integration>) => void;

  addSalesInteraction: (record: SalesInteractionRecord) => void;
  deleteSalesInteraction: (index: number) => void;

  addItineraryItem: (item: ItineraryItem) => void;
  updateItineraryItem: (id: string, updates: Partial<ItineraryItem>) => void;
  toggleItineraryItem: (id: string) => void;
  deleteItineraryItem: (id: string) => void;
  resetItineraryToDefault: () => void;

  // Account R.I.S.E. notes actions
  addAccountRiseNote: (note: AccountRiseNote) => void;
  updateAccountRiseNote: (id: string, updates: Partial<AccountRiseNote>) => void;
  deleteAccountRiseNote: (id: string) => void;

  // Workflow tracker actions
  addWorkflow: (workflow: WorkflowTrackerItem) => void;
  updateWorkflow: (id: string, updates: Partial<WorkflowTrackerItem>) => void;
  cycleWorkflowStepStatus: (workflowId: string, stepId: string) => void;
  setWorkflowStepStatus: (
    workflowId: string,
    stepId: string,
    status: WorkflowStageStatus
  ) => void;
  deleteWorkflow: (id: string) => void;

  // Custom sales playbook actions
  addCustomTalkTrack: (script: TalkTrackScript) => void;
  deleteCustomTalkTrack: (id: string) => void;
  addCustomObjection: (script: ObjectionScript) => void;
  deleteCustomObjection: (id: string) => void;

  // Tasks & Outbound Cadence actions
  addTask: (task: FollowUpTask) => void;
  toggleTask: (id: string) => void;
  snoozeTask: (id: string, days: number) => void;
  deleteTask: (id: string) => void;

  addCadence: (cadence: CadenceSequence) => void;
  enrollContactInCadence: (
    cadenceId: string,
    enrollment: CadenceEnrollment
  ) => void;
  advanceCadenceEnrollment: (cadenceId: string, enrollmentId: string) => void;
  updateCadenceEnrollmentStatus: (
    cadenceId: string,
    enrollmentId: string,
    status: CadenceEnrollment['status']
  ) => void;
  removeCadenceEnrollment: (cadenceId: string, enrollmentId: string) => void;

  // Call timer actions
  startCallTimer: (meta?: {
    contactId?: string;
    contactName?: string;
    accountName?: string;
    phoneNumber?: string;
  }) => void;
  pauseCallTimer: () => void;
  resumeCallTimer: () => void;
  stopCallTimer: () => void;
  resetCallTimer: () => void;

  // Settings & Super User actions
  updateSettings: (updates: Partial<CRMSettings>) => void;
  purgeAllData: () => void;
  importBackupData: (payload: Partial<CRMStore>) => void;

  // Goals & UI actions
  setDailyDialGoal: (goal: number) => void;
  setActiveModule: (module: string) => void;
  setFocusedAccountId: (accountId: string | null) => void;
  setDarkMode: (dark: boolean) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useCRMStore = create<CRMStore>()(
  persist(
    (set, get) => ({
      // Initial state
      auth: {
        user: null,
        isAuthenticated: false,
        isDemoMode: false,
        isLoading: false,
      },

      accounts: [],
      contacts: [],
      opportunities: [],
      activities: [],
      meetings: [],
      calls: [],
      dialerQueues: [],
      integrations: [],
      salesInteractions: [],
      itinerary: [],
      accountRiseNotes: [],
      workflows: [],
      customTalkTracks: [],
      customObjections: [],
      tasks: [],
      cadences: [],

      activeCallTimer: DEFAULT_CALL_TIMER,
      settings: DEFAULT_SETTINGS,

      dailyDialGoal: 25,
      activeModule: 'dashboard',
      focusedAccountId: null,
      darkMode: false,
      isLoading: false,
      error: null,

      // Auth actions
      setAuth: (authUpdates) =>
        set((state) => ({
          auth: { ...state.auth, ...authUpdates },
        })),

      signInDemo: () => {
        const currentSettings = get().settings;
        set({
          auth: {
            user: {
              ...DEMO_USER,
              name: currentSettings.ownerName || DEMO_USER.name,
              email: currentSettings.ownerEmail || DEMO_USER.email,
              organizationName:
                currentSettings.organizationName || DEMO_USER.organizationName,
              role: currentSettings.superUserEnabled ? 'admin' : 'manager',
            },
            isAuthenticated: true,
            isDemoMode: true,
            isLoading: false,
          },
        });
        get().loadDemoData();
      },

      signOut: () => {
        set({
          auth: {
            user: null,
            isAuthenticated: false,
            isDemoMode: false,
            isLoading: false,
          },
          accounts: [],
          contacts: [],
          opportunities: [],
          activities: [],
          meetings: [],
          calls: [],
          dialerQueues: [],
          integrations: [],
          salesInteractions: [],
          itinerary: [],
          accountRiseNotes: [],
          workflows: [],
          tasks: [],
          cadences: [],
          activeCallTimer: DEFAULT_CALL_TIMER,
        });
      },

      loadDemoData: () => {
        set({
          accounts: generateMockAccounts(),
          contacts: generateMockContacts(),
          opportunities: generateMockOpportunities(),
          activities: generateMockActivities(),
          meetings: generateMockMeetings(),
          calls: generateMockCalls(),
          dialerQueues: generateMockDialerQueues(),
          integrations: generateMockIntegrations(),
          salesInteractions: generateMockSalesInteractions(),
          itinerary: generateMockItinerary(),
          accountRiseNotes: generateMockRiseNotes(),
          workflows: generateMockWorkflows(),
          tasks: generateMockTasks(),
          cadences: generateMockCadences(),
        });
      },

      resetDemoData: () => {
        if (get().auth.isDemoMode) {
          get().loadDemoData();
        }
      },

      clearSession: () => {
        get().signOut();
      },

      // Account actions
      addAccount: (account) =>
        set((state) => ({
          accounts: [...state.accounts, account],
        })),

      updateAccount: (id, updates) =>
        set((state) => ({
          accounts: state.accounts.map((acc) =>
            acc.id === id
              ? { ...acc, ...updates, updatedAt: new Date().toISOString() }
              : acc
          ),
        })),

      deleteAccount: (id) =>
        set((state) => ({
          accounts: state.accounts.filter((acc) => acc.id !== id),
          contacts: state.contacts.filter((con) => con.accountId !== id),
          opportunities: state.opportunities.filter((opp) => opp.accountId !== id),
        })),

      // Contact actions
      addContact: (contact) =>
        set((state) => ({
          contacts: [...state.contacts, contact],
        })),

      updateContact: (id, updates) =>
        set((state) => ({
          contacts: state.contacts.map((con) =>
            con.id === id
              ? { ...con, ...updates, updatedAt: new Date().toISOString() }
              : con
          ),
        })),

      deleteContact: (id) =>
        set((state) => ({
          contacts: state.contacts.filter((con) => con.id !== id),
        })),

      // Opportunity actions
      addOpportunity: (opportunity) =>
        set((state) => ({
          opportunities: [...state.opportunities, opportunity],
        })),

      updateOpportunity: (id, updates) =>
        set((state) => ({
          opportunities: state.opportunities.map((opp) =>
            opp.id === id
              ? { ...opp, ...updates, updatedAt: new Date().toISOString() }
              : opp
          ),
        })),

      deleteOpportunity: (id) =>
        set((state) => ({
          opportunities: state.opportunities.filter((opp) => opp.id !== id),
        })),

      // Activity actions
      addActivity: (activity) =>
        set((state) => ({
          activities: [activity, ...state.activities],
        })),

      // Meeting actions
      addMeeting: (meeting) =>
        set((state) => ({
          meetings: [meeting, ...state.meetings],
        })),

      updateMeeting: (id, updates) =>
        set((state) => ({
          meetings: state.meetings.map((mtg) =>
            mtg.id === id ? { ...mtg, ...updates } : mtg
          ),
        })),

      // Call actions
      addCall: (call) =>
        set((state) => ({
          calls: [call, ...state.calls],
        })),

      updateCall: (id, updates) =>
        set((state) => ({
          calls: state.calls.map((c) => (c.id === id ? { ...c, ...updates } : c)),
        })),

      // Dialer queue actions
      addDialerQueue: (queue) =>
        set((state) => ({
          dialerQueues: [...state.dialerQueues, queue],
        })),

      updateDialerQueue: (id, updates) =>
        set((state) => ({
          dialerQueues: state.dialerQueues.map((q) =>
            q.id === id ? { ...q, ...updates } : q
          ),
        })),

      // Integration actions
      updateIntegration: (id, updates) =>
        set((state) => ({
          integrations: state.integrations.map((int) =>
            int.id === id
              ? { ...int, ...updates, updatedAt: new Date().toISOString() }
              : int
          ),
        })),

      // Sales interaction actions
      addSalesInteraction: (record) =>
        set((state) => ({
          salesInteractions: [record, ...state.salesInteractions],
        })),

      deleteSalesInteraction: (index) =>
        set((state) => ({
          salesInteractions: state.salesInteractions.filter((_, i) => i !== index),
        })),

      // Itinerary actions
      addItineraryItem: (item) =>
        set((state) => ({
          itinerary: [...state.itinerary, item].sort((a, b) =>
            a.time.localeCompare(b.time)
          ),
        })),

      updateItineraryItem: (id, updates) =>
        set((state) => ({
          itinerary: state.itinerary
            .map((item) => (item.id === id ? { ...item, ...updates } : item))
            .sort((a, b) => a.time.localeCompare(b.time)),
        })),

      toggleItineraryItem: (id) =>
        set((state) => ({
          itinerary: state.itinerary.map((item) =>
            item.id === id ? { ...item, completed: !item.completed } : item
          ),
        })),

      deleteItineraryItem: (id) =>
        set((state) => ({
          itinerary: state.itinerary.filter((item) => item.id !== id),
        })),

      resetItineraryToDefault: () =>
        set({
          itinerary: generateMockItinerary(),
        }),

      // Account R.I.S.E. notes actions
      addAccountRiseNote: (note) =>
        set((state) => ({
          accountRiseNotes: [note, ...state.accountRiseNotes],
        })),

      updateAccountRiseNote: (id, updates) =>
        set((state) => ({
          accountRiseNotes: state.accountRiseNotes.map((n) =>
            n.id === id
              ? { ...n, ...updates, updatedAt: new Date().toISOString() }
              : n
          ),
        })),

      deleteAccountRiseNote: (id) =>
        set((state) => ({
          accountRiseNotes: state.accountRiseNotes.filter((n) => n.id !== id),
        })),

      // Workflow tracker actions
      addWorkflow: (workflow) =>
        set((state) => ({
          workflows: [workflow, ...state.workflows],
        })),

      updateWorkflow: (id, updates) =>
        set((state) => ({
          workflows: state.workflows.map((wf) =>
            wf.id === id
              ? { ...wf, ...updates, updatedAt: new Date().toISOString() }
              : wf
          ),
        })),

      cycleWorkflowStepStatus: (workflowId, stepId) =>
        set((state) => {
          const order: WorkflowStageStatus[] = [
            'pending',
            'in_progress',
            'completed',
            'blocked',
          ];
          return {
            workflows: state.workflows.map((wf) => {
              if (wf.id !== workflowId) return wf;
              return {
                ...wf,
                updatedAt: new Date().toISOString(),
                steps: wf.steps.map((s) => {
                  if (s.id !== stepId) return s;
                  const nextStatus =
                    order[(order.indexOf(s.status) + 1) % order.length];
                  return { ...s, status: nextStatus };
                }),
              };
            }),
          };
        }),

      setWorkflowStepStatus: (workflowId, stepId, status) =>
        set((state) => ({
          workflows: state.workflows.map((wf) => {
            if (wf.id !== workflowId) return wf;
            return {
              ...wf,
              updatedAt: new Date().toISOString(),
              steps: wf.steps.map((s) =>
                s.id === stepId ? { ...s, status } : s
              ),
            };
          }),
        })),

      deleteWorkflow: (id) =>
        set((state) => ({
          workflows: state.workflows.filter((wf) => wf.id !== id),
        })),

      // Custom sales playbook actions
      addCustomTalkTrack: (script) =>
        set((state) => ({
          customTalkTracks: [script, ...state.customTalkTracks],
        })),

      deleteCustomTalkTrack: (id) =>
        set((state) => ({
          customTalkTracks: state.customTalkTracks.filter((s) => s.id !== id),
        })),

      addCustomObjection: (script) =>
        set((state) => ({
          customObjections: [script, ...state.customObjections],
        })),

      deleteCustomObjection: (id) =>
        set((state) => ({
          customObjections: state.customObjections.filter((s) => s.id !== id),
        })),

      // Tasks & Outbound Cadence actions
      addTask: (task) =>
        set((state) => ({
          tasks: [task, ...state.tasks],
        })),

      toggleTask: (id) =>
        set((state) => ({
          tasks: state.tasks.map((t) =>
            t.id === id
              ? {
                  ...t,
                  completed: !t.completed,
                  completedAt: !t.completed ? new Date().toISOString() : undefined,
                }
              : t
          ),
        })),

      snoozeTask: (id, days) =>
        set((state) => ({
          tasks: state.tasks.map((t) => {
            if (t.id !== id) return t;
            const base = t.dueDate ? new Date(`${t.dueDate}T12:00:00`) : new Date();
            base.setDate(base.getDate() + days);
            return { ...t, dueDate: base.toISOString().slice(0, 10) };
          }),
        })),

      deleteTask: (id) =>
        set((state) => ({
          tasks: state.tasks.filter((t) => t.id !== id),
        })),

      addCadence: (cadence) =>
        set((state) => ({
          cadences: [cadence, ...state.cadences],
        })),

      enrollContactInCadence: (cadenceId, enrollment) =>
        set((state) => ({
          cadences: state.cadences.map((cad) => {
            if (cad.id !== cadenceId) return cad;
            const exists = cad.enrollments.some(
              (e) => e.contactId === enrollment.contactId
            );
            if (exists) return cad;
            return {
              ...cad,
              enrollments: [enrollment, ...cad.enrollments],
            };
          }),
        })),

      advanceCadenceEnrollment: (cadenceId, enrollmentId) =>
        set((state) => ({
          cadences: state.cadences.map((cad) => {
            if (cad.id !== cadenceId) return cad;
            return {
              ...cad,
              enrollments: cad.enrollments.map((enr) => {
                if (enr.id !== enrollmentId) return enr;
                const nextIdx = enr.currentStepIndex + 1;
                const completed = nextIdx >= cad.steps.length;
                return {
                  ...enr,
                  currentStepIndex: completed
                    ? cad.steps.length
                    : nextIdx,
                  status: completed ? 'completed' : enr.status,
                  lastTouchedAt: new Date().toISOString(),
                };
              }),
            };
          }),
        })),

      updateCadenceEnrollmentStatus: (cadenceId, enrollmentId, status) =>
        set((state) => ({
          cadences: state.cadences.map((cad) => {
            if (cad.id !== cadenceId) return cad;
            return {
              ...cad,
              enrollments: cad.enrollments.map((enr) =>
                enr.id === enrollmentId ? { ...enr, status } : enr
              ),
            };
          }),
        })),

      removeCadenceEnrollment: (cadenceId, enrollmentId) =>
        set((state) => ({
          cadences: state.cadences.map((cad) =>
            cad.id === cadenceId
              ? {
                  ...cad,
                  enrollments: cad.enrollments.filter(
                    (e) => e.id !== enrollmentId
                  ),
                }
              : cad
          ),
        })),

      // Call timer actions (wall-clock delta safe across mobile/APK backgrounding)
      startCallTimer: (meta) =>
        set({
          activeCallTimer: {
            status: 'running',
            startedAtMs: Date.now(),
            accumulatedMs: 0,
            contactId: meta?.contactId,
            contactName: meta?.contactName,
            accountName: meta?.accountName,
            phoneNumber: meta?.phoneNumber,
          },
        }),

      pauseCallTimer: () =>
        set((state) => {
          if (
            state.activeCallTimer.status !== 'running' ||
            state.activeCallTimer.startedAtMs === null
          ) {
            return state;
          }
          const delta = Math.max(0, Date.now() - state.activeCallTimer.startedAtMs);
          return {
            activeCallTimer: {
              ...state.activeCallTimer,
              status: 'paused',
              startedAtMs: null,
              accumulatedMs: state.activeCallTimer.accumulatedMs + delta,
            },
          };
        }),

      resumeCallTimer: () =>
        set((state) => {
          if (state.activeCallTimer.status !== 'paused') {
            return state;
          }
          return {
            activeCallTimer: {
              ...state.activeCallTimer,
              status: 'running',
              startedAtMs: Date.now(),
            },
          };
        }),

      stopCallTimer: () =>
        set((state) => {
          const delta =
            state.activeCallTimer.status === 'running' &&
            state.activeCallTimer.startedAtMs !== null
              ? Math.max(0, Date.now() - state.activeCallTimer.startedAtMs)
              : 0;
          return {
            activeCallTimer: {
              ...state.activeCallTimer,
              status: 'paused',
              startedAtMs: null,
              accumulatedMs: state.activeCallTimer.accumulatedMs + delta,
            },
          };
        }),

      resetCallTimer: () =>
        set({
          activeCallTimer: DEFAULT_CALL_TIMER,
        }),

      // Settings & Super User actions
      updateSettings: (updates) =>
        set((state) => {
          const nextSettings = { ...state.settings, ...updates };
          const nextUser = state.auth.user
            ? {
                ...state.auth.user,
                name: nextSettings.ownerName,
                email: nextSettings.ownerEmail,
                organizationName: nextSettings.organizationName,
                role: (nextSettings.superUserEnabled
                  ? 'admin'
                  : 'manager') as 'admin' | 'manager',
              }
            : null;
          return {
            settings: nextSettings,
            auth: { ...state.auth, user: nextUser },
          };
        }),

      purgeAllData: () =>
        set({
          accounts: [],
          contacts: [],
          opportunities: [],
          activities: [],
          meetings: [],
          calls: [],
          dialerQueues: [],
          salesInteractions: [],
          itinerary: [],
          accountRiseNotes: [],
          workflows: [],
          tasks: [],
          cadences: [],
          activeCallTimer: DEFAULT_CALL_TIMER,
        }),

      importBackupData: (payload) =>
        set((state) => ({
          accounts: Array.isArray(payload.accounts)
            ? payload.accounts
            : state.accounts,
          contacts: Array.isArray(payload.contacts)
            ? payload.contacts
            : state.contacts,
          opportunities: Array.isArray(payload.opportunities)
            ? payload.opportunities
            : state.opportunities,
          activities: Array.isArray(payload.activities)
            ? payload.activities
            : state.activities,
          meetings: Array.isArray(payload.meetings)
            ? payload.meetings
            : state.meetings,
          calls: Array.isArray(payload.calls) ? payload.calls : state.calls,
          dialerQueues: Array.isArray(payload.dialerQueues)
            ? payload.dialerQueues
            : state.dialerQueues,
          integrations: Array.isArray(payload.integrations)
            ? payload.integrations
            : state.integrations,
          salesInteractions: Array.isArray(payload.salesInteractions)
            ? payload.salesInteractions
            : state.salesInteractions,
          itinerary: Array.isArray(payload.itinerary)
            ? payload.itinerary
            : state.itinerary,
          accountRiseNotes: Array.isArray(payload.accountRiseNotes)
            ? payload.accountRiseNotes
            : state.accountRiseNotes,
          workflows: Array.isArray(payload.workflows)
            ? payload.workflows
            : state.workflows,
          customTalkTracks: Array.isArray(payload.customTalkTracks)
            ? payload.customTalkTracks
            : state.customTalkTracks,
          customObjections: Array.isArray(payload.customObjections)
            ? payload.customObjections
            : state.customObjections,
          tasks: Array.isArray(payload.tasks) ? payload.tasks : state.tasks,
          cadences: Array.isArray(payload.cadences)
            ? payload.cadences
            : state.cadences,
          dailyDialGoal:
            typeof payload.dailyDialGoal === 'number' && payload.dailyDialGoal > 0
              ? payload.dailyDialGoal
              : state.dailyDialGoal,
          settings: payload.settings
            ? { ...state.settings, ...payload.settings }
            : state.settings,
        })),

      // Goals & UI actions
      setDailyDialGoal: (goal) =>
        set({ dailyDialGoal: Math.max(1, Math.min(500, Math.round(goal))) }),
      setActiveModule: (module) => set({ activeModule: module }),
      setFocusedAccountId: (accountId) => set({ focusedAccountId: accountId }),
      setDarkMode: (dark) => set({ darkMode: dark }),
      setLoading: (loading) => set({ isLoading: loading }),
      setError: (error) => set({ error }),
    }),
    {
      name: 'aplus-crm-demo-storage',
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<CRMStore>;
        const merged = { ...currentState, ...persisted };
        if (
          merged.auth?.isAuthenticated &&
          (!merged.itinerary || merged.itinerary.length === 0)
        ) {
          merged.itinerary = generateMockItinerary();
        }
        if (
          merged.auth?.isAuthenticated &&
          !Array.isArray(persisted.accountRiseNotes)
        ) {
          merged.accountRiseNotes = generateMockRiseNotes();
        }
        if (
          merged.auth?.isAuthenticated &&
          !Array.isArray(persisted.workflows)
        ) {
          merged.workflows = generateMockWorkflows();
        }
        if (merged.auth?.isAuthenticated && !Array.isArray(persisted.tasks)) {
          merged.tasks = generateMockTasks();
        }
        if (
          merged.auth?.isAuthenticated &&
          !Array.isArray(persisted.cadences)
        ) {
          merged.cadences = generateMockCadences();
        }
        if (!Array.isArray(persisted.customTalkTracks)) {
          merged.customTalkTracks = [];
        }
        if (!Array.isArray(persisted.customObjections)) {
          merged.customObjections = [];
        }
        if (!merged.dailyDialGoal || merged.dailyDialGoal < 1) {
          merged.dailyDialGoal = 25;
        }
        merged.settings = {
          ...DEFAULT_SETTINGS,
          ...(persisted.settings ?? {}),
        };
        merged.activeCallTimer = {
          ...DEFAULT_CALL_TIMER,
          ...(persisted.activeCallTimer ?? {}),
        };
        return merged;
      },
    }
  )
);
