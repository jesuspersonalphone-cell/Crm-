import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpenText,
  Check,
  CheckCircle2,
  Copy,
  Delete,
  ExternalLink,
  Mail,
  Pause,
  Phone,
  PhoneCall,
  PhoneOff,
  Play,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  SkipForward,
  Square,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getTimerElapsedSeconds, useCRMStore } from '@/store';
import { callDispositionSchema } from '@/lib/schemas';
import { cn, formatDateTime, generateId } from '@/lib/utils';
import {
  MarkdownPreview,
  RISE_TEMPLATE_MARKDOWN,
  RiseMarkdownEditor,
} from '@/components/ui/RiseMarkdownEditor';
import { SalesPlaybookPanel } from '@/components/dialer/SalesPlaybookPanel';

const DISPOSITIONS = [
  'Meeting Booked',
  'Connected - Qualified',
  'Connected - Callback Requested',
  'Voicemail Left',
  'No Answer',
  'Gatekeeper Blocked',
  'Do Not Call',
];

const KEYPAD_KEYS: Array<{ digit: string; letters: string }> = [
  { digit: '1', letters: '' },
  { digit: '2', letters: 'ABC' },
  { digit: '3', letters: 'DEF' },
  { digit: '4', letters: 'GHI' },
  { digit: '5', letters: 'JKL' },
  { digit: '6', letters: 'MNO' },
  { digit: '7', letters: 'PQRS' },
  { digit: '8', letters: 'TUV' },
  { digit: '9', letters: 'WXYZ' },
  { digit: '*', letters: '' },
  { digit: '0', letters: '+' },
  { digit: '#', letters: '' },
];

const DTMF_FREQS: Record<string, [number, number]> = {
  '1': [697, 1209],
  '2': [697, 1336],
  '3': [697, 1477],
  '4': [770, 1209],
  '5': [770, 1336],
  '6': [770, 1477],
  '7': [852, 1209],
  '8': [852, 1336],
  '9': [852, 1477],
  '*': [941, 1209],
  '0': [941, 1336],
  '#': [941, 1477],
};

function sanitizeTelNumber(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const cleaned = trimmed.replace(/[^\d*#]/g, '');
  return hasPlus ? `+${cleaned}` : cleaned;
}

export function DialerView() {
  const {
    accounts,
    contacts,
    opportunities,
    dialerQueues,
    calls,
    accountRiseNotes,
    auth,
    settings,
    activeCallTimer,
    startCallTimer,
    pauseCallTimer,
    resumeCallTimer,
    stopCallTimer,
    resetCallTimer,
    updateSettings,
    addCall,
    addActivity,
    addTask,
    addDialerQueue,
    updateDialerQueue,
    updateContact,
    addAccountRiseNote,
    updateAccountRiseNote,
    deleteAccountRiseNote,
  } = useCRMStore();

  const [selectedQueueId, setSelectedQueueId] = useState<string>(
    dialerQueues[0]?.id ?? ''
  );
  const [contactIndex, setContactIndex] = useState(0);
  const [dialNumber, setDialNumber] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    getTimerElapsedSeconds(activeCallTimer)
  );
  const [recordingConsent, setRecordingConsent] = useState(true);
  const [disposition, setDisposition] = useState('Connected - Qualified');
  const [outcome, setOutcome] = useState('');
  const [notes, setNotes] = useState('');
  const [followUpRequired, setFollowUpRequired] = useState(true);
  const [nextAction, setNextAction] = useState('');
  const [nextDueDate, setNextDueDate] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const [riseAccountId, setRiseAccountId] = useState<string>(
    accounts[0]?.id ?? ''
  );
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [riseTitle, setRiseTitle] = useState('');
  const [riseMarkdown, setRiseMarkdown] = useState(RISE_TEMPLATE_MARKDOWN);
  const [riseSavedBanner, setRiseSavedBanner] = useState<string | null>(null);
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);

  const [showQueueModal, setShowQueueModal] = useState(false);
  const [newQueueName, setNewQueueName] = useState('');
  const [selectedNewContactIds, setSelectedNewContactIds] = useState<string[]>([]);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const activeQueue =
    dialerQueues.find((q) => q.id === selectedQueueId) ?? dialerQueues[0];
  const queueContacts = (activeQueue?.contactIds ?? [])
    .map((id) => contacts.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const currentContact = queueContacts[contactIndex] ?? queueContacts[0];
  const currentAccount = accounts.find(
    (a) => a.id === currentContact?.accountId
  );

  useEffect(() => {
    setDialNumber(currentContact?.phone ?? '');
  }, [currentContact?.id, currentContact?.phone]);

  // Wall-clock synchronized call timer tick
  useEffect(() => {
    setElapsedSeconds(getTimerElapsedSeconds(activeCallTimer));
    if (activeCallTimer.status !== 'running') return;
    const interval = window.setInterval(() => {
      setElapsedSeconds(getTimerElapsedSeconds(activeCallTimer));
    }, 250);
    return () => window.clearInterval(interval);
  }, [activeCallTimer]);

  const sanitizedDial = useMemo(() => sanitizeTelNumber(dialNumber), [dialNumber]);
  const telHref = sanitizedDial ? `tel:${sanitizedDial}` : undefined;

  const matchedContact = useMemo(() => {
    if (!sanitizedDial) return currentContact;
    const digitsOnly = sanitizedDial.replace(/\D/g, '');
    return (
      contacts.find(
        (c) => c.phone && c.phone.replace(/\D/g, '') === digitsOnly
      ) ?? null
    );
  }, [contacts, currentContact, sanitizedDial]);

  const effectiveContact = matchedContact ?? currentContact;
  const effectiveAccount =
    accounts.find((a) => a.id === effectiveContact?.accountId) ??
    accounts.find((a) => a.id === riseAccountId) ??
    currentAccount ??
    accounts[0];
  const effectiveOpportunity = opportunities.find(
    (o) => o.accountId === effectiveAccount?.id
  );

  useEffect(() => {
    if (effectiveContact?.accountId) {
      setRiseAccountId(effectiveContact.accountId);
    }
  }, [effectiveContact?.accountId]);

  const targetRiseAccountId = effectiveAccount?.id ?? riseAccountId;
  const currentAccountNotes = useMemo(
    () =>
      accountRiseNotes.filter((n) => n.accountId === targetRiseAccountId),
    [accountRiseNotes, targetRiseAccountId]
  );

  const isDialBlockedDnc = Boolean(matchedContact?.doNotCall);

  const playDtmfTone = (digit: string) => {
    if (!settings.playDtmfTones || typeof window === 'undefined') return;
    const pair = DTMF_FREQS[digit];
    if (!pair) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      gain.connect(ctx.destination);

      pair.forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(gain);
        osc.start(now);
        osc.stop(now + 0.12);
      });
    } catch {
      // Ignore audio errors if browser policy blocks WebAudio
    }
  };

  const handleKeypadPress = (digit: string) => {
    playDtmfTone(digit);
    setDialNumber((prev) => `${prev}${digit}`);
  };

  const handleBackspace = () => {
    setDialNumber((prev) => prev.slice(0, -1));
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const rem = (sec % 60).toString().padStart(2, '0');
    return `${mins}:${rem}`;
  };

  const handleStartCallTimer = (overridePhone?: string) => {
    const targetContact = matchedContact ?? currentContact;
    const targetAccount = targetContact
      ? accounts.find((a) => a.id === targetContact.accountId)
      : undefined;

    startCallTimer({
      contactId: targetContact?.id,
      contactName: targetContact?.name ?? 'Manual Dial',
      accountName: targetAccount?.companyName,
      phoneNumber: overridePhone ?? dialNumber,
    });
  };

  const handleDeviceCallStart = () => {
    if (!sanitizedDial || isDialBlockedDnc) return;
    setValidationError(null);
    if (settings.autoStartTimerOnDial) {
      handleStartCallTimer();
    }
    setStatusBanner(
      `Handed off ${dialNumber} to device calling app.${
        settings.autoStartTimerOnDial ? ' Call timer running.' : ''
      }`
    );
  };

  const handleEndAndLog = (e: React.FormEvent) => {
    e.preventDefault();
    const targetContact = matchedContact ?? currentContact;
    const targetAccount = targetContact
      ? accounts.find((a) => a.id === targetContact.accountId)
      : undefined;

    const parsed = callDispositionSchema.safeParse({
      disposition,
      outcome: outcome.trim() || undefined,
      notes: notes.trim() || undefined,
      followUpRequired,
      nextStep: nextAction.trim()
        ? {
            action: nextAction.trim(),
            owner: auth.user?.name ?? settings.ownerName,
            dueDate: nextDueDate || null,
          }
        : undefined,
    });

    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Invalid call disposition');
      return;
    }

    const durationSec = Math.max(getTimerElapsedSeconds(activeCallTimer), 12);
    const now = new Date().toISOString();
    const repName = auth.user?.name ?? settings.ownerName;
    const dialedNote =
      !matchedContact && dialNumber.trim()
        ? `Manual dial: ${dialNumber.trim()}${parsed.data.notes ? ` — ${parsed.data.notes}` : ''}`
        : parsed.data.notes;

    addCall({
      id: generateId(),
      accountId: targetAccount?.id,
      contactId: targetContact?.id,
      rep: repName,
      direction: 'outbound',
      startedAt: new Date(Date.now() - durationSec * 1000).toISOString(),
      endedAt: now,
      durationSeconds: durationSec,
      disposition: parsed.data.disposition,
      outcome: parsed.data.outcome,
      recordingConsent,
      notes: dialedNote,
      followUpRequired: parsed.data.followUpRequired,
      createdAt: now,
    });

    addActivity({
      id: generateId(),
      accountId: targetAccount?.id,
      type:
        parsed.data.disposition === 'Meeting Booked'
          ? 'Meeting Booked'
          : 'Outbound Call',
      date: now,
      owner: repName,
      notes: dialedNote,
      outcome: parsed.data.outcome || parsed.data.disposition,
      createdAt: now,
    });

    if (parsed.data.disposition === 'Do Not Call' && targetContact) {
      updateContact(targetContact.id, {
        doNotCall: true,
        consentStatus: 'Do Not Call',
      });
    }

    if (nextAction.trim()) {
      addTask({
        id: generateId(),
        title: nextAction.trim(),
        dueDate: nextDueDate || now.slice(0, 10),
        priority: parsed.data.disposition === 'Meeting Booked' ? 'high' : 'medium',
        category: 'follow_up',
        accountId: targetAccount?.id,
        contactId: targetContact?.id,
        opportunityId: effectiveOpportunity?.id,
        assignedTo: repName,
        notes: parsed.data.notes || `Follow-up from call (${parsed.data.disposition})`,
        completed: false,
        createdAt: now,
      });
    }

    resetCallTimer();
    setOutcome('');
    setNotes('');
    setNextAction('');
    setNextDueDate('');
    setValidationError(null);
    setStatusBanner(
      `Logged "${parsed.data.disposition}" (${formatTimer(durationSec)}) for ${
        targetContact?.name ?? (dialNumber.trim() || 'manual dial')
      }.`
    );

    if (matchedContact?.id === currentContact?.id && contactIndex < queueContacts.length - 1) {
      setContactIndex((idx) => idx + 1);
    }
  };

  const handleSaveRiseNote = () => {
    if (!targetRiseAccountId || !riseMarkdown.trim()) return;
    const now = new Date().toISOString();
    const authorName = auth.user?.name ?? settings.ownerName;
    const targetAccountObj = accounts.find((a) => a.id === targetRiseAccountId);
    const noteTitle =
      riseTitle.trim() ||
      `R.I.S.E. Call Note — ${effectiveContact?.name ?? targetAccountObj?.companyName ?? 'Account'}`;
    const durationSec = getTimerElapsedSeconds(activeCallTimer);

    if (editingNoteId) {
      updateAccountRiseNote(editingNoteId, {
        accountId: targetRiseAccountId,
        contactId: effectiveContact?.id,
        contactName: effectiveContact?.name,
        title: noteTitle,
        markdown: riseMarkdown.trim(),
        callDurationSeconds: durationSec > 0 ? durationSec : undefined,
      });
      setRiseSavedBanner(
        `Updated R.I.S.E. note for ${targetAccountObj?.companyName ?? 'account'}.`
      );
      setEditingNoteId(null);
    } else {
      addAccountRiseNote({
        id: generateId(),
        accountId: targetRiseAccountId,
        contactId: effectiveContact?.id,
        contactName: effectiveContact?.name,
        title: noteTitle,
        markdown: riseMarkdown.trim(),
        author: authorName,
        callDurationSeconds: durationSec > 0 ? durationSec : undefined,
        createdAt: now,
        updatedAt: now,
      });
      addActivity({
        id: generateId(),
        accountId: targetRiseAccountId,
        type: 'R.I.S.E. Call Note',
        date: now,
        owner: authorName,
        notes: noteTitle,
        outcome: 'Saved structured Markdown R.I.S.E. notes to account.',
        createdAt: now,
      });
      setRiseSavedBanner(
        `Saved R.I.S.E. note directly to ${targetAccountObj?.companyName ?? 'account'}.`
      );
    }
    setRiseTitle('');
    setRiseMarkdown(RISE_TEMPLATE_MARKDOWN);
  };

  const handleCopyRiseNote = async (noteId: string, markdown: string) => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedNoteId(noteId);
      window.setTimeout(() => setCopiedNoteId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCreateQueue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQueueName.trim() || selectedNewContactIds.length === 0) return;
    const created = {
      id: generateId(),
      name: newQueueName.trim(),
      owner: auth.user?.name ?? settings.ownerName,
      contactIds: selectedNewContactIds,
      status: 'active' as const,
      createdAt: new Date().toISOString(),
    };
    addDialerQueue(created);
    setSelectedQueueId(created.id);
    setContactIndex(0);
    setNewQueueName('');
    setSelectedNewContactIds([]);
    setShowQueueModal(false);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Power Dialer & Call Timer
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Dial queued prospects or manual numbers via your device phone app with persistent call timing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select dialer queue"
            value={activeQueue?.id ?? ''}
            onChange={(e) => {
              setSelectedQueueId(e.target.value);
              setContactIndex(0);
            }}
            className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground"
          >
            {dialerQueues.map((q) => (
              <option key={q.id} value={q.id}>
                {q.name} ({q.contactIds.length})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowQueueModal(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Queue</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-xs underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Keypad + Queue Sequence */}
        <div className="space-y-6 lg:col-span-4">
          {/* Interactive Keypad + Device Call Handoff */}
          <div className="rounded-lg border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Dial Keypad
                </h2>
                <p className="text-xs text-muted-foreground">
                  Routes directly to your device phone app
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateSettings({ playDtmfTones: !settings.playDtmfTones })
                }
                title={
                  settings.playDtmfTones
                    ? 'Mute keypad tones'
                    : 'Enable keypad tones'
                }
                aria-label={
                  settings.playDtmfTones
                    ? 'Mute keypad tones'
                    : 'Enable keypad tones'
                }
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {settings.playDtmfTones ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
            </div>

            {/* Number Input Display */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <input
                  type="tel"
                  aria-label="Phone number to dial"
                  value={dialNumber}
                  onChange={(e) => setDialNumber(e.target.value)}
                  placeholder="Enter or select number"
                  className="h-11 w-full rounded-md border border-border bg-background px-3 font-mono text-base font-semibold tracking-wider text-foreground tabular-nums placeholder:text-xs placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-muted-foreground"
                />
                <button
                  type="button"
                  onClick={handleBackspace}
                  disabled={!dialNumber}
                  aria-label="Backspace digit"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
                >
                  <Delete className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="truncate">
                  {matchedContact
                    ? `Matched: ${matchedContact.name}`
                    : dialNumber.trim()
                      ? 'Manual outbound number'
                      : 'No number entered'}
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  {currentContact?.phone &&
                    dialNumber !== currentContact.phone && (
                      <button
                        type="button"
                        onClick={() => setDialNumber(currentContact.phone ?? '')}
                        className="font-medium text-primary hover:underline"
                      >
                        Load Contact
                      </button>
                    )}
                  {dialNumber && (
                    <button
                      type="button"
                      onClick={() => setDialNumber('')}
                      className="hover:text-foreground hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 3x4 DTMF Grid */}
            <div className="grid grid-cols-3 gap-2">
              {KEYPAD_KEYS.map(({ digit, letters }) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleKeypadPress(digit)}
                  className="flex min-h-[48px] flex-col items-center justify-center rounded-md border border-border bg-background py-1.5 transition-colors hover:bg-muted active:bg-muted/80"
                >
                  <span className="font-mono text-base font-semibold leading-none text-foreground tabular-nums">
                    {digit}
                  </span>
                  <span className="mt-1 font-mono text-[10px] leading-none tracking-widest text-muted-foreground">
                    {letters || '\u00A0'}
                  </span>
                </button>
              ))}
            </div>

            {/* Device App Call Action */}
            {isDialBlockedDnc ? (
              <div className="flex items-center justify-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive">
                <PhoneOff className="h-4 w-4 shrink-0" />
                <span>Blocked: Contact marked Do Not Call</span>
              </div>
            ) : telHref ? (
              <a
                href={telHref}
                onClick={handleDeviceCallStart}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 whitespace-nowrap"
              >
                <PhoneCall className="h-4 w-4" />
                <span>Call via Device App</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-80" />
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-muted px-4 text-xs font-medium text-muted-foreground opacity-60 cursor-not-allowed"
              >
                <PhoneCall className="h-4 w-4" />
                <span>Enter a Number to Dial</span>
              </button>
            )}
          </div>

          {/* Queue Sequence List */}
          <div className="rounded-lg border border-border bg-card p-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-semibold text-foreground">
                Queue Sequence
              </h2>
              {activeQueue && (
                <button
                  type="button"
                  onClick={() =>
                    updateDialerQueue(activeQueue.id, {
                      status: activeQueue.status === 'active' ? 'paused' : 'active',
                    })
                  }
                  className="text-xs font-medium text-primary hover:underline"
                >
                  {activeQueue.status === 'active' ? 'Pause Queue' : 'Resume Queue'}
                </button>
              )}
            </div>

            <div className="mt-3 divide-y divide-border">
              {queueContacts.map((c, idx) => {
                const acc = accounts.find((a) => a.id === c.accountId);
                const isSelected = idx === contactIndex;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setContactIndex(idx)}
                    className={cn(
                      'flex min-h-[44px] w-full items-start justify-between gap-3 py-3 text-left transition-colors',
                      isSelected ? 'bg-muted/60 px-2 rounded-md' : 'hover:bg-muted/30 px-2 rounded-md'
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {idx + 1}. {c.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {acc?.companyName ?? 'Unknown Company'} · {c.title}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'shrink-0 text-xs font-medium',
                        c.doNotCall
                          ? 'text-destructive'
                          : isSelected
                            ? 'text-primary'
                            : 'text-muted-foreground'
                      )}
                    >
                      {c.doNotCall ? 'DNC' : isSelected ? 'Active' : 'Ready'}
                    </span>
                  </button>
                );
              })}
              {queueContacts.length === 0 && (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No contacts in this queue.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Active Call Timer + Contact & Disposition Console */}
        <div className="space-y-6 lg:col-span-8">
          {/* Dedicated Call Timer Bar */}
          <section
            aria-label="Call Timer"
            className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-card p-5 sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
                <Timer className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Call Timer</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">
                    {activeCallTimer.status === 'running'
                      ? 'Active'
                      : activeCallTimer.status === 'paused'
                        ? 'Paused'
                        : 'Ready'}
                  </span>
                </div>
                <div className="font-mono text-2xl font-semibold text-foreground tabular-nums">
                  {formatTimer(elapsedSeconds)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeCallTimer.status === 'idle' && (
                <button
                  type="button"
                  onClick={() => handleStartCallTimer()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-background px-3.5 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Start Timer</span>
                </button>
              )}

              {activeCallTimer.status === 'running' && (
                <button
                  type="button"
                  onClick={pauseCallTimer}
                  className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-background px-3.5 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
                >
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </button>
              )}

              {activeCallTimer.status === 'paused' && (
                <button
                  type="button"
                  onClick={resumeCallTimer}
                  className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Resume</span>
                </button>
              )}

              {activeCallTimer.status === 'running' && (
                <button
                  type="button"
                  onClick={stopCallTimer}
                  className="inline-flex h-10 items-center gap-1.5 rounded-md bg-destructive px-3.5 text-xs font-medium text-destructive-foreground hover:bg-destructive/90 whitespace-nowrap"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>Stop</span>
                </button>
              )}

              {activeCallTimer.status !== 'idle' && (
                <button
                  type="button"
                  onClick={resetCallTimer}
                  className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </section>

          <div className="rounded-lg border border-border bg-card p-6">
            {currentContact || dialNumber ? (
              <div className="space-y-6">
                {/* Contact & Dial Controls */}
                <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>{currentAccount?.companyName ?? 'Manual / Personal Contact'}</span>
                      {currentAccount?.industry && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{currentAccount.industry}</span>
                        </>
                      )}
                      {currentContact && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {currentContact.isOwner
                              ? 'Business Owner'
                              : currentContact.role}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-1 text-xl font-semibold text-foreground">
                      {currentContact?.name ?? 'Manual Outbound Dial'}
                    </h2>
                    {currentContact && (
                      <p className="text-sm text-muted-foreground">
                        {currentContact.title} · {currentAccount?.location}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-foreground">
                      {currentContact?.phone && !currentContact.doNotCall ? (
                        <a
                          href={`tel:${sanitizeTelNumber(currentContact.phone)}`}
                          onClick={() => {
                            setDialNumber(currentContact.phone ?? '');
                            if (settings.autoStartTimerOnDial) {
                              handleStartCallTimer(currentContact.phone);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 font-mono text-primary hover:underline tabular-nums"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          <span>{currentContact.phone}</span>
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-muted-foreground">
                          <Phone className="h-3.5 w-3.5" />
                          {currentContact?.phone || dialNumber || 'No phone on file'}
                        </span>
                      )}
                      {currentContact?.email && (
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                          {currentContact.email}
                        </span>
                      )}
                      {currentContact && (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {currentContact.consentStatus ?? 'Standard B2B'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isDialBlockedDnc ? (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                        <PhoneOff className="h-3.5 w-3.5" />
                        Do Not Call Enforced
                      </span>
                    ) : (
                      telHref && (
                        <a
                          href={telHref}
                          onClick={handleDeviceCallStart}
                          className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap"
                        >
                          <PhoneCall className="h-3.5 w-3.5" />
                          <span>Call via Device</span>
                        </a>
                      )
                    )}

                    {queueContacts.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setContactIndex((idx) =>
                            idx < queueContacts.length - 1 ? idx + 1 : 0
                          )
                        }
                        className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
                      >
                        <SkipForward className="h-3.5 w-3.5" />
                        <span>Skip</span>
                      </button>
                    )}
                  </div>
                </div>

                {currentContact?.notes && (
                  <div className="rounded-md bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Pre-Call Note: </span>
                    {currentContact.notes}
                  </div>
                )}

                {/* Disposition Form */}
                <form onSubmit={handleEndAndLog} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-foreground">
                        Call Disposition
                      </label>
                      <select
                        value={disposition}
                        onChange={(e) => setDisposition(e.target.value)}
                        className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                      >
                        {DISPOSITIONS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-foreground">
                        Outcome Summary
                      </label>
                      <input
                        type="text"
                        value={outcome}
                        onChange={(e) => setOutcome(e.target.value)}
                        placeholder="e.g., Booked walkthrough for Thursday 10 AM"
                        className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-foreground">
                      Call Notes & Pain Points
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Capture decision maker objections, service call volume, or current vendor details..."
                      className="w-full rounded-md border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-foreground">
                        Next Step Action (Optional)
                      </label>
                      <input
                        type="text"
                        value={nextAction}
                        onChange={(e) => setNextAction(e.target.value)}
                        placeholder="e.g., Send territory exclusion sheet"
                        className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-foreground">
                        Next Step Due Date
                      </label>
                      <input
                        type="date"
                        value={nextDueDate}
                        onChange={(e) => setNextDueDate(e.target.value)}
                        className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
                    <div className="flex flex-wrap items-center gap-5 text-xs text-foreground">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={recordingConsent}
                          onChange={(e) => setRecordingConsent(e.target.checked)}
                          className="rounded border-border"
                        />
                        <span>Recording consent verified</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={followUpRequired}
                          onChange={(e) => setFollowUpRequired(e.target.checked)}
                          className="rounded border-border"
                        />
                        <span>Follow-up required</span>
                      </label>
                    </div>

                    <button
                      type="submit"
                      className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap"
                    >
                      <span>Log Disposition & Advance</span>
                    </button>
                  </div>

                  {validationError && (
                    <p className="flex items-center gap-1.5 text-xs text-destructive">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>{validationError}</span>
                    </p>
                  )}
                </form>
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-muted-foreground">
                Select a dialer queue or enter a number on the keypad to call via your device.
              </div>
            )}
          </div>

          {/* Industry-Specific Talk Tracks & Objection Handling Library */}
          <SalesPlaybookPanel
            contactName={effectiveContact?.name}
            companyName={effectiveAccount?.companyName}
            industry={effectiveAccount?.industry}
            location={effectiveAccount?.location ?? undefined}
            opportunityStage={effectiveOpportunity?.stage}
            repName={auth.user?.name ?? settings.ownerName}
            onInsertToRiseNotes={(snippet) =>
              setRiseMarkdown((prev) =>
                prev.trim() ? `${prev.trimEnd()}\n\n${snippet}` : snippet
              )
            }
            onAppendCallNotes={(text) =>
              setNotes((prev) => (prev.trim() ? `${prev.trimEnd()}\n${text}` : text))
            }
          />

          {/* Rich Text / Markdown R.I.S.E. Account Notes Workspace */}
          <section
            aria-label="R.I.S.E. Account Notes"
            className="rounded-lg border border-border bg-card p-6 space-y-4"
          >
            <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <BookOpenText className="h-4 w-4 text-primary" />
                  <h2 className="text-sm font-semibold text-foreground">
                    Live R.I.S.E. Account Notes (Markdown)
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Capture structured Rapport, Identify, Solidify & Evaluate notes and save directly against{' '}
                  <span className="font-medium text-foreground">
                    {accounts.find((a) => a.id === targetRiseAccountId)?.companyName ??
                      'selected account'}
                  </span>
                  .
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Target account for R.I.S.E. note"
                  value={targetRiseAccountId}
                  onChange={(e) => {
                    setRiseAccountId(e.target.value);
                    setEditingNoteId(null);
                  }}
                  className="h-9 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.companyName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {riseSavedBanner && (
              <div className="flex items-center justify-between rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                <span>{riseSavedBanner}</span>
                <button
                  type="button"
                  onClick={() => setRiseSavedBanner(null)}
                  className="underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Note Title
                </label>
                <input
                  type="text"
                  value={riseTitle}
                  onChange={(e) => setRiseTitle(e.target.value)}
                  placeholder={`R.I.S.E. Call Note — ${effectiveContact?.name ?? 'Discovery Session'}`}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground"
                />
              </div>
              <div className="flex items-end gap-2 sm:col-span-4">
                <button
                  type="button"
                  onClick={handleSaveRiseNote}
                  disabled={!targetRiseAccountId || !riseMarkdown.trim()}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>
                    {editingNoteId ? 'Update Account Note' : 'Save R.I.S.E. Note'}
                  </span>
                </button>
                {editingNoteId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNoteId(null);
                      setRiseTitle('');
                      setRiseMarkdown(RISE_TEMPLATE_MARKDOWN);
                    }}
                    className="h-9 rounded-md border border-border px-2.5 text-xs text-muted-foreground hover:bg-muted"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            <RiseMarkdownEditor
              value={riseMarkdown}
              onChange={setRiseMarkdown}
            />

            {/* Saved Account R.I.S.E. Notes */}
            <div className="border-t border-border pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  Saved Account Notes ({currentAccountNotes.length})
                </span>
                <span className="text-muted-foreground">
                  Synced with Accounts & Contacts
                </span>
              </div>

              {currentAccountNotes.length > 0 ? (
                <div className="mt-3 space-y-3">
                  {currentAccountNotes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-md border border-border bg-muted/20 p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/70 pb-2">
                        <div>
                          <h3 className="text-xs font-semibold text-foreground">
                            {note.title}
                          </h3>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {note.author}
                            {note.contactName ? ` · ${note.contactName}` : ''}
                            {typeof note.callDurationSeconds === 'number'
                              ? ` · ${formatTimer(note.callDurationSeconds)}`
                              : ''}
                            {' · '}
                            <span className="font-mono tabular-nums">
                              {formatDateTime(note.updatedAt)}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(note.id);
                              setRiseAccountId(note.accountId);
                              setRiseTitle(note.title);
                              setRiseMarkdown(note.markdown);
                            }}
                            className="rounded border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyRiseNote(note.id, note.markdown)}
                            aria-label="Copy markdown note"
                            className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            {copiedNoteId === note.id ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>{copiedNoteId === note.id ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteAccountRiseNote(note.id)}
                            aria-label={`Delete ${note.title}`}
                            className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <MarkdownPreview
                        markdown={note.markdown}
                        onToggleCheckboxLine={(lineIdx) => {
                          const lines = note.markdown.split('\n');
                          const line = lines[lineIdx];
                          if (!line) return;
                          if (/^(\s*[-*]\s+)\[ \](\s+.*)$/.test(line)) {
                            lines[lineIdx] = line.replace(
                              /^(\s*[-*]\s+)\[ \](\s+.*)$/,
                              '$1[x]$2'
                            );
                          } else if (/^(\s*[-*]\s+)\[(x|X)\](\s+.*)$/.test(line)) {
                            lines[lineIdx] = line.replace(
                              /^(\s*[-*]\s+)\[(x|X)\](\s+.*)$/,
                              '$1[ ]$3'
                            );
                          }
                          updateAccountRiseNote(note.id, {
                            markdown: lines.join('\n'),
                          });
                        }}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  No R.I.S.E. notes saved for this account yet.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Recent Call Log Table */}
      <div className="rounded-lg border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold text-foreground">
            Recent Dialer Call Log
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Contact</th>
                <th className="px-4 py-2.5 font-medium">Disposition</th>
                <th className="px-4 py-2.5 font-medium">Outcome</th>
                <th className="px-4 py-2.5 font-medium text-right">Duration</th>
                <th className="px-4 py-2.5 font-medium text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {calls.slice(0, 8).map((c) => {
                const contact = contacts.find((con) => con.id === c.contactId);
                const account = accounts.find((acc) => acc.id === c.accountId);
                return (
                  <tr key={c.id} className="h-10 hover:bg-muted/30">
                    <td className="px-4 py-2">
                      <span className="font-medium text-foreground">
                        {contact?.name ?? 'Manual Dial'}
                      </span>
                      {account?.companyName && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          {account.companyName}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-xs font-medium text-foreground">
                      {c.disposition}
                    </td>
                    <td className="px-4 py-2 text-xs text-muted-foreground">
                      {c.outcome || c.notes || '—'}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs text-muted-foreground tabular-nums">
                      {formatTimer(c.durationSeconds ?? 0)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs text-muted-foreground tabular-nums">
                      {formatDateTime(c.startedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Queue Modal */}
      {showQueueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-lg border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              Create Outbound Dialer Queue
            </h2>
            <form onSubmit={handleCreateQueue} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Queue Name
                </label>
                <input
                  type="text"
                  required
                  value={newQueueName}
                  onChange={(e) => setNewQueueName(e.target.value)}
                  placeholder="e.g., Q1 Commercial HVAC Owners"
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Select Contacts ({selectedNewContactIds.length} selected)
                </label>
                <div className="max-h-52 space-y-1 overflow-y-auto rounded-md border border-border p-2">
                  {contacts.map((c) => {
                    const checked = selectedNewContactIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className="flex cursor-pointer items-center justify-between rounded px-2 py-1.5 text-xs hover:bg-muted"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedNewContactIds((prev) =>
                                e.target.checked
                                  ? [...prev, c.id]
                                  : prev.filter((id) => id !== c.id)
                              )
                            }
                          />
                          <span className="font-medium text-foreground">{c.name}</span>
                          <span className="text-muted-foreground">{c.title}</span>
                        </span>
                        {c.doNotCall && (
                          <span className="text-destructive">DNC</span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQueueModal(false)}
                  className="h-9 rounded-md border border-border px-4 text-xs font-medium text-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Create Queue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
