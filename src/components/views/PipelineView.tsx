import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Columns3,
  Pencil,
  Plus,
  Table2,
  Trash2,
} from 'lucide-react';
import { useCRMStore } from '@/store';
import { Opportunity } from '@/types';
import { pipelineDataSchema } from '@/lib/schemas';
import { cn, formatCurrency, formatDate, generateId } from '@/lib/utils';

const STAGES = ['Discovery', 'Qualified', 'Proposal', 'Negotiation', 'Closed Won'];
const FORECAST_CATEGORIES = ['Pipeline', 'Best Case', 'Commit', 'Closed'];
const STAGE_PROBABILITY: Record<string, number> = {
  Discovery: 0.2,
  Qualified: 0.4,
  Proposal: 0.65,
  Negotiation: 0.85,
  'Closed Won': 1.0,
};

export function PipelineView() {
  const {
    opportunities,
    accounts,
    auth,
    addOpportunity,
    updateOpportunity,
    deleteOpportunity,
  } = useCRMStore();

  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');
  const [forecastFilter, setForecastFilter] = useState('All');
  const [showAddModal, setShowAddModal] = useState(false);

  const [name, setName] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [stage, setStage] = useState('Discovery');
  const [value, setValue] = useState('45000');
  const [closeDate, setCloseDate] = useState('2026-12-18');
  const [forecastCategory, setForecastCategory] = useState('Pipeline');
  const [riskReason, setRiskReason] = useState('');

  const [editingOpp, setEditingOpp] = useState<Opportunity | null>(null);
  const [editName, setEditName] = useState('');
  const [editStage, setEditStage] = useState('Discovery');
  const [editValue, setEditValue] = useState('');
  const [editForecast, setEditForecast] = useState('Pipeline');
  const [editCloseDate, setEditCloseDate] = useState('');
  const [editOwner, setEditOwner] = useState('');
  const [editRiskReason, setEditRiskReason] = useState('');

  const filteredOpps = useMemo(() => {
    return opportunities.filter(
      (opp) =>
        forecastFilter === 'All' || opp.forecastCategory === forecastFilter
    );
  }, [opportunities, forecastFilter]);

  // Validate normalized pipeline rows against pipelineDataSchema
  const validatedPipelineRows = useMemo(() => {
    const candidate = filteredOpps.map((o) => ({
      dealId: o.id,
      account:
        accounts.find((a) => a.id === o.accountId)?.companyName ??
        'Unassigned Account',
      owner: o.owner ?? 'Jesus Valenzuela',
      stage: o.stage,
      value: o.value,
      closeDate: o.closeDate ?? '2026-12-31',
      forecastCategory: o.forecastCategory ?? 'Pipeline',
      lastActivityDate: o.lastActivityDate ?? o.updatedAt.slice(0, 10),
      createdDate: o.createdAt.slice(0, 10),
      movement: o.movement,
      risk: o.riskReason,
    }));
    const parsed = pipelineDataSchema.safeParse(candidate);
    return parsed.success ? parsed.data : candidate;
  }, [filteredOpps, accounts]);

  const totalPipeline = filteredOpps.reduce((s, o) => s + o.value, 0);
  const weightedForecast = filteredOpps.reduce((s, o) => {
    const prob = STAGE_PROBABILITY[o.stage] ?? 0.25;
    return s + o.value * prob;
  }, 0);
  const commitPipeline = filteredOpps
    .filter((o) => o.forecastCategory === 'Commit' || o.stage === 'Closed Won')
    .reduce((s, o) => s + o.value, 0);
  const closedWonOpps = filteredOpps.filter((o) => o.stage === 'Closed Won');
  const winRatePct =
    filteredOpps.length > 0
      ? Math.round((closedWonOpps.length / filteredOpps.length) * 100)
      : 0;
  const avgDealSize =
    filteredOpps.length > 0
      ? Math.round(totalPipeline / filteredOpps.length)
      : 0;

  const handleAddOpportunity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !accountId) return;
    const now = new Date().toISOString();
    addOpportunity({
      id: generateId(),
      accountId,
      owner: auth.user?.name ?? 'Jesus Valenzuela',
      name: name.trim(),
      stage,
      value: Number(value) || 0,
      closeDate,
      forecastCategory,
      lastActivityDate: now.slice(0, 10),
      movement: 'Created in Pipeline module',
      riskReason: riskReason.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    });
    setName('');
    setRiskReason('');
    setShowAddModal(false);
  };

  const openEditModal = (opp: Opportunity) => {
    setEditingOpp(opp);
    setEditName(opp.name);
    setEditStage(opp.stage);
    setEditValue(String(opp.value));
    setEditForecast(opp.forecastCategory ?? 'Pipeline');
    setEditCloseDate(opp.closeDate ?? '2026-12-31');
    setEditOwner(opp.owner ?? auth.user?.name ?? 'Jesus Valenzuela');
    setEditRiskReason(opp.riskReason ?? '');
  };

  const handleSaveEditOpportunity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOpp || !editName.trim()) return;
    updateOpportunity(editingOpp.id, {
      name: editName.trim(),
      stage: editStage,
      value: Number(editValue) || 0,
      forecastCategory: editForecast,
      closeDate: editCloseDate || undefined,
      owner: editOwner.trim() || undefined,
      riskReason: editRiskReason.trim() || undefined,
      lastActivityDate: new Date().toISOString().slice(0, 10),
      movement: `Updated in Pipeline (${editStage})`,
    });
    setEditingOpp(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Pipeline & Forecast
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <span>
              Total Open:{' '}
              <strong className="font-mono text-foreground tabular-nums">
                {formatCurrency(totalPipeline)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Weighted Forecast:{' '}
              <strong className="font-mono text-foreground tabular-nums">
                {formatCurrency(Math.round(weightedForecast))}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap',
                viewMode === 'board'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Columns3 className="h-3.5 w-3.5" />
              <span>Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap',
                viewMode === 'table'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Deal</span>
          </button>
        </div>
      </div>

      {/* 4-Card Forecast Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <span className="text-xs text-muted-foreground">Weighted Forecast</span>
          <p className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums">
            {formatCurrency(Math.round(weightedForecast))}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Probability-adjusted across stages
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <span className="text-xs text-muted-foreground">Commit + Closed</span>
          <p className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums">
            {formatCurrency(commitPipeline)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            High-confidence revenue
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <span className="text-xs text-muted-foreground">Average Deal Size</span>
          <p className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums">
            {formatCurrency(avgDealSize)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Across {filteredOpps.length} active deals
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <span className="text-xs text-muted-foreground">Closed-Won Share</span>
          <p className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums">
            {winRatePct}%
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {closedWonOpps.length} deals won in scope
          </p>
        </div>
      </div>

      {/* Forecast Filter */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1 w-fit">
        {['All', ...FORECAST_CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setForecastFilter(cat)}
            className={cn(
              'rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap',
              forecastFilter === cat
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {viewMode === 'board' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {STAGES.map((stageName) => {
            const stageOpps = filteredOpps.filter((o) => o.stage === stageName);
            const stageTotal = stageOpps.reduce((s, o) => s + o.value, 0);
            const stagePct = Math.round((STAGE_PROBABILITY[stageName] ?? 0.25) * 100);
            return (
              <div
                key={stageName}
                className="flex flex-col rounded-lg border border-border bg-muted/25 p-3"
              >
                <div className="flex items-center justify-between border-b border-border pb-2.5">
                  <div>
                    <span className="text-xs font-semibold text-foreground">
                      {stageName}
                    </span>
                    <span className="ml-1.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                      {stagePct}%
                    </span>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {formatCurrency(stageTotal)}
                  </span>
                </div>

                <div className="mt-3 space-y-3">
                  {stageOpps.map((opp) => {
                    const acc = accounts.find((a) => a.id === opp.accountId);
                    const weightedVal = Math.round(
                      opp.value * (STAGE_PROBABILITY[opp.stage] ?? 0.25)
                    );
                    return (
                      <div
                        key={opp.id}
                        className="rounded-md border border-border bg-card p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground truncate">
                              {acc?.companyName ?? 'Account'}
                            </p>
                            <h3 className="text-sm font-medium text-foreground leading-snug">
                              {opp.name}
                            </h3>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditModal(opp)}
                              title="Edit Opportunity"
                              className="text-muted-foreground hover:text-foreground"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteOpportunity(opp.id)}
                              title="Delete Opportunity"
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                          <span className="font-semibold text-foreground">
                            {formatCurrency(opp.value)}
                          </span>
                          <span className="text-muted-foreground">
                            Wt {formatCurrency(weightedVal)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span>{opp.forecastCategory ?? 'Pipeline'}</span>
                          <span className="font-mono tabular-nums">
                            {opp.closeDate ? formatDate(opp.closeDate) : 'TBD'}
                          </span>
                        </div>

                        {opp.riskReason && (
                          <div className="flex items-start gap-1.5 text-xs text-amber-600 dark:text-amber-400">
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{opp.riskReason}</span>
                          </div>
                        )}

                        <div className="border-t border-border pt-2">
                          <select
                            aria-label={`Move ${opp.name} stage`}
                            value={opp.stage}
                            onChange={(e) =>
                              updateOpportunity(opp.id, {
                                stage: e.target.value,
                                movement: `Moved to ${e.target.value}`,
                                lastActivityDate: new Date()
                                  .toISOString()
                                  .slice(0, 10),
                              })
                            }
                            className="h-7 w-full rounded border border-border bg-background px-2 text-xs text-foreground"
                          >
                            {STAGES.map((s) => (
                              <option key={s} value={s}>
                                Stage: {s}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                  {stageOpps.length === 0 && (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      No deals in {stageName}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Account</th>
                  <th className="px-4 py-2.5 font-medium">Stage</th>
                  <th className="px-4 py-2.5 font-medium">Forecast</th>
                  <th className="px-4 py-2.5 font-medium">Owner</th>
                  <th className="px-4 py-2.5 font-medium text-right">Value</th>
                  <th className="px-4 py-2.5 font-medium text-right">Weighted</th>
                  <th className="px-4 py-2.5 font-medium text-right">Close Date</th>
                  <th className="px-4 py-2.5 font-medium">Risk / Movement</th>
                  <th className="px-4 py-2.5 font-medium text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {validatedPipelineRows.map((row) => {
                  const fullOpp = opportunities.find((o) => o.id === row.dealId);
                  const weighted = Math.round(
                    row.value * (STAGE_PROBABILITY[row.stage] ?? 0.25)
                  );
                  return (
                    <tr key={row.dealId} className="h-11 hover:bg-muted/30">
                      <td className="px-4 py-2 font-medium text-foreground">
                        {row.account}
                      </td>
                      <td className="px-4 py-2 text-xs text-foreground">
                        {row.stage}
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {row.forecastCategory}
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {row.owner}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                        {formatCurrency(row.value)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {formatCurrency(weighted)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {formatDate(row.closeDate)}
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {row.risk || row.movement || '—'}
                      </td>
                      <td className="px-4 py-2 text-right">
                        {fullOpp && (
                          <button
                            type="button"
                            onClick={() => openEditModal(fullOpp)}
                            aria-label={`Edit ${fullOpp.name}`}
                            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Opportunity Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              Create Pipeline Opportunity
            </h2>
            <form onSubmit={handleAddOpportunity} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  Opportunity Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Summit HVAC — Q2 Expansion Pod"
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  Account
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium">Stage</label>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  >
                    {STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    Deal Value ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    Forecast Category
                  </label>
                  <select
                    value={forecastCategory}
                    onChange={(e) => setForecastCategory(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  >
                    {FORECAST_CATEGORIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    Target Close Date
                  </label>
                  <input
                    type="date"
                    value={closeDate}
                    onChange={(e) => setCloseDate(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  Risk Reason (Optional)
                </label>
                <input
                  type="text"
                  value={riskReason}
                  onChange={(e) => setRiskReason(e.target.value)}
                  placeholder="e.g., Waiting on legal review"
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-9 rounded-md border border-border px-4 text-xs font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Create Deal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Opportunity Modal */}
      {editingOpp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              Edit Pipeline Deal
            </h2>
            <form onSubmit={handleSaveEditOpportunity} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  Opportunity Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium">Stage</label>
                  <select
                    value={editStage}
                    onChange={(e) => setEditStage(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  >
                    {STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    Deal Value ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    Forecast Category
                  </label>
                  <select
                    value={editForecast}
                    onChange={(e) => setEditForecast(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  >
                    {FORECAST_CATEGORIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    Close Date
                  </label>
                  <input
                    type="date"
                    value={editCloseDate}
                    onChange={(e) => setEditCloseDate(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium">Owner</label>
                  <input
                    type="text"
                    value={editOwner}
                    onChange={(e) => setEditOwner(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium">
                    Risk Reason
                  </label>
                  <input
                    type="text"
                    value={editRiskReason}
                    onChange={(e) => setEditRiskReason(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingOpp(null)}
                  className="h-9 rounded-md border border-border px-4 text-xs font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

