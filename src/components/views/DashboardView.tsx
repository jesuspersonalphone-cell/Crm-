import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  FileText,
  ListChecks,
  Network,
  Pencil,
  PhoneCall,
  Plug,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useCRMStore } from '@/store';
import {
  calculateVariance,
  cn,
  formatCurrency,
  formatDateTime,
} from '@/lib/utils';
import { CallAnalyticsPanel } from '@/components/dashboard/CallAnalyticsPanel';

const PIPELINE_STAGES = [
  'Discovery',
  'Qualified',
  'Proposal',
  'Negotiation',
  'Closed Won',
];

function isSameLocalDay(isoString: string, reference: Date): boolean {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === reference.getFullYear() &&
    d.getMonth() === reference.getMonth() &&
    d.getDate() === reference.getDate()
  );
}

export function DashboardView() {
  const {
    accounts,
    contacts,
    opportunities,
    activities,
    calls,
    meetings,
    dialerQueues,
    salesInteractions,
    itinerary,
    tasks,
    workflows,
    dailyDialGoal,
    setDailyDialGoal,
    toggleItineraryItem,
    setActiveModule,
  } = useCRMStore();

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(dailyDialGoal.toString());

  const todayCallsCount = useMemo(() => {
    const now = new Date();
    return calls.filter((c) => isSameLocalDay(c.startedAt, now)).length;
  }, [calls]);

  const goalPercentage = Math.min(
    100,
    Math.round((todayCallsCount / Math.max(1, dailyDialGoal)) * 100)
  );
  const rawPercentage = Math.round(
    (todayCallsCount / Math.max(1, dailyDialGoal)) * 100
  );
  const remainingDials = Math.max(0, dailyDialGoal - todayCallsCount);
  const goalMet = todayCallsCount >= dailyDialGoal;

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(goalDraft);
    if (!Number.isNaN(numeric) && numeric >= 1) {
      setDailyDialGoal(numeric);
      setGoalDraft(Math.max(1, Math.min(500, Math.round(numeric))).toString());
    }
    setEditingGoal(false);
  };

  const totalPipelineValue = opportunities
    .filter((o) => o.stage !== 'Closed Lost')
    .reduce((sum, opp) => sum + opp.value, 0);

  const meetingsBookedCount =
    calls.filter((c) => /meeting|booked/i.test(c.disposition)).length +
    meetings.length;

  const callTarget = 40;
  const meetingTarget = 6;
  const oppTarget = 8;
  const pipelineTarget = 350000;

  const openTasksCount = tasks.filter((t) => !t.completed).length;
  const overdueOrTodayTasks = tasks.filter(
    (t) => !t.completed && t.dueDate <= new Date().toISOString().slice(0, 10)
  ).length;

  const weightedPipeline = opportunities.reduce((sum, opp) => {
    const weights: Record<string, number> = {
      Discovery: 0.2,
      Qualified: 0.4,
      Proposal: 0.65,
      Negotiation: 0.85,
      'Closed Won': 1,
    };
    return sum + opp.value * (weights[opp.stage] ?? 0.25);
  }, 0);

  const kpis = [
    {
      label: 'Calls Completed',
      value: calls.length.toString(),
      target: callTarget.toString(),
      variance: calculateVariance(calls.length, callTarget),
      context: `${dialerQueues.filter((q) => q.status === 'active').length} active queues · ${openTasksCount} open tasks`,
    },
    {
      label: 'Meetings Booked & Held',
      value: meetingsBookedCount.toString(),
      target: meetingTarget.toString(),
      variance: calculateVariance(meetingsBookedCount, meetingTarget),
      context: `${meetings.length} R.I.S.E. transcripts`,
    },
    {
      label: 'Active Opportunities',
      value: opportunities.length.toString(),
      target: oppTarget.toString(),
      variance: calculateVariance(opportunities.length, oppTarget),
      context: `${accounts.length} target accounts · ${overdueOrTodayTasks} due tasks`,
    },
    {
      label: 'Total Pipeline Value',
      value: formatCurrency(totalPipelineValue),
      target: formatCurrency(pipelineTarget),
      variance: calculateVariance(totalPipelineValue, pipelineTarget),
      context: `Weighted forecast ${formatCurrency(Math.round(weightedPipeline))}`,
    },
  ];

  const sortedItinerary = useMemo(() => {
    return [...itinerary].sort((a, b) => a.time.localeCompare(b.time));
  }, [itinerary]);
  const completedItineraryCount = itinerary.filter((i) => i.completed).length;

  const modules = [
    {
      id: 'itinerary',
      name: 'Daily Itinerary',
      description: 'Execute time-blocked dial sprints, walkthroughs, and follow-up windows.',
      metric: `${completedItineraryCount}/${itinerary.length} blocks done`,
      actionLabel: 'Open Schedule',
      icon: CalendarClock,
    },
    {
      id: 'tasks',
      name: 'Tasks & Cadences',
      description: 'Work due follow-ups and advance prospects through multi-touch cadences.',
      metric: `${openTasksCount} open tasks`,
      actionLabel: 'Open Queue',
      icon: ListChecks,
    },
    {
      id: 'dialer',
      name: 'Power Dialer',
      description: 'Work outbound call queues, verify consent, and log dispositions.',
      metric: `${contacts.filter((c) => !c.doNotCall).length} dialable contacts`,
      actionLabel: 'Open Dialer',
      icon: PhoneCall,
    },
    {
      id: 'accounts',
      name: 'Accounts & Contacts',
      description: 'Manage target companies, CSV lists, owners, and DNC rules.',
      metric: `${accounts.length} accounts · ${contacts.length} contacts`,
      actionLabel: 'View Directory',
      icon: Building2,
    },
    {
      id: 'interactions',
      name: 'Sales Interactions',
      description: 'Inspect structured SDR field intelligence and log validated touches.',
      metric: `${salesInteractions.length} structured logs`,
      actionLabel: 'Inspect Ledger',
      icon: ClipboardList,
    },
    {
      id: 'pipeline',
      name: 'Pipeline & Forecast',
      description: 'Advance deal stages, weighted forecast, and commit exposure.',
      metric: `${formatCurrency(totalPipelineValue)} open`,
      actionLabel: 'Manage Pipeline',
      icon: Briefcase,
    },
    {
      id: 'mindmap',
      name: 'Mind Map & Flows',
      description: 'Visualize account relationships and track contact/deal workflow stages.',
      metric: `${workflows.length} active workflows`,
      actionLabel: 'Open Graph',
      icon: Network,
    },
    {
      id: 'meetings',
      name: 'R.I.S.E. Meetings',
      description: 'Convert call transcripts into structured Rapport, Identify, Solidify, Evaluate notes.',
      metric: `${meetings.length} summarized sessions`,
      actionLabel: 'Analyze Meetings',
      icon: TrendingUp,
    },
    {
      id: 'briefs',
      name: 'Briefs & Follow-Up',
      description: 'Generate pre-call stakeholder briefs and consultative follow-up emails.',
      metric: 'Account-ready templates',
      actionLabel: 'Compose Brief',
      icon: FileText,
    },
    {
      id: 'integrations',
      name: 'External AI & Remote API',
      description: 'Connect external AI assistants, claim remote Bearer tokens, and manage webhooks.',
      metric: 'API Bridge Ready',
      actionLabel: 'Configure API',
      icon: Plug,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header Intro */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Outbound Operations Command
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor SDR dial velocity, daily execution blocks, and commercial pipeline health.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>Active Organization: Aplus Global Outbound</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">Q4 Sprint</span>
        </div>
      </div>

      {/* Daily Dialing Goal Progress Bar */}
      <section
        aria-label="Daily Dialing Goal"
        className="rounded-lg border border-border bg-card p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-primary shrink-0" />
              <h2 className="text-base font-semibold text-foreground">
                Daily Dialing Goal
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              {goalMet
                ? `Daily target reached (${todayCallsCount} calls logged today).`
                : `${remainingDials} ${remainingDials === 1 ? 'call' : 'calls'} remaining to hit today's outbound target.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {editingGoal ? (
              <form onSubmit={handleSaveGoal} className="flex items-center gap-2">
                <label htmlFor="daily-dial-goal-input" className="text-xs text-muted-foreground">
                  Daily Target:
                </label>
                <input
                  id="daily-dial-goal-input"
                  type="number"
                  min={1}
                  max={500}
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  className="h-8 w-20 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground tabular-nums"
                />
                <button
                  type="submit"
                  className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGoalDraft(dailyDialGoal.toString());
                    setEditingGoal(false);
                  }}
                  className="inline-flex h-8 items-center rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <div className="hidden items-center gap-1 rounded-md bg-muted p-1 md:flex">
                  {[20, 30, 50, 75].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setDailyDialGoal(preset);
                        setGoalDraft(preset.toString());
                      }}
                      className={cn(
                        'rounded px-2 py-1 font-mono text-xs tabular-nums transition-colors',
                        dailyDialGoal === preset
                          ? 'bg-card font-medium text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setGoalDraft(dailyDialGoal.toString());
                    setEditingGoal(true);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Set Target</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModule('dialer')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  <span>Dial Next</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
              {todayCallsCount} / {dailyDialGoal} calls today
            </span>
            <span
              className={cn(
                'font-mono font-semibold tabular-nums',
                goalMet
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-primary'
              )}
            >
              {rawPercentage}% complete
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Daily Dialing Goal Progress"
            aria-valuenow={todayCallsCount}
            aria-valuemin={0}
            aria-valuemax={dailyDialGoal}
            className="h-3 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className={cn(
                'h-full rounded-full transition-all duration-300',
                goalMet ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-primary'
              )}
              style={{ width: `${goalPercentage}%` }}
            />
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const isPositive = kpi.variance >= 0;
          return (
            <div
              key={kpi.label}
              className="rounded-lg border border-border bg-card p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {kpi.label}
                </span>
                <span
                  className={cn(
                    'font-mono text-xs font-medium tabular-nums',
                    isPositive
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  )}
                >
                  {isPositive ? '+' : ''}
                  {kpi.variance.toFixed(0)}% vs target
                </span>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {kpi.value}
                </span>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  Target {kpi.target}
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{kpi.context}</p>
            </div>
          );
        })}
      </section>

      {/* Real-Time Call Conversion & Talk Time Analytics */}
      <CallAnalyticsPanel />

      {/* Main Split: Pipeline Stage Breakdown & Today's Itinerary */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Today's Itinerary Preview */}
        <div className="rounded-lg border border-border bg-card p-6 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Today's Itinerary
              </h2>
              <p className="text-xs text-muted-foreground">
                {completedItineraryCount} of {itinerary.length} scheduled blocks completed
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('itinerary')}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap shrink-0"
            >
              <span>Full Schedule</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 divide-y divide-border">
            {sortedItinerary.slice(0, 5).map((item) => {
              const acc = accounts.find((a) => a.id === item.accountId);
              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleItineraryItem(item.id)}
                      aria-label={`Toggle ${item.title}`}
                      className="mt-0.5 shrink-0 text-muted-foreground hover:text-primary"
                    >
                      {item.completed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={cn(
                          'truncate text-sm font-medium text-foreground',
                          item.completed && 'line-through text-muted-foreground'
                        )}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {acc?.companyName ?? 'Internal Operations'} · {item.durationMinutes} min
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                    {item.time}
                  </span>
                </div>
              );
            })}
            {sortedItinerary.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No itinerary blocks scheduled for today.
              </p>
            )}
          </div>
        </div>

        {/* Stage Breakdown */}
        <div className="rounded-lg border border-border bg-card p-6 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Pipeline Distribution by Stage
              </h2>
              <p className="text-xs text-muted-foreground">
                Live deal counts and dollar exposure across active stages
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('pipeline')}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap shrink-0"
            >
              <span>Open Board</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 divide-y divide-border">
            {PIPELINE_STAGES.map((stage) => {
              const stageOpps = opportunities.filter((o) => o.stage === stage);
              const stageVal = stageOpps.reduce((s, o) => s + o.value, 0);
              const pct =
                totalPipelineValue > 0
                  ? Math.round((stageVal / totalPipelineValue) * 100)
                  : 0;
              return (
                <div key={stage} className="py-3">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-3">
                      <span className="font-medium text-foreground">{stage}</span>
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {stageOpps.length} {stageOpps.length === 1 ? 'deal' : 'deals'}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 font-mono text-sm tabular-nums">
                      <span className="text-xs text-muted-foreground">{pct}%</span>
                      <span className="font-semibold text-foreground">
                        {formatCurrency(stageVal)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${Math.max(pct, stageOpps.length > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Activity & Suite Modules */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-border bg-card p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Recent Outbound Activity
              </h2>
              <p className="text-xs text-muted-foreground">
                Latest calls, meetings, and proposal handoffs
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('interactions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap shrink-0"
            >
              <span>All Logs</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 divide-y divide-border">
            {activities.slice(0, 5).map((act) => {
              const account = accounts.find((a) => a.id === act.accountId);
              return (
                <div key={act.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{act.type}</span>
                    <span className="font-mono tabular-nums">
                      {formatDateTime(act.date)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-foreground">
                    {account?.companyName ?? 'General Workspace'}
                    <span className="text-muted-foreground"> · {act.owner}</span>
                  </p>
                  {(act.outcome || act.notes) && (
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                      {act.outcome || act.notes}
                    </p>
                  )}
                </div>
              );
            })}
            {activities.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No recent activities logged yet.
              </p>
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-foreground">
              Suite Workflows
            </h2>
            <span className="text-xs text-muted-foreground">
              Select a module to execute outbound operations
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {modules.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.id}
                  className="flex flex-col justify-between rounded-lg border border-border bg-card p-5 transition-colors hover:border-primary/40"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-sm font-semibold text-foreground">
                        {mod.name}
                      </h3>
                      <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      {mod.description}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-border pt-3">
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      {mod.metric}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveModule(mod.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>{mod.actionLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
