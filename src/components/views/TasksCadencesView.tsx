import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Circle,
  Layers,
  ListChecks,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useCRMStore } from '@/store';
import { CadenceStepTemplate, FollowUpTask } from '@/types';
import { cn, formatDate, generateId } from '@/lib/utils';

type TaskFilter = 'open' | 'due_now' | 'high' | 'completed' | 'all';

export function TasksCadencesView() {
  const {
    tasks,
    cadences,
    accounts,
    contacts,
    opportunities,
    auth,
    settings,
    addTask,
    toggleTask,
    snoozeTask,
    deleteTask,
    addCadence,
    enrollContactInCadence,
    advanceCadenceEnrollment,
    updateCadenceEnrollmentStatus,
    removeCadenceEnrollment,
    addActivity,
    setActiveModule,
    setFocusedAccountId,
  } = useCRMStore();

  const [tab, setTab] = useState<'tasks' | 'cadences'>('tasks');
  const [taskFilter, setTaskFilter] = useState<TaskFilter>('open');
  const [search, setSearch] = useState('');

  // New task modal
  const [showNewTask, setShowNewTask] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [taskPriority, setTaskPriority] = useState<'high' | 'medium' | 'low'>(
    'high'
  );
  const [taskCategory, setTaskCategory] =
    useState<FollowUpTask['category']>('call');
  const [taskAccountId, setTaskAccountId] = useState(accounts[0]?.id ?? '');
  const [taskContactId, setTaskContactId] = useState(contacts[0]?.id ?? '');
  const [taskNotes, setTaskNotes] = useState('');

  // Cadences state
  const [selectedCadenceId, setSelectedCadenceId] = useState(
    cadences[0]?.id ?? ''
  );
  const [enrollContactId, setEnrollContactId] = useState('');
  const [showNewCadence, setShowNewCadence] = useState(false);
  const [cadName, setCadName] = useState('');
  const [cadPersona, setCadPersona] = useState('');
  const [cadStepsDraft, setCadStepsDraft] = useState(
    'Day 1 | Call | Initial outreach using R.I.S.E. opener\nDay 2 | Email | Send localized case brief\nDay 4 | Call | Follow-up touch'
  );

  const todayStr = new Date().toISOString().slice(0, 10);

  const taskStats = useMemo(() => {
    const open = tasks.filter((t) => !t.completed);
    const dueNow = open.filter((t) => t.dueDate <= todayStr);
    const completed = tasks.filter((t) => t.completed);
    return {
      open: open.length,
      dueNow: dueNow.length,
      completed: completed.length,
    };
  }, [tasks, todayStr]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...tasks]
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .filter((t) => {
        if (taskFilter === 'open' && t.completed) return false;
        if (taskFilter === 'due_now' && (t.completed || t.dueDate > todayStr))
          return false;
        if (taskFilter === 'high' && (t.completed || t.priority !== 'high'))
          return false;
        if (taskFilter === 'completed' && !t.completed) return false;
        if (!q) return true;
        const acc = accounts.find((a) => a.id === t.accountId)?.companyName ?? '';
        const con = contacts.find((c) => c.id === t.contactId)?.name ?? '';
        return (
          t.title.toLowerCase().includes(q) ||
          acc.toLowerCase().includes(q) ||
          con.toLowerCase().includes(q) ||
          (t.notes ?? '').toLowerCase().includes(q)
        );
      });
  }, [tasks, taskFilter, search, todayStr, accounts, contacts]);

  const activeCadence =
    cadences.find((c) => c.id === selectedCadenceId) ?? cadences[0];

  const eligibleContacts = useMemo(() => {
    if (!activeCadence) return [];
    const enrolledIds = new Set(
      activeCadence.enrollments.map((e) => e.contactId)
    );
    return contacts.filter((c) => !enrolledIds.has(c.id));
  }, [activeCadence, contacts]);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    addTask({
      id: generateId(),
      title: taskTitle.trim(),
      dueDate: taskDue || todayStr,
      priority: taskPriority,
      category: taskCategory,
      accountId: taskAccountId || undefined,
      contactId: taskContactId || undefined,
      assignedTo: auth.user?.name ?? settings.ownerName,
      notes: taskNotes.trim() || undefined,
      completed: false,
      createdAt: new Date().toISOString(),
    });
    setTaskTitle('');
    setTaskNotes('');
    setShowNewTask(false);
  };

  const handleCreateCadence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cadName.trim()) return;
    const parsedSteps: CadenceStepTemplate[] = cadStepsDraft
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const parts = line.split('|').map((p) => p.trim());
        const dayMatch = /\d+/.exec(parts[0] ?? '');
        const dayOffset = dayMatch ? Number(dayMatch[0]) : idx * 2 + 1;
        const rawChan = (parts[1] ?? 'Call').toLowerCase();
        const channel: CadenceStepTemplate['channel'] = rawChan.includes('email')
          ? 'Email'
          : rawChan.includes('linked')
            ? 'LinkedIn'
            : rawChan.includes('sms')
              ? 'SMS'
              : 'Call';
        const instruction = parts[2] || parts[0] || 'Follow-up touch';
        return {
          id: generateId(),
          dayOffset,
          channel,
          instruction,
        };
      });

    const id = generateId();
    addCadence({
      id,
      name: cadName.trim(),
      targetPersona: cadPersona.trim() || 'Decision Maker',
      steps:
        parsedSteps.length > 0
          ? parsedSteps
          : [
              {
                id: generateId(),
                dayOffset: 1,
                channel: 'Call',
                instruction: 'Initial outreach dial',
              },
            ],
      enrollments: [],
      createdAt: new Date().toISOString(),
    });
    setSelectedCadenceId(id);
    setCadName('');
    setCadPersona('');
    setShowNewCadence(false);
  };

  const handleEnrollContact = () => {
    if (!activeCadence || !enrollContactId) return;
    const contact = contacts.find((c) => c.id === enrollContactId);
    if (!contact || contact.doNotCall) return;
    enrollContactInCadence(activeCadence.id, {
      id: generateId(),
      contactId: contact.id,
      accountId: contact.accountId,
      currentStepIndex: 0,
      status: 'active',
      enrolledAt: new Date().toISOString(),
    });
    setEnrollContactId('');
  };

  const handleExecuteCadenceStep = (
    cadenceId: string,
    enrollmentId: string,
    contactName: string,
    accountId: string,
    stepLabel: string
  ) => {
    advanceCadenceEnrollment(cadenceId, enrollmentId);
    addActivity({
      id: generateId(),
      accountId,
      type: 'Cadence Touch',
      date: new Date().toISOString(),
      owner: auth.user?.name ?? settings.ownerName,
      notes: `${contactName} — ${stepLabel}`,
      outcome: 'Completed cadence touchpoint',
      createdAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Follow-Up Tasks & Outbound Cadences
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Execute due follow-ups generated from calls and progress prospects through multi-touch sequences.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setTab('tasks')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap',
                tab === 'tasks'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <ListChecks className="h-3.5 w-3.5" />
              <span>Tasks ({taskStats.open})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('cadences')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap',
                tab === 'cadences'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Cadences ({cadences.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              tab === 'tasks' ? setShowNewTask(true) : setShowNewCadence(true)
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{tab === 'tasks' ? 'New Task' : 'New Cadence'}</span>
          </button>
        </div>
      </div>

      {tab === 'tasks' ? (
        <div className="space-y-5">
          {/* Task KPIs */}
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-lg border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">Open Follow-Ups</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-foreground tabular-nums">
                {taskStats.open}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">Due Today / Overdue</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                {taskStats.dueNow}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">Completed</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {taskStats.completed}
              </p>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1">
              {(
                [
                  ['open', 'Open'],
                  ['due_now', 'Due / Overdue'],
                  ['high', 'High Priority'],
                  ['completed', 'Completed'],
                  ['all', 'All'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTaskFilter(key)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors',
                    taskFilter === key
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks, accounts..."
                className="h-9 w-full rounded-md border border-border bg-background pl-8 pr-3 text-xs text-foreground"
              />
            </div>
          </div>

          {/* Task List */}
          <div className="rounded-lg border border-border bg-card divide-y divide-border">
            {filteredTasks.map((task) => {
              const acc = accounts.find((a) => a.id === task.accountId);
              const con = contacts.find((c) => c.id === task.contactId);
              const opp = opportunities.find((o) => o.id === task.opportunityId);
              const isOverdue = !task.completed && task.dueDate < todayStr;
              const isDueToday = !task.completed && task.dueDate === todayStr;

              return (
                <div
                  key={task.id}
                  className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleTask(task.id)}
                      aria-label={`Toggle ${task.title}`}
                      className="mt-0.5 shrink-0 text-muted-foreground hover:text-primary"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span
                          className={cn(
                            'font-semibold capitalize',
                            task.priority === 'high'
                              ? 'text-destructive'
                              : task.priority === 'medium'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-muted-foreground'
                          )}
                        >
                          {task.priority} priority
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">
                          {task.category.replace('_', ' ')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={cn(
                            'font-mono tabular-nums',
                            isOverdue
                              ? 'font-semibold text-destructive'
                              : isDueToday
                                ? 'font-semibold text-primary'
                                : ''
                          )}
                        >
                          {isOverdue
                            ? `Overdue (${formatDate(task.dueDate)})`
                            : isDueToday
                              ? 'Due Today'
                              : `Due ${formatDate(task.dueDate)}`}
                        </span>
                      </div>

                      <p
                        className={cn(
                          'text-sm font-medium text-foreground',
                          task.completed && 'line-through text-muted-foreground'
                        )}
                      >
                        {task.title}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {acc && (
                          <button
                            type="button"
                            onClick={() => {
                              setFocusedAccountId(acc.id);
                              setActiveModule('accounts');
                            }}
                            className="font-medium text-primary hover:underline"
                          >
                            {acc.companyName}
                          </button>
                        )}
                        {con && <span>· {con.name}</span>}
                        {opp && <span>· {opp.stage}</span>}
                      </div>

                      {task.notes && (
                        <p className="text-xs text-muted-foreground">{task.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0 pl-8 sm:pl-0">
                    {con?.phone && !con.doNotCall && (
                      <a
                        href={`tel:${con.phone.replace(/[^\d+]/g, '')}`}
                        title={`Call ${con.name}`}
                        className="inline-flex h-8 items-center gap-1 rounded border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <Phone className="h-3 w-3 text-primary" />
                        <span>Call</span>
                      </a>
                    )}
                    {con?.email && (
                      <a
                        href={`mailto:${con.email}?subject=${encodeURIComponent(task.title)}`}
                        title={`Email ${con.name}`}
                        className="inline-flex h-8 items-center gap-1 rounded border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <Mail className="h-3 w-3" />
                        <span>Email</span>
                      </a>
                    )}
                    {!task.completed && (
                      <>
                        <button
                          type="button"
                          onClick={() => snoozeTask(task.id, 1)}
                          title="Snooze 1 day"
                          className="inline-flex h-8 items-center gap-1 rounded border border-border bg-background px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <CalendarPlus className="h-3 w-3" />
                          <span>+1d</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => snoozeTask(task.id, 3)}
                          title="Snooze 3 days"
                          className="inline-flex h-8 items-center rounded border border-border bg-background px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          +3d
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      aria-label={`Delete ${task.title}`}
                      className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredTasks.length === 0 && (
              <div className="p-10 text-center text-sm text-muted-foreground">
                No tasks match this filter. Create a follow-up task or log a call with a Next Step in Power Dialer.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Cadence Selector List */}
          <div className="rounded-lg border border-border bg-card p-5 lg:col-span-4 space-y-3">
            <h2 className="border-b border-border pb-3 text-sm font-semibold text-foreground">
              Sequences ({cadences.length})
            </h2>
            <div className="divide-y divide-border">
              {cadences.map((cad) => {
                const isSelected = cad.id === activeCadence?.id;
                const activeCount = cad.enrollments.filter(
                  (e) => e.status === 'active'
                ).length;
                const repliedCount = cad.enrollments.filter(
                  (e) => e.status === 'replied'
                ).length;
                return (
                  <button
                    key={cad.id}
                    type="button"
                    onClick={() => setSelectedCadenceId(cad.id)}
                    className={cn(
                      'w-full rounded-md px-2.5 py-3 text-left transition-colors',
                      isSelected ? 'bg-muted/70' : 'hover:bg-muted/30'
                    )}
                  >
                    <p className="text-sm font-medium text-foreground">
                      {cad.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {cad.steps.length} steps · {activeCount} active ·{' '}
                      {repliedCount} replied
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Cadence Blueprint & Enrollments */}
          <div className="rounded-lg border border-border bg-card p-6 lg:col-span-8 space-y-6">
            {activeCadence ? (
              <>
                <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-lg font-semibold text-foreground">
                      {activeCadence.name}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Target Persona: {activeCadence.targetPersona}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Select contact to enroll"
                      value={enrollContactId}
                      onChange={(e) => setEnrollContactId(e.target.value)}
                      className="h-9 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                    >
                      <option value="">Enroll contact...</option>
                      {eligibleContacts.map((c) => (
                        <option key={c.id} value={c.id} disabled={c.doNotCall}>
                          {c.name} {c.doNotCall ? '(DNC Blocked)' : ''}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!enrollContactId}
                      onClick={handleEnrollContact}
                      className="inline-flex h-9 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 whitespace-nowrap"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Enroll</span>
                    </button>
                  </div>
                </div>

                {/* Touchpoint Blueprint */}
                <div>
                  <h3 className="text-xs font-semibold text-foreground">
                    Sequence Touchpoints
                  </h3>
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {activeCadence.steps.map((step, idx) => (
                      <div
                        key={step.id}
                        className="rounded-md border border-border bg-muted/20 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span className="font-mono font-semibold text-foreground tabular-nums">
                            Step {idx + 1} · Day {step.dayOffset}
                          </span>
                          <span className="font-medium text-primary">
                            {step.channel}
                          </span>
                        </div>
                        <p className="mt-1 text-foreground leading-relaxed">
                          {step.instruction}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Enrolled Prospects */}
                <div className="border-t border-border pt-4">
                  <h3 className="text-xs font-semibold text-foreground">
                    Enrolled Prospects ({activeCadence.enrollments.length})
                  </h3>

                  <div className="mt-3 divide-y divide-border rounded-md border border-border">
                    {activeCadence.enrollments.map((enr) => {
                      const con = contacts.find((c) => c.id === enr.contactId);
                      const acc = accounts.find((a) => a.id === enr.accountId);
                      const currentStep =
                        activeCadence.steps[enr.currentStepIndex] ??
                        activeCadence.steps[activeCadence.steps.length - 1];
                      const isDone = enr.status === 'completed';

                      return (
                        <div
                          key={enr.id}
                          className="flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-foreground">
                                {con?.name ?? 'Unknown Contact'}
                              </span>
                              <span className="text-muted-foreground">
                                · {acc?.companyName ?? 'Account'}
                              </span>
                              <span
                                className={cn(
                                  'font-medium capitalize',
                                  enr.status === 'replied'
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : enr.status === 'paused'
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-primary'
                                )}
                              >
                                · {enr.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {isDone
                                ? 'All cadence steps completed'
                                : `Next: Step ${enr.currentStepIndex + 1}/${activeCadence.steps.length} (${currentStep?.channel}) — ${currentStep?.instruction}`}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {!isDone && enr.status === 'active' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleExecuteCadenceStep(
                                    activeCadence.id,
                                    enr.id,
                                    con?.name ?? 'Contact',
                                    enr.accountId,
                                    `Step ${enr.currentStepIndex + 1}: ${currentStep?.channel}`
                                  )
                                }
                                className="inline-flex h-8 items-center gap-1 rounded bg-primary px-2.5 text-[11px] font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap"
                              >
                                <span>Log Touch & Next</span>
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            )}
                            <select
                              aria-label={`Status for ${con?.name ?? 'contact'}`}
                              value={enr.status}
                              onChange={(e) =>
                                updateCadenceEnrollmentStatus(
                                  activeCadence.id,
                                  enr.id,
                                  e.target.value as typeof enr.status
                                )
                              }
                              className="h-8 rounded border border-border bg-background px-2 text-[11px] text-foreground"
                            >
                              <option value="active">Active</option>
                              <option value="replied">Replied</option>
                              <option value="paused">Paused</option>
                              <option value="completed">Completed</option>
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                removeCadenceEnrollment(activeCadence.id, enr.id)
                              }
                              aria-label="Remove from cadence"
                              className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {activeCadence.enrollments.length === 0 && (
                      <p className="p-6 text-center text-xs text-muted-foreground">
                        No contacts enrolled yet. Use the selector above to enroll prospects.
                      </p>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">
                Create an outbound cadence to enroll prospects.
              </p>
            )}
          </div>
        </div>
      )}

      {/* New Task Modal */}
      {showNewTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              Create Follow-Up Task
            </h2>
            <form onSubmit={handleCreateTask} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Task Action
                </label>
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="e.g., Send territory exclusion list to Marcus"
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Priority
                  </label>
                  <select
                    value={taskPriority}
                    onChange={(e) =>
                      setTaskPriority(
                        e.target.value as 'high' | 'medium' | 'low'
                      )
                    }
                    className="h-9 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Category
                  </label>
                  <select
                    value={taskCategory}
                    onChange={(e) =>
                      setTaskCategory(
                        e.target.value as FollowUpTask['category']
                      )
                    }
                    className="h-9 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground"
                  >
                    <option value="call">Call</option>
                    <option value="email">Email</option>
                    <option value="proposal">Proposal</option>
                    <option value="follow_up">Follow-Up</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Account
                  </label>
                  <select
                    value={taskAccountId}
                    onChange={(e) => setTaskAccountId(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                  >
                    <option value="">None</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.companyName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Contact
                  </label>
                  <select
                    value={taskContactId}
                    onChange={(e) => setTaskContactId(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                  >
                    <option value="">None</option>
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={taskNotes}
                  onChange={(e) => setTaskNotes(e.target.value)}
                  className="w-full rounded-md border border-border bg-background p-2.5 text-xs text-foreground"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewTask(false)}
                  className="h-9 rounded-md border border-border px-4 text-xs font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Cadence Modal */}
      {showNewCadence && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-lg border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              Build Outbound Cadence Sequence
            </h2>
            <form onSubmit={handleCreateCadence} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Sequence Name
                </label>
                <input
                  type="text"
                  required
                  value={cadName}
                  onChange={(e) => setCadName(e.target.value)}
                  placeholder="e.g., Q1 HVAC Owners — 7-Day Blitz"
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Target Persona
                </label>
                <input
                  type="text"
                  value={cadPersona}
                  onChange={(e) => setCadPersona(e.target.value)}
                  placeholder="e.g., Owner / Managing Partner"
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Steps (Format: Day X | Channel | Instruction)
                </label>
                <textarea
                  rows={4}
                  value={cadStepsDraft}
                  onChange={(e) => setCadStepsDraft(e.target.value)}
                  className="w-full rounded-md border border-border bg-background p-2.5 font-mono text-xs text-foreground"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewCadence(false)}
                  className="h-9 rounded-md border border-border px-4 text-xs font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Save Sequence
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
