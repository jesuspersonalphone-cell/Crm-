import { useEffect } from 'react';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useCRMStore } from '@/store';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardView } from '@/components/views/DashboardView';
import { DialerView } from '@/components/views/DialerView';
import { AccountsView } from '@/components/views/AccountsView';
import { InteractionsView } from '@/components/views/InteractionsView';
import { PipelineView } from '@/components/views/PipelineView';
import { MeetingsView } from '@/components/views/MeetingsView';
import { BriefsFollowUpView } from '@/components/views/BriefsFollowUpView';
import { LeadershipRecapView } from '@/components/views/LeadershipRecapView';
import { IntegrationsView } from '@/components/views/IntegrationsView';
import { ItineraryView } from '@/components/views/ItineraryView';
import { SettingsView } from '@/components/views/SettingsView';
import { TasksCadencesView } from '@/components/views/TasksCadencesView';
import { WorkflowMindMapView } from '@/components/views/WorkflowMindMapView';
import {
  pollAndExecutePendingRemoteCommands,
  syncCrmSnapshotToServer,
} from '@/lib/remote-bridge';

function SignInGate() {
  const { signInDemo, darkMode, setDarkMode } = useCRMStore();

  return (
    <div className="flex min-h-screen flex-col justify-between bg-background text-foreground">
      <header className="flex h-16 items-center justify-between border-b border-border px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-sm font-bold text-blue-500 dark:bg-blue-600 dark:text-white">
            A+
          </div>
          <span className="font-semibold tracking-tight whitespace-nowrap">
            Aplus Global Outbound
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDarkMode(!darkMode)}
          className="h-9 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
        >
          {darkMode ? 'Light Theme' : 'Dark Theme'}
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 items-center px-6 py-12">
        <div className="grid w-full grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-5 lg:col-span-7">
            <p className="text-xs font-medium text-primary">
              B2B SDR Appointment Setting & Outbound CRM
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl [text-wrap:balance]">
              Structured outbound execution from first dial to closed contract.
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Manage verified commercial call queues, enforce Do Not Call safeguards, capture R.I.S.E. discovery intelligence, and export executive pipeline recaps in one unified workspace.
            </p>
            <div className="space-y-2 pt-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Persistent browser state via Zustand storage (`aplus-crm-demo-storage`)</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span>Zod runtime schema validation for sales interactions, dispositions & recaps</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-6 lg:col-span-5">
            <h2 className="text-lg font-semibold text-foreground">
              Workspace Access
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Sign in as Demo Operations Manager to test live dialing, pipeline updates, and R.I.S.E. summaries.
            </p>

            <div className="mt-5 space-y-3 rounded-md border border-border bg-muted/30 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Operator</span>
                <span className="font-medium text-foreground">Jesus Valenzuela</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Organization</span>
                <span className="font-medium text-foreground">Aplus Global Outbound</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Role</span>
                <span className="font-medium text-foreground">Outbound Manager</span>
              </div>
            </div>

            <button
              type="button"
              onClick={signInDemo}
              className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <span>Launch Demo Workspace</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </main>

      <footer className="border-t border-border px-6 py-4 text-xs text-muted-foreground">
        Aplus Global Outbound · CRM Automation Suite
      </footer>
    </div>
  );
}

export default function App() {
  const { auth, activeModule, darkMode, signInDemo } = useCRMStore();

  // Bootstrap demo workspace automatically on fresh first visit
  useEffect(() => {
    const hasExistingStorage =
      typeof window !== 'undefined' &&
      window.localStorage.getItem('aplus-crm-demo-storage') !== null;

    if (!hasExistingStorage && !auth.isAuthenticated) {
      signInDemo();
    }
  }, [auth.isAuthenticated, signInDemo]);

  // Keep <html> .dark class synchronized with store
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  // Sync CRM snapshot and execute remote management commands in background
  useEffect(() => {
    if (!auth.isAuthenticated) return;
    let cancelled = false;

    const runSync = async () => {
      if (cancelled || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
      try {
        await syncCrmSnapshotToServer();
        await pollAndExecutePendingRemoteCommands();
      } catch {
        // Ignore transient offline or unconfigured server bridge errors
      }
    };

    void runSync();
    const interval = window.setInterval(() => {
      void runSync();
    }, 30000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [auth.isAuthenticated]);

  if (!auth.isAuthenticated) {
    return <SignInGate />;
  }

  const renderActiveModule = () => {
    switch (activeModule) {
      case 'itinerary':
        return <ItineraryView />;
      case 'tasks':
        return <TasksCadencesView />;
      case 'dialer':
        return <DialerView />;
      case 'accounts':
        return <AccountsView />;
      case 'interactions':
        return <InteractionsView />;
      case 'pipeline':
        return <PipelineView />;
      case 'mindmap':
        return <WorkflowMindMapView />;
      case 'meetings':
        return <MeetingsView />;
      case 'briefs':
        return <BriefsFollowUpView />;
      case 'recap':
        return <LeadershipRecapView />;
      case 'integrations':
        return <IntegrationsView />;
      case 'settings':
        return <SettingsView />;
      case 'dashboard':
      default:
        return <DashboardView />;
    }
  };

  return <AppShell>{renderActiveModule()}</AppShell>;
}
