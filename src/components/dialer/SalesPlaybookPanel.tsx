import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FilePlus2,
  MessageSquareWarning,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useCRMStore } from '@/store';
import {
  BUILTIN_OBJECTIONS,
  BUILTIN_TALK_TRACKS,
  LEAD_STAGES,
  personalizeScript,
  PLAYBOOK_INDUSTRIES,
  resolveLeadStage,
  resolvePlaybookIndustry,
} from '@/lib/sales-playbooks';
import { LeadStageKey, PlaybookIndustry } from '@/types';
import { cn, generateId } from '@/lib/utils';

interface SalesPlaybookPanelProps {
  contactName?: string;
  companyName?: string;
  industry?: string;
  location?: string;
  opportunityStage?: string;
  repName: string;
  onInsertToRiseNotes: (markdownSnippet: string) => void;
  onAppendCallNotes: (textSnippet: string) => void;
}

export function SalesPlaybookPanel({
  contactName,
  companyName,
  industry,
  location,
  opportunityStage,
  repName,
  onInsertToRiseNotes,
  onAppendCallNotes,
}: SalesPlaybookPanelProps) {
  const {
    customTalkTracks,
    customObjections,
    addCustomTalkTrack,
    deleteCustomTalkTrack,
    addCustomObjection,
    deleteCustomObjection,
  } = useCRMStore();

  const detectedIndustry = useMemo(
    () => resolvePlaybookIndustry(industry),
    [industry]
  );
  const detectedStage = useMemo(
    () => resolveLeadStage(opportunityStage),
    [opportunityStage]
  );

  const [selectedIndustry, setSelectedIndustry] =
    useState<PlaybookIndustry>(detectedIndustry);
  const [selectedStage, setSelectedStage] =
    useState<LeadStageKey>(detectedStage);
  const [activeTab, setActiveTab] = useState<'tracks' | 'objections'>('tracks');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedObjectionId, setExpandedObjectionId] = useState<string | null>(
    null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [insertedId, setInsertedId] = useState<string | null>(null);

  // Custom script modal/inline drawer
  const [showAddForm, setShowAddForm] = useState(false);
  const [customTitleOrObjection, setCustomTitleOrObjection] = useState('');
  const [customPrimaryBody, setCustomPrimaryBody] = useState('');
  const [customSecondaryBody, setCustomSecondaryBody] = useState('');

  // Keep synced with active call context when prospect changes
  useEffect(() => {
    setSelectedIndustry(detectedIndustry);
  }, [detectedIndustry]);

  useEffect(() => {
    setSelectedStage(detectedStage);
  }, [detectedStage]);

  const personalCtx = useMemo(
    () => ({
      contactName,
      companyName,
      location,
      repName,
      industry: industry || selectedIndustry,
    }),
    [contactName, companyName, location, repName, industry, selectedIndustry]
  );

  const matchingTalkTracks = useMemo(() => {
    const all = [...customTalkTracks, ...BUILTIN_TALK_TRACKS];
    const q = searchQuery.trim().toLowerCase();

    const exact = all.filter(
      (t) =>
        t.industry === selectedIndustry &&
        t.stage === selectedStage &&
        (!q ||
          t.title.toLowerCase().includes(q) ||
          t.opener.toLowerCase().includes(q) ||
          t.valueHook.toLowerCase().includes(q))
    );

    if (exact.length > 0 || q) {
      if (!q) return exact;
      return all.filter(
        (t) =>
          (t.industry === selectedIndustry || t.industry === 'General B2B') &&
          (t.title.toLowerCase().includes(q) ||
            t.opener.toLowerCase().includes(q) ||
            t.valueHook.toLowerCase().includes(q) ||
            t.discoveryQuestions.some((dq) => dq.toLowerCase().includes(q)))
      );
    }

    return all.filter(
      (t) => t.industry === 'General B2B' && t.stage === selectedStage
    );
  }, [customTalkTracks, selectedIndustry, selectedStage, searchQuery]);

  const matchingObjections = useMemo(() => {
    const all = [...customObjections, ...BUILTIN_OBJECTIONS];
    const q = searchQuery.trim().toLowerCase();

    const filtered = all.filter((o) => {
      const industryMatch =
        o.industry === selectedIndustry || o.industry === 'All Industries';
      const stageMatch =
        o.stage === selectedStage || o.stage === 'All Stages';
      if (!q) return industryMatch && stageMatch;
      return (
        o.objection.toLowerCase().includes(q) ||
        o.response.toLowerCase().includes(q) ||
        o.acknowledge.toLowerCase().includes(q)
      );
    });

    // If narrow industry + stage has no specific items, include All-Stage matches for that industry/universal
    if (filtered.length === 0 && !q) {
      return all.filter(
        (o) => o.industry === selectedIndustry || o.industry === 'All Industries'
      );
    }

    return filtered;
  }, [customObjections, selectedIndustry, selectedStage, searchQuery]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleInsertTrack = (id: string, title: string, questions: string[], nextAsk: string) => {
    const formatted = [
      `### Talk Track: ${title} (${selectedStage})`,
      ...questions.map((q) => `- **Q:** ${personalizeScript(q, personalCtx)}\n  - *Notes:* `),
      `- [ ] **Next-Step Ask:** ${personalizeScript(nextAsk, personalCtx)}`,
    ].join('\n');

    onInsertToRiseNotes(formatted);
    setInsertedId(id);
    window.setTimeout(() => setInsertedId(null), 1600);
  };

  const handleLogObjection = (
    id: string,
    objection: string,
    response: string,
    pivot: string
  ) => {
    const pObj = personalizeScript(objection, personalCtx);
    const pResp = personalizeScript(response, personalCtx);
    const pPivot = personalizeScript(pivot, personalCtx);

    onInsertToRiseNotes(
      `### Objection Raised (${selectedStage})\n- **Prospect:** ${pObj}\n- **Rebuttal Used:** ${pResp}\n- [ ] **Pivot Follow-Up:** ${pPivot}`
    );
    onAppendCallNotes(`Objection: ${pObj} -> Rebuttal: ${pPivot}`);
    setInsertedId(id);
    window.setTimeout(() => setInsertedId(null), 1600);
  };

  const handleSaveCustomScript = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitleOrObjection.trim() || !customPrimaryBody.trim()) return;

    if (activeTab === 'tracks') {
      addCustomTalkTrack({
        id: generateId(),
        industry: selectedIndustry,
        stage: selectedStage,
        title: customTitleOrObjection.trim(),
        opener: customPrimaryBody.trim(),
        valueHook:
          customSecondaryBody.trim() ||
          'Custom value proposition tailored for {companyName}.',
        discoveryQuestions: [
          'What is your top priority in {location} this quarter?',
        ],
        nextStepAsk: 'Confirm 15-minute review with {firstName}.',
        isCustom: true,
      });
    } else {
      addCustomObjection({
        id: generateId(),
        industry: selectedIndustry,
        stage: selectedStage,
        objection: customTitleOrObjection.trim(),
        acknowledge: 'Totally fair point, {firstName}.',
        response: customPrimaryBody.trim(),
        pivotQuestion:
          customSecondaryBody.trim() ||
          'Would a quick 10-minute review next week make sense?',
        isCustom: true,
      });
    }

    setCustomTitleOrObjection('');
    setCustomPrimaryBody('');
    setCustomSecondaryBody('');
    setShowAddForm(false);
  };

  const isContextOverridden =
    selectedIndustry !== detectedIndustry || selectedStage !== detectedStage;

  return (
    <section
      aria-label="Sales Talk Tracks & Objection Handling"
      className="rounded-lg border border-border bg-card p-6 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <BookMarked className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">
              Sales Talk Tracks & Objection Handling
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Personalized for{' '}
            <span className="font-medium text-foreground">
              {contactName || 'Prospect'}
            </span>
            {companyName ? ` · ${companyName}` : ''} · Auto-matched to{' '}
            <span className="font-medium text-foreground">{detectedIndustry}</span>{' '}
            ({detectedStage})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isContextOverridden && (
            <button
              type="button"
              onClick={() => {
                setSelectedIndustry(detectedIndustry);
                setSelectedStage(detectedStage);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Sync to Lead</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showAddForm ? 'Close Form' : 'Add Custom Script'}</span>
          </button>
        </div>
      </div>

      {/* Filters Row: Industry, Mode Tabs, Search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Playbook industry"
            value={selectedIndustry}
            onChange={(e) =>
              setSelectedIndustry(e.target.value as PlaybookIndustry)
            }
            className="h-9 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground"
          >
            {PLAYBOOK_INDUSTRIES.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-md bg-muted p-1">
            <button
              type="button"
              onClick={() => setActiveTab('tracks')}
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors whitespace-nowrap',
                activeTab === 'tracks'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <BookMarked className="h-3.5 w-3.5" />
              <span>Talk Tracks ({matchingTalkTracks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('objections')}
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors whitespace-nowrap',
                activeTab === 'objections'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Objections ({matchingObjections.length})</span>
            </button>
          </div>
        </div>

        <div className="relative w-full lg:w-60">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter scripts or objections..."
            className="h-9 w-full rounded-md border border-border bg-background pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground"
          />
        </div>
      </div>

      {/* Lead Stage Categorization Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1">
        {LEAD_STAGES.map((stage) => {
          const isActive = selectedStage === stage;
          const isMatched = detectedStage === stage;
          return (
            <button
              key={stage}
              type="button"
              onClick={() => setSelectedStage(stage)}
              className={cn(
                'flex-1 min-w-[100px] rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap text-center',
                isActive
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {stage}
              {isMatched ? ' · Active' : ''}
            </button>
          );
        })}
      </div>

      {/* Add Custom Script Inline Form */}
      {showAddForm && (
        <form
          onSubmit={handleSaveCustomScript}
          className="rounded-md border border-border bg-muted/25 p-4 space-y-3"
        >
          <p className="text-xs font-semibold text-foreground">
            New Custom {activeTab === 'tracks' ? 'Talk Track' : 'Objection Rebuttal'} ·{' '}
            {selectedIndustry} ({selectedStage})
          </p>
          <input
            type="text"
            required
            value={customTitleOrObjection}
            onChange={(e) => setCustomTitleOrObjection(e.target.value)}
            placeholder={
              activeTab === 'tracks'
                ? 'Script title (e.g., Commercial Dispatch Opener)'
                : 'Prospect objection (e.g., "Call back next quarter")'
            }
            className="h-9 w-full rounded-md border border-border bg-background px-3 text-xs text-foreground"
          />
          <textarea
            rows={2}
            required
            value={customPrimaryBody}
            onChange={(e) => setCustomPrimaryBody(e.target.value)}
            placeholder={
              activeTab === 'tracks'
                ? 'Opener script (supports {firstName}, {companyName}, {location}, {repName})'
                : 'Rebuttal response script...'
            }
            className="w-full rounded-md border border-border bg-background p-2.5 text-xs text-foreground"
          />
          <input
            type="text"
            value={customSecondaryBody}
            onChange={(e) => setCustomSecondaryBody(e.target.value)}
            placeholder={
              activeTab === 'tracks'
                ? 'Value hook (optional)'
                : 'Pivot follow-up question (optional)'
            }
            className="h-9 w-full rounded-md border border-border bg-background px-3 text-xs text-foreground"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="h-8 rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              Save Script
            </button>
          </div>
        </form>
      )}

      {/* Content Area */}
      {activeTab === 'tracks' ? (
        <div className="space-y-4">
          {matchingTalkTracks.map((track) => {
            const pOpener = personalizeScript(track.opener, personalCtx);
            const pHook = personalizeScript(track.valueHook, personalCtx);
            const pAsk = personalizeScript(track.nextStepAsk, personalCtx);
            const fullPlainText = `${pOpener}\n\n${pHook}\n\nDiscovery:\n${track.discoveryQuestions
              .map((q) => `- ${personalizeScript(q, personalCtx)}`)
              .join('\n')}\n\nNext Step: ${pAsk}`;

            return (
              <div
                key={track.id}
                className="rounded-md border border-border bg-background/70 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/70 pb-2.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span className="font-medium text-primary">
                        {track.industry}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{track.stage}</span>
                      {track.isCustom && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Custom Script</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-0.5 text-sm font-semibold text-foreground">
                      {track.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(track.id, fullPlainText)}
                      className="inline-flex h-8 items-center gap-1 rounded border border-border bg-background px-2.5 text-[11px] font-medium text-foreground hover:bg-muted"
                    >
                      {copiedId === track.id ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedId === track.id ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleInsertTrack(
                          track.id,
                          track.title,
                          track.discoveryQuestions,
                          track.nextStepAsk
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded bg-primary px-2.5 text-[11px] font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap"
                    >
                      {insertedId === track.id ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <FilePlus2 className="h-3 w-3" />
                      )}
                      <span>
                        {insertedId === track.id
                          ? 'Added to Notes'
                          : 'Insert into R.I.S.E. Notes'}
                      </span>
                    </button>
                    {track.isCustom && (
                      <button
                        type="button"
                        onClick={() => deleteCustomTalkTrack(track.id)}
                        aria-label={`Delete ${track.title}`}
                        className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-foreground">Opener</p>
                    <p className="mt-0.5 leading-relaxed text-muted-foreground">
                      &ldquo;{pOpener}&rdquo;
                    </p>
                  </div>

                  <div>
                    <p className="font-semibold text-foreground">Value Hook</p>
                    <p className="mt-0.5 leading-relaxed text-muted-foreground">
                      {pHook}
                    </p>
                  </div>

                  <div>
                    <p className="font-semibold text-foreground">
                      R.I.S.E. Discovery Questions
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-muted-foreground">
                      {track.discoveryQuestions.map((q, idx) => (
                        <li key={idx}>{personalizeScript(q, personalCtx)}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded bg-muted/40 px-3 py-2">
                    <span className="font-semibold text-foreground">
                      Next-Step Ask:{' '}
                    </span>
                    <span className="text-foreground">{pAsk}</span>
                  </div>
                </div>
              </div>
            );
          })}
          {matchingTalkTracks.length === 0 && (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No talk tracks match your filter. Clear search or add a custom script.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {matchingObjections.map((obj) => {
            const isOpen = expandedObjectionId === obj.id || matchingObjections.length <= 2;
            const pObj = personalizeScript(obj.objection, personalCtx);
            const pAck = personalizeScript(obj.acknowledge, personalCtx);
            const pResp = personalizeScript(obj.response, personalCtx);
            const pPivot = personalizeScript(obj.pivotQuestion, personalCtx);

            return (
              <div
                key={obj.id}
                className="rounded-md border border-border bg-background/70 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedObjectionId((prev) =>
                      prev === obj.id ? null : obj.id
                    )
                  }
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span className="font-medium text-amber-600 dark:text-amber-400">
                        {obj.industry}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{obj.stage}</span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-foreground">
                      {pObj}
                    </p>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                  )}
                </button>

                {isOpen && (
                  <div className="border-t border-border bg-card/50 px-4 py-3 space-y-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-foreground">
                        1. Acknowledge:{' '}
                      </span>
                      <span className="text-muted-foreground">{pAck}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-foreground">
                        2. Rebuttal:{' '}
                      </span>
                      <span className="text-foreground">{pResp}</span>
                    </div>
                    <div className="rounded bg-muted/40 px-3 py-2">
                      <span className="font-semibold text-foreground">
                        3. Pivot Question:{' '}
                      </span>
                      <span className="text-foreground">{pPivot}</span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              obj.id,
                              `${pAck} ${pResp} ${pPivot}`
                            )
                          }
                          className="inline-flex h-8 items-center gap-1 rounded border border-border bg-background px-2.5 text-[11px] font-medium text-foreground hover:bg-muted"
                        >
                          {copiedId === obj.id ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>
                            {copiedId === obj.id ? 'Copied' : 'Copy Rebuttal'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleLogObjection(
                              obj.id,
                              obj.objection,
                              obj.response,
                              obj.pivotQuestion
                            )
                          }
                          className="inline-flex h-8 items-center gap-1 rounded bg-primary px-2.5 text-[11px] font-medium text-primary-foreground hover:bg-primary/90"
                        >
                          {insertedId === obj.id ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <MessageSquareWarning className="h-3 w-3" />
                          )}
                          <span>
                            {insertedId === obj.id
                              ? 'Logged to Notes'
                              : 'Log Objection to Notes'}
                          </span>
                        </button>
                      </div>

                      {obj.isCustom && (
                        <button
                          type="button"
                          onClick={() => deleteCustomObjection(obj.id)}
                          aria-label="Delete custom objection"
                          className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {matchingObjections.length === 0 && (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No objection scripts match your filter. Clear search or add a custom rebuttal.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
