import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Pencil,
  PhoneCall,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useCRMStore } from '@/store';
import { cn, generateId } from '@/lib/utils';
import { ItineraryCategory, ItineraryItem } from '@/types';

const CATEGORY_LABELS: Record<ItineraryCategory, string> = {
  dial_block: 'Dial Block',
  meeting: 'Meeting',
  follow_up: 'Follow-Up',
  research: 'Research',
  admin: 'Admin',
};

const PRIORITY_LABELS: Record<ItineraryItem['priority'], string> = {
  high: 'High Priority',
  medium: 'Medium',
  low: 'Low',
};

function formatTimeRange(start: string, durationMinutes: number): string {
  const [hStr, mStr] = start.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return start;
  const totalEnd = h * 60 + m + durationMinutes;
  const endH = Math.floor(totalEnd / 60) % 24;
  const endM = totalEnd % 60;
  return `${start} – ${endH.toString().padStart(2, '0')}:${endM
    .toString()
    .padStart(2, '0')}`;
}

export function ItineraryView() {
  const {
    itinerary,
    accounts,
    contacts,
    addItineraryItem,
    updateItineraryItem,
    toggleItineraryItem,
    deleteItineraryItem,
    resetItineraryToDefault,
    setActiveModule,
  } = useCRMStore();

  const [categoryFilter, setCategoryFilter] = useState<'all' | ItineraryCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<ItineraryItem | null>(null);

  const [time, setTime] = useState('14:00');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ItineraryCategory>('dial_block');
  const [priority, setPriority] = useState<ItineraryItem['priority']>('high');
  const [accountId, setAccountId] = useState('');
  const [contactId, setContactId] = useState('');
  const [notes, setNotes] = useState('');

  const sortedItinerary = useMemo(() => {
    return [...itinerary].sort((a, b) => a.time.localeCompare(b.time));
  }, [itinerary]);

  const filteredItems = useMemo(() => {
    return sortedItinerary.filter((item) => {
      const catOk = categoryFilter === 'all' || item.category === categoryFilter;
      const statusOk =
        statusFilter === 'all' ||
        (statusFilter === 'completed' ? item.completed : !item.completed);
      return catOk && statusOk;
    });
  }, [sortedItinerary, categoryFilter, statusFilter]);

  const completedCount = itinerary.filter((i) => i.completed).length;
  const totalMinutes = itinerary.reduce((s, i) => s + i.durationMinutes, 0);
  const remainingHighPriority = itinerary.filter(
    (i) => !i.completed && i.priority === 'high'
  ).length;
  const dialBlockCount = itinerary.filter((i) => i.category === 'dial_block').length;

  const openCreateModal = () => {
    setEditingItem(null);
    setTime('14:00');
    setDurationMinutes('45');
    setTitle('');
    setCategory('dial_block');
    setPriority('high');
    setAccountId('');
    setContactId('');
    setNotes('');
    setShowModal(true);
  };

  const openEditModal = (item: ItineraryItem) => {
    setEditingItem(item);
    setTime(item.time);
    setDurationMinutes(item.durationMinutes.toString());
    setTitle(item.title);
    setCategory(item.category);
    setPriority(item.priority);
    setAccountId(item.accountId ?? '');
    setContactId(item.contactId ?? '');
    setNotes(item.notes ?? '');
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const payload = {
      time,
      durationMinutes: Math.max(5, Number(durationMinutes) || 30),
      title: title.trim(),
      category,
      priority,
      accountId: accountId || undefined,
      contactId: contactId || undefined,
      notes: notes.trim() || undefined,
    };

    if (editingItem) {
      updateItineraryItem(editingItem.id, payload);
    } else {
      addItineraryItem({
        id: generateId(),
        ...payload,
        completed: false,
      });
    }
    setShowModal(false);
  };

  const availableContacts = accountId
    ? contacts.filter((c) => c.accountId === accountId)
    : contacts;

  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Daily Itinerary
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Time-blocked outbound execution plan for {todayFormatted}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={resetItineraryToDefault}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restore Schedule</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Time Block</span>
          </button>
        </div>
      </div>

      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <span className="text-xs font-medium text-muted-foreground">
            Blocks Completed
          </span>
          <p className="mt-2 font-mono text-2xl font-semibold text-foreground tabular-nums">
            {completedCount} / {itinerary.length}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <span className="text-xs font-medium text-muted-foreground">
            Scheduled Focus Time
          </span>
          <p className="mt-2 font-mono text-2xl font-semibold text-foreground tabular-nums">
            {Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <span className="text-xs font-medium text-muted-foreground">
            High Priority Remaining
          </span>
          <p className="mt-2 font-mono text-2xl font-semibold text-foreground tabular-nums">
            {remainingHighPriority}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <span className="text-xs font-medium text-muted-foreground">
            Dial Blocks Planned
          </span>
          <p className="mt-2 font-mono text-2xl font-semibold text-foreground tabular-nums">
            {dialBlockCount}
          </p>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={cn(
              'rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap',
              categoryFilter === 'all'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            All Categories
          </button>
          {(Object.keys(CATEGORY_LABELS) as ItineraryCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                'rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap',
                categoryFilter === cat
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-muted p-1 w-fit">
          {(['all', 'pending', 'completed'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={cn(
                'rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap',
                statusFilter === status
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Chronological Agenda List */}
      <div className="rounded-lg border border-border bg-card divide-y divide-border">
        {filteredItems.map((item) => {
          const acc = accounts.find((a) => a.id === item.accountId);
          const con = contacts.find((c) => c.id === item.contactId);

          const quickLaunchModule =
            item.category === 'dial_block'
              ? { label: 'Open Dialer', target: 'dialer' }
              : item.category === 'meeting'
                ? { label: 'Open Meetings', target: 'meetings' }
                : item.category === 'follow_up' || item.category === 'research'
                  ? { label: 'Open Briefs', target: 'briefs' }
                  : { label: 'Open Recap', target: 'recap' };

          return (
            <div
              key={item.id}
              className={cn(
                'flex flex-col justify-between gap-4 p-5 transition-colors sm:flex-row sm:items-start',
                item.completed ? 'bg-muted/20' : 'hover:bg-muted/20'
              )}
            >
              <div className="flex items-start gap-4 min-w-0">
                <button
                  type="button"
                  onClick={() => toggleItineraryItem(item.id)}
                  aria-label={
                    item.completed
                      ? `Mark "${item.title}" incomplete`
                      : `Mark "${item.title}" complete`
                  }
                  className="mt-0.5 shrink-0 text-muted-foreground hover:text-primary"
                >
                  {item.completed ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Circle className="h-5 w-5" />
                  )}
                </button>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-mono font-medium text-foreground tabular-nums">
                      {formatTimeRange(item.time, item.durationMinutes)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {item.durationMinutes} min
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{CATEGORY_LABELS[item.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={cn(
                        'font-medium',
                        item.priority === 'high'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-muted-foreground'
                      )}
                    >
                      {PRIORITY_LABELS[item.priority]}
                    </span>
                  </div>

                  <h2
                    className={cn(
                      'text-base font-medium text-foreground',
                      item.completed && 'line-through text-muted-foreground'
                    )}
                  >
                    {item.title}
                  </h2>

                  {(acc || con) && (
                    <p className="text-xs text-muted-foreground">
                      {acc?.companyName}
                      {acc && con ? ' · ' : ''}
                      {con ? `${con.name}${con.title ? ` (${con.title})` : ''}` : ''}
                    </p>
                  )}

                  {item.notes && (
                    <p className="pt-1 text-xs leading-relaxed text-muted-foreground">
                      {item.notes}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 pl-9 sm:pl-0">
                <button
                  type="button"
                  onClick={() => setActiveModule(quickLaunchModule.target)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
                >
                  {item.category === 'dial_block' && (
                    <PhoneCall className="h-3.5 w-3.5" />
                  )}
                  <span>{quickLaunchModule.label}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openEditModal(item)}
                  aria-label={`Edit ${item.title}`}
                  className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => deleteItineraryItem(item.id)}
                  aria-label={`Delete ${item.title}`}
                  className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}

        {filteredItems.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <CalendarClock className="h-8 w-8 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium text-foreground">
                No itinerary blocks match this view
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Add a new dial block, meeting, or follow-up window to structure your day.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add First Block</span>
            </button>
          </div>
        )}
      </div>

      {/* Add / Edit Time Block Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-lg border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              {editingItem ? 'Edit Itinerary Block' : 'Add Itinerary Block'}
            </h2>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  Block Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Afternoon Commercial HVAC Cold Call Sprint"
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    Start Time
                  </label>
                  <input
                    type="time"
                    required
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    Duration (minutes)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={480}
                    required
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ItineraryCategory)
                    }
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  >
                    {(Object.keys(CATEGORY_LABELS) as ItineraryCategory[]).map(
                      (cat) => (
                        <option key={cat} value={cat}>
                          {CATEGORY_LABELS[cat]}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as ItineraryItem['priority'])
                    }
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    Linked Account (Optional)
                  </label>
                  <select
                    value={accountId}
                    onChange={(e) => {
                      setAccountId(e.target.value);
                      setContactId('');
                    }}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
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
                  <label className="mb-1.5 block text-xs font-medium">
                    Linked Contact (Optional)
                  </label>
                  <select
                    value={contactId}
                    onChange={(e) => setContactId(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  >
                    <option value="">None</option>
                    {availableContacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium">Notes</label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Key objectives, talking points, or target list details..."
                  className="w-full rounded-md border border-border bg-background p-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="h-9 rounded-md border border-border px-4 text-xs font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  {editingItem ? 'Save Changes' : 'Add Block'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
