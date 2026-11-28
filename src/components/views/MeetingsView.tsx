import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCheck2,
  Plus,
} from 'lucide-react';
import { useCRMStore } from '@/store';
import {
  downloadExportFile,
  generateRiseMeetingSummary,
} from '@/lib/crm-generators';
import { cn, formatDateTime, generateId } from '@/lib/utils';

export function MeetingsView() {
  const { meetings, accounts, auth, addMeeting, addActivity } = useCRMStore();

  const [selectedMeetingId, setSelectedMeetingId] = useState<string>(
    meetings[0]?.id ?? ''
  );
  const [showNewForm, setShowNewForm] = useState(false);
  const [copied, setCopied] = useState(false);

  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [transcriptInput, setTranscriptInput] = useState('');

  const activeMeeting =
    meetings.find((m) => m.id === selectedMeetingId) ?? meetings[0];
  const activeAccount = accounts.find((a) => a.id === activeMeeting?.accountId);

  const handleAnalyzeTranscript = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transcriptInput.trim()) return;
    const acc = accounts.find((a) => a.id === accountId);
    const repName = auth.user?.name ?? 'Jesus Valenzuela';
    const now = new Date().toISOString();

    const summary = generateRiseMeetingSummary({
      transcript: transcriptInput,
      accountName: acc?.companyName,
      meetingDate: now,
      rep: repName,
    });

    const newId = generateId();
    addMeeting({
      id: newId,
      accountId: acc?.id,
      date: now,
      rep: repName,
      transcript: transcriptInput.trim(),
      summary,
      createdAt: now,
    });

    addActivity({
      id: generateId(),
      accountId: acc?.id,
      type: 'R.I.S.E. Meeting Analyzed',
      date: now,
      owner: repName,
      outcome: summary.bullets[0],
      createdAt: now,
    });

    setSelectedMeetingId(newId);
    setTranscriptInput('');
    setShowNewForm(false);
  };

  const buildMarkdown = () => {
    if (!activeMeeting?.summary) return '';
    const s = activeMeeting.summary;
    return [
      `# R.I.S.E. Meeting Summary — ${activeAccount?.companyName ?? 'Account'}`,
      `Rep: ${activeMeeting.rep} | Date: ${formatDateTime(activeMeeting.date)}`,
      '',
      '## Key Takeaways',
      ...s.bullets.map((b) => `- ${b}`),
      '',
      '## R.I.S.E. Framework',
      `- **Rapport:** ${s.rise.rapport ?? 'N/A'}`,
      `- **Identify:** ${s.rise.identify ?? 'N/A'}`,
      `- **Solidify:** ${s.rise.solidify ?? 'N/A'}`,
      `- **Evaluate:** ${s.rise.evaluate ?? 'N/A'}`,
      '',
      '## Next Steps',
      ...s.nextSteps.map(
        (n) => `- ${n.action} (${n.owner}${n.dueDate ? ` · Due ${n.dueDate}` : ''})`
      ),
    ].join('\n');
  };

  const handleCopyMarkdown = async () => {
    const md = buildMarkdown();
    if (!md) return;
    await navigator.clipboard.writeText(md);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            R.I.S.E. Meeting Intelligence
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Transform raw discovery transcripts into Rapport, Identify, Solidify, and Evaluate records.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm((prev) => !prev)}
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{showNewForm ? 'Close Transcript Form' : 'Analyze Transcript'}</span>
        </button>
      </div>

      {showNewForm && (
        <form
          onSubmit={handleAnalyzeTranscript}
          className="rounded-lg border border-border bg-card p-6 space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium">
                Target Account
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.companyName}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() =>
                  setTranscriptInput(
                    `Rep: Thanks for taking a few minutes today to review your Q1 outbound coverage.\nProspect: Our account executives are spending too much time cold dialing instead of closing commercial maintenance bids, costing us 5 deals a month.\nRep: If Aplus delivers 10 qualified discovery meetings per month with full R.I.S.E. qualification, does that unlock your Q1 target?\nProspect: Yes—let's review territory exclusions this Thursday.`
                  )
                }
                className="h-9 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
              >
                Load Sample Discovery Transcript
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium">
              Meeting Transcript
            </label>
            <textarea
              rows={5}
              required
              value={transcriptInput}
              onChange={(e) => setTranscriptInput(e.target.value)}
              placeholder="Paste call transcript lines..."
              className="w-full rounded-md border border-border bg-background p-3 text-sm"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              <span>Generate R.I.S.E. Summary</span>
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Session List */}
        <div className="rounded-lg border border-border bg-card p-5 lg:col-span-4">
          <h2 className="border-b border-border pb-3 text-sm font-semibold text-foreground">
            Recorded Meetings ({meetings.length})
          </h2>
          <div className="mt-3 divide-y divide-border">
            {meetings.map((m) => {
              const acc = accounts.find((a) => a.id === m.accountId);
              const isSelected = m.id === activeMeeting?.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMeetingId(m.id)}
                  className={cn(
                    'w-full py-3 px-2 text-left rounded-md transition-colors',
                    isSelected ? 'bg-muted/70' : 'hover:bg-muted/30'
                  )}
                >
                  <p className="text-sm font-medium text-foreground">
                    {acc?.companyName ?? 'Discovery Call'}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {m.rep} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatDateTime(m.date)}
                    </span>
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* R.I.S.E. Summary Detail */}
        <div className="rounded-lg border border-border bg-card p-6 lg:col-span-8">
          {activeMeeting?.summary ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">
                    {activeAccount?.companyName ?? 'Meeting Summary'}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Led by {activeMeeting.rep} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatDateTime(activeMeeting.date)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyMarkdown}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy Markdown'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadExportFile(
                        `rise-summary-${activeMeeting.id}.md`,
                        'markdown',
                        buildMarkdown(),
                        'meetings',
                        auth.user?.id ?? 'demo-user'
                      )
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export .md</span>
                  </button>
                </div>
              </div>

              {/* Executive Bullets */}
              <div>
                <h3 className="text-xs font-semibold text-foreground">
                  Executive Summary
                </h3>
                <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground list-disc pl-5">
                  {activeMeeting.summary.bullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>

              {/* R.I.S.E. Breakdown */}
              <div className="grid grid-cols-1 gap-4 border-t border-border pt-5 sm:grid-cols-2">
                {(
                  [
                    ['R — Rapport', activeMeeting.summary.rise.rapport],
                    ['I — Identify', activeMeeting.summary.rise.identify],
                    ['S — Solidify', activeMeeting.summary.rise.solidify],
                    ['E — Evaluate', activeMeeting.summary.rise.evaluate],
                  ] as const
                ).map(([label, text]) => (
                  <div
                    key={label}
                    className="rounded-md border border-border bg-muted/20 p-4"
                  >
                    <h4 className="text-xs font-semibold text-foreground">
                      {label}
                    </h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {text ?? 'Not captured in transcript.'}
                    </p>
                  </div>
                ))}
              </div>

              {/* Next Steps & Objections */}
              <div className="grid grid-cols-1 gap-6 border-t border-border pt-5 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold text-foreground">
                    Next Steps
                  </h3>
                  <div className="mt-2 space-y-2">
                    {activeMeeting.summary.nextSteps.map((step, i) => (
                      <div key={i} className="text-xs">
                        <p className="font-medium text-foreground">{step.action}</p>
                        <p className="text-muted-foreground">
                          {step.owner}
                          {step.dueDate ? ` · Due ${step.dueDate}` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-foreground">
                    Objections & Decisions
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground list-disc pl-4">
                    {activeMeeting.summary.objections.map((obj, i) => (
                      <li key={`obj-${i}`}>Objection: {obj}</li>
                    ))}
                    {activeMeeting.summary.decisions.map((dec, i) => (
                      <li key={`dec-${i}`}>Decision: {dec}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-muted-foreground">
              Select a meeting or analyze a new transcript to view R.I.S.E. notes.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
