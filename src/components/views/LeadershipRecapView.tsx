import { useMemo, useState } from 'react';
import { Check, Copy, Download, Printer } from 'lucide-react';
import { useCRMStore } from '@/store';
import {
  downloadExportFile,
  generateLeadershipRecap,
} from '@/lib/crm-generators';
import { formatCurrency } from '@/lib/utils';

export function LeadershipRecapView() {
  const { calls, meetings, opportunities, auth } = useCRMStore();

  const [callTarget, setCallTarget] = useState(40);
  const [meetingTarget, setMeetingTarget] = useState(6);
  const [pipelineTarget, setPipelineTarget] = useState(350000);
  const [copiedDestination, setCopiedDestination] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const callsCompleted = calls.length;
    const meetingsBooked =
      calls.filter((c) => /meeting|booked/i.test(c.disposition)).length +
      meetings.length;
    const meetingsCompleted = meetings.length;
    const opportunitiesCreated = opportunities.length;
    const pipelineCreated = opportunities.reduce((s, o) => s + o.value, 0);

    return {
      callsCompleted,
      meetingsBooked,
      meetingsCompleted,
      opportunitiesCreated,
      pipelineCreated,
    };
  }, [calls, meetings, opportunities]);

  const recap = useMemo(() => {
    return generateLeadershipRecap({
      metrics,
      targets: {
        callTarget,
        meetingTarget,
        pipelineTarget,
      },
    });
  }, [metrics, callTarget, meetingTarget, pipelineTarget]);

  const [customNarrative, setCustomNarrative] = useState<string | null>(null);
  const narrative = customNarrative ?? recap.narrative;

  const slackPayload = `*Aplus Global Outbound — Weekly Executive Recap*
• Calls Completed: ${recap.metrics.callsCompleted} / ${callTarget}
• Meetings Booked: ${recap.metrics.meetingsBooked} / ${meetingTarget} (${recap.metrics.meetingsCompleted} completed)
• Opportunities Created: ${recap.metrics.opportunitiesCreated}
• Pipeline Created: ${formatCurrency(recap.metrics.pipelineCreated)} / ${formatCurrency(pipelineTarget)}
• Blended Attainment: ${recap.metrics.targetAttainment}%

*Executive Summary:*
${narrative}`;

  const handleCopy = async (dest: 'slack' | 'clipboard') => {
    await navigator.clipboard.writeText(slackPayload);
    setCopiedDestination(dest);
    window.setTimeout(() => setCopiedDestination(null), 1800);
  };

  const handleExportJson = () => {
    downloadExportFile(
      'aplus-leadership-recap.json',
      'json',
      JSON.stringify({ ...recap, narrative }, null, 2),
      'recap',
      auth.user?.id ?? 'demo-user'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Leadership Recap & Exports
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Executive sprint summary calibrated to real-time CRM metrics and target attainment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => handleCopy('slack')}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted whitespace-nowrap"
          >
            {copiedDestination === 'slack' ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedDestination === 'slack' ? 'Copied for Slack' : 'Copy for Slack'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print PDF</span>
          </button>
        </div>
      </div>

      {/* Editable Targets */}
      <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-5 sm:grid-cols-3 no-print">
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Call Volume Target
          </label>
          <input
            type="number"
            min={1}
            value={callTarget}
            onChange={(e) => {
              setCallTarget(Number(e.target.value) || 1);
              setCustomNarrative(null);
            }}
            className="h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-sm tabular-nums"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Meetings Booked Target
          </label>
          <input
            type="number"
            min={1}
            value={meetingTarget}
            onChange={(e) => {
              setMeetingTarget(Number(e.target.value) || 1);
              setCustomNarrative(null);
            }}
            className="h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-sm tabular-nums"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Pipeline Target ($)
          </label>
          <input
            type="number"
            min={1000}
            step={5000}
            value={pipelineTarget}
            onChange={(e) => {
              setPipelineTarget(Number(e.target.value) || 1000);
              setCustomNarrative(null);
            }}
            className="h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-sm tabular-nums"
          />
        </div>
      </div>

      {/* Printable Report Surface */}
      <div className="rounded-lg border border-border bg-card p-6 space-y-6 print-break-inside-avoid">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Aplus Global Outbound — Sprint Performance Brief
            </h2>
            <p className="text-xs text-muted-foreground">
              Prepared by {auth.user?.name ?? 'Jesus Valenzuela'}
            </p>
          </div>
          <div className="text-right">
            <span className="text-xs text-muted-foreground">Blended Attainment</span>
            <p className="font-mono text-2xl font-semibold text-foreground tabular-nums">
              {recap.metrics.targetAttainment}%
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {[
            ['Calls Completed', `${recap.metrics.callsCompleted} / ${callTarget}`],
            ['Meetings Booked', `${recap.metrics.meetingsBooked} / ${meetingTarget}`],
            ['Meetings Held', recap.metrics.meetingsCompleted.toString()],
            ['Opportunities', recap.metrics.opportunitiesCreated.toString()],
            ['Pipeline Created', formatCurrency(recap.metrics.pipelineCreated)],
          ].map(([label, val]) => (
            <div key={label} className="rounded-md border border-border bg-muted/20 p-4">
              <span className="text-xs text-muted-foreground">{label}</span>
              <p className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
                {val}
              </p>
            </div>
          ))}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold text-foreground">
              Executive Narrative (Max 500 chars)
            </label>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {narrative.length} / 500
            </span>
          </div>
          <textarea
            rows={4}
            maxLength={500}
            value={narrative}
            onChange={(e) => setCustomNarrative(e.target.value)}
            className="w-full rounded-md border border-border bg-background p-3 text-sm leading-relaxed"
          />
        </div>
      </div>
    </div>
  );
}
