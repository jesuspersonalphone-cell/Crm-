import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Briefcase,
  Building2,
  CalendarClock,
  ClipboardList,
  FileText,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Network,
  Pause,
  PhoneCall,
  Play,
  Plug,
  RotateCcw,
  Search,
  Settings,
  Sun,
  Timer,
  WifiOff,
  X,
} from 'lucide-react';
import { getTimerElapsedSeconds, useCRMStore } from '@/store';
import { useOnlineStatus } from '@/lib/usePWA';
import { cn } from '@/lib/utils';
import { CommandPalette } from '@/components/layout/CommandPalette';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'itinerary', label: 'Daily Itinerary', icon: CalendarClock },
  { id: 'tasks', label: 'Tasks & Cadences', icon: ListChecks },
  { id: 'dialer', label: 'Power Dialer', icon: PhoneCall },
  { id: 'accounts', label: 'Accounts & Contacts', icon: Building2 },
  { id: 'interactions', label: 'Sales Interactions', icon: ClipboardList },
  { id: 'pipeline', label: 'Pipeline', icon: Briefcase },
  { id: 'mindmap', label: 'Mind Map & Flows', icon: Network },
  { id: 'meetings', label: 'R.I.S.E. Meetings', icon: Activity },
  { id: 'briefs', label: 'Briefs & Follow-Up', icon: FileText },
  { id: 'recap', label: 'Leadership Recap', icon: BarChart3 },
  { id: 'integrations', label: 'Integrations', icon: Plug },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const MOBILE_BOTTOM_TABS: NavItem[] = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', icon: ListChecks },
  { id: 'dialer', label: 'Dialer', icon: PhoneCall },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const MODULE_TITLES: Record<string, string> = {
  dashboard: 'Executive Overview',
  itinerary: 'Daily Itinerary',
  tasks: 'Tasks & Outbound Cadences',
  dialer: 'Power Dialer & Call Timer',
  accounts: 'Accounts & Contacts',
  interactions: 'Outbound Sales Interactions',
  pipeline: 'Pipeline & Forecast',
  mindmap: 'Mind Map, Mermaid Graph & Workflows',
  meetings: 'R.I.S.E. Meeting Intelligence',
  briefs: 'Account Briefs & Follow-Up',
  recap: 'Leadership Recap & Exports',
  integrations: 'Integrations Hub',
  settings: 'Settings & Super User Access',
};

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const {
    auth,
    settings,
    activeModule,
    activeCallTimer,
    setActiveModule,
    pauseCallTimer,
    resumeCallTimer,
    darkMode,
    setDarkMode,
    resetDemoData,
    signOut,
  } = useCRMStore();

  const isOnline = useOnlineStatus();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [headerSeconds, setHeaderSeconds] = useState(() =>
    getTimerElapsedSeconds(activeCallTimer)
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    setHeaderSeconds(getTimerElapsedSeconds(activeCallTimer));
    if (activeCallTimer.status !== 'running') return;
    const id = window.setInterval(() => {
      setHeaderSeconds(getTimerElapsedSeconds(activeCallTimer));
    }, 500);
    return () => window.clearInterval(id);
  }, [activeCallTimer]);

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const rem = (sec % 60).toString().padStart(2, '0');
    return `${mins}:${rem}`;
  };

  const currentTitle = MODULE_TITLES[activeModule] ?? 'Dashboard';

  const handleNavClick = (id: string) => {
    setActiveModule(id);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-card text-card-foreground">
      <div className="overflow-y-auto">
        <div className="flex h-14 items-center gap-3 border-b border-border px-5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-900 text-sm font-bold text-blue-500 dark:bg-blue-600 dark:text-white">
            A+
          </div>
          <span className="truncate font-semibold tracking-tight text-foreground whitespace-nowrap">
            {settings.organizationName || 'Aplus Global Outbound'}
          </span>
        </div>

        <nav aria-label="Primary Navigation" className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary text-xs font-semibold text-secondary-foreground">
            {(auth.user?.name ?? settings.ownerName)
              .split(' ')
              .map((n) => n[0])
              .join('')
              .slice(0, 2) || 'JV'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">
              {auth.user?.name ?? settings.ownerName}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {settings.superUserEnabled ? 'Super User · Personal CRM' : settings.organizationName}
            </p>
          </div>
          <button
            type="button"
            onClick={signOut}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border lg:block">
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-border bg-card">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3.5 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-13 items-center justify-between gap-4 border-b border-border bg-card/95 px-4 backdrop-blur-sm sm:h-14 sm:px-6 no-print">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-muted-foreground sm:inline whitespace-nowrap">
                Workspace
              </span>
              <span className="hidden text-muted-foreground sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-foreground">
                {currentTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open quick search"
              className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-background px-3 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Search CRM</span>
              <span className="hidden rounded border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                ⌘K
              </span>
            </button>

            {/* Global Live Call Timer Control when running or paused */}
            {activeCallTimer.status !== 'idle' && (
              <div className="flex items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs">
                <Timer className="h-3.5 w-3.5 text-primary shrink-0" />
                <button
                  type="button"
                  onClick={() => setActiveModule('dialer')}
                  className="font-mono font-semibold text-foreground tabular-nums hover:underline"
                >
                  {formatTimer(headerSeconds)}
                </button>
                {activeCallTimer.status === 'running' ? (
                  <button
                    type="button"
                    onClick={pauseCallTimer}
                    aria-label="Pause call timer"
                    className="rounded p-0.5 text-foreground hover:bg-background/60"
                  >
                    <Pause className="h-3 w-3" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={resumeCallTimer}
                    aria-label="Resume call timer"
                    className="rounded p-0.5 text-foreground hover:bg-background/60"
                  >
                    <Play className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted whitespace-nowrap shrink-0"
            >
              {darkMode ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            {auth.isDemoMode && (
              <button
                type="button"
                onClick={resetDemoData}
                title="Restore initial demo dataset"
                className="hidden md:inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Demo</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setActiveModule(activeModule === 'dialer' ? 'interactions' : 'dialer')
              }
              className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 whitespace-nowrap shrink-0"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {activeModule === 'dialer' ? 'Log Interaction' : 'Start Dialing'}
              </span>
              <span className="sm:hidden">Dial</span>
            </button>
          </div>
        </header>

        {!isOnline && (
          <div className="flex items-center justify-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
            <WifiOff className="h-3.5 w-3.5" />
            <span>Offline Mode — Changes saved locally in your CRM vault.</span>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 pb-20 sm:p-6 lg:pb-6">
          {children}
        </main>

        {/* Mobile Bottom Thumb Bar for APK / Touch Ergonomics */}
        <nav
          aria-label="Mobile Quick Navigation"
          className="fixed bottom-0 left-0 right-0 z-30 grid h-14 grid-cols-4 border-t border-border bg-card/95 backdrop-blur-md lg:hidden no-print"
        >
          {MOBILE_BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeModule === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavClick(tab.id)}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors',
                  isActive
                    ? 'text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <CommandPalette
        isOpen={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
    </div>
  );
}
