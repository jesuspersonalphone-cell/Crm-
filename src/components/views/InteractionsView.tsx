import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useCRMStore } from '@/store';
import { salesInteractionSchema } from '@/lib/schemas';
import { downloadExportFile } from '@/lib/crm-generators';
import { cn, formatDateTime } from '@/lib/utils';
import { SalesInteractionRecord } from '@/types';

export function InteractionsView() {
  const { salesInteractions, addSalesInteraction, deleteSalesInteraction, auth } =
    useCRMStore();

  const [search, setSearch] = useState('');
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Form state aligned with SalesInteractionRecord
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactRole, setContactRole] = useState('');
  const [campaign, setCampaign] = useState('Q4 Outbound Sprint');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [industry, setIndustry] = useState('Commercial HVAC');
  const [typeOfService, setTypeOfService] = useState('');
  const [serviceCalls, setServiceCalls] = useState('');
  const [headcount, setHeadcount] = useState('');
  const [location, setLocation] = useState('');
  const [painPoint, setPainPoint] = useState('');
  const [system, setSystem] = useState('');
  const [internalCommunicationChannel, setInternalCommunicationChannel] =
    useState('');
  const [activelyHiring, setActivelyHiring] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [interactionCount, setInteractionCount] = useState('1');
  const [outcome, setOutcome] = useState('Discovery Scheduled');
  const [interactionNotes, setInteractionNotes] = useState('');

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return salesInteractions
      .map((record, index) => ({ record, index }))
      .filter(({ record }) => {
        if (!q) return true;
        return (
          record.companyName.toLowerCase().includes(q) ||
          record.contactName.toLowerCase().includes(q) ||
          (record.campaign ?? '').toLowerCase().includes(q) ||
          record.outcome.toLowerCase().includes(q) ||
          (record.painPoint ?? '').toLowerCase().includes(q)
        );
      });
  }, [salesInteractions, search]);

  const activeEntry =
    filteredRecords.find((r) => r.index === selectedIdx) ?? filteredRecords[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const nowIso = new Date().toISOString();
    const candidate = {
      interactionCount: Number(interactionCount) || 1,
      interactionNotes: interactionNotes.trim(),
      campaign: campaign.trim() || null,
      dateTime: nowIso,
      companyName: companyName.trim(),
      contactName: contactName.trim(),
      isOwner,
      painPoint: painPoint.trim() || null,
      contactRole: contactRole.trim() || null,
      industry: industry.trim() || null,
      typeOfService: typeOfService.trim() || null,
      serviceCalls: serviceCalls ? Number(serviceCalls) : null,
      headcount: headcount ? Number(headcount) : null,
      location: location.trim() || null,
      internalCommunicationChannel:
        internalCommunicationChannel.trim() || null,
      activelyHiring,
      system: system.trim() || null,
      verifiedBy: auth.user?.name ?? 'Jesus Valenzuela',
      lastContact: nowIso,
      stepsTaken: ['Outbound Call', outcome.trim()],
      outcome: outcome.trim(),
      phone: phone.trim() || null,
      email: email.trim() || null,
    };

    const result = salesInteractionSchema.safeParse(candidate);
    if (!result.success) {
      setFormError(result.error.issues[0]?.message ?? 'Validation failed');
      return;
    }

    addSalesInteraction(result.data as SalesInteractionRecord);
    setSelectedIdx(0);
    setCompanyName('');
    setContactName('');
    setContactRole('');
    setPhone('');
    setEmail('');
    setPainPoint('');
    setInteractionNotes('');
    setShowCreateModal(false);
  };

  const handleExportCsv = () => {
    const headers = [
      'Company',
      'Contact',
      'Role',
      'Owner',
      'Campaign',
      'Outcome',
      'Touches',
      'Phone',
      'Email',
      'PainPoint',
      'System',
      'DateTime',
    ];
    const rows = salesInteractions.map((r) =>
      [
        r.companyName,
        r.contactName,
        r.contactRole ?? '',
        r.isOwner ? 'Yes' : 'No',
        r.campaign ?? '',
        r.outcome,
        r.interactionCount.toString(),
        r.phone ?? '',
        r.email ?? '',
        (r.painPoint ?? '').replace(/"/g, '""'),
        r.system ?? '',
        r.dateTime,
      ]
        .map((v) => `"${v}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    downloadExportFile(
      'aplus-sales-interactions.csv',
      'csv',
      csv,
      'interactions',
      auth.user?.id ?? 'demo-user'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Outbound Sales Interactions
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Schema-validated SDR call intelligence capturing pain points, dispatch systems, and hiring signals.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowCreateModal(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Log Interaction</span>
          </button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by company, contact, campaign, or pain point..."
          className="h-9 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Table */}
        <div className="overflow-hidden rounded-lg border border-border bg-card lg:col-span-7">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Account & Contact</th>
                  <th className="px-4 py-2.5 font-medium">Campaign</th>
                  <th className="px-4 py-2.5 font-medium">Outcome</th>
                  <th className="px-4 py-2.5 font-medium text-right">Touches</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRecords.map(({ record, index }) => {
                  const isSelected = activeEntry?.index === index;
                  return (
                    <tr
                      key={`${record.companyName}-${record.dateTime}-${index}`}
                      onClick={() => setSelectedIdx(index)}
                      className={cn(
                        'h-12 cursor-pointer transition-colors',
                        isSelected ? 'bg-muted/70' : 'hover:bg-muted/30'
                      )}
                    >
                      <td className="px-4 py-2">
                        <div className="font-medium text-foreground">
                          {record.companyName}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {record.contactName}
                          {record.contactRole ? ` · ${record.contactRole}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {record.campaign || 'Direct Outbound'}
                      </td>
                      <td className="px-4 py-2 text-xs font-medium text-foreground">
                        {record.outcome}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs text-foreground tabular-nums">
                        {record.interactionCount}
                      </td>
                    </tr>
                  );
                })}
                {filteredRecords.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-10 text-center text-sm text-muted-foreground"
                    >
                      No interaction records match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detail Inspector */}
        <div className="rounded-lg border border-border bg-card p-6 lg:col-span-5">
          {activeEntry ? (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-2 border-b border-border pb-4">
                <div>
                  <p className="text-xs text-muted-foreground">
                    {activeEntry.record.campaign || 'Outbound Campaign'} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatDateTime(activeEntry.record.dateTime)}
                    </span>
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-foreground">
                    {activeEntry.record.companyName}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {activeEntry.record.contactName}
                    {activeEntry.record.isOwner ? ' (Owner)' : ''} ·{' '}
                    {activeEntry.record.contactRole || 'Stakeholder'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => deleteSalesInteraction(activeEntry.index)}
                  title="Delete interaction record"
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-muted-foreground">Outcome</span>
                  <p className="mt-0.5 font-medium text-foreground">
                    {activeEntry.record.outcome}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Verified By</span>
                  <p className="mt-0.5 font-medium text-foreground">
                    {activeEntry.record.verifiedBy || '—'}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Phone</span>
                  <p className="mt-0.5 font-mono text-foreground tabular-nums">
                    {activeEntry.record.phone || '—'}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Email</span>
                  <p className="mt-0.5 truncate text-foreground">
                    {activeEntry.record.email || '—'}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Primary System</span>
                  <p className="mt-0.5 text-foreground">
                    {activeEntry.record.system || '—'}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Internal Channel</span>
                  <p className="mt-0.5 text-foreground">
                    {activeEntry.record.internalCommunicationChannel || '—'}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Monthly Service Calls</span>
                  <p className="mt-0.5 font-mono text-foreground tabular-nums">
                    {activeEntry.record.serviceCalls ?? '—'}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Actively Hiring</span>
                  <p className="mt-0.5 text-foreground">
                    {activeEntry.record.activelyHiring ? 'Yes' : 'No'}
                  </p>
                </div>
              </div>

              {activeEntry.record.painPoint && (
                <div className="border-t border-border pt-4">
                  <h3 className="text-xs font-semibold text-foreground">
                    Identified Pain Point
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {activeEntry.record.painPoint}
                  </p>
                </div>
              )}

              <div className="border-t border-border pt-4">
                <h3 className="text-xs font-semibold text-foreground">
                  Interaction Notes
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {activeEntry.record.interactionNotes || 'No notes recorded.'}
                </p>
              </div>

              {activeEntry.record.stepsTaken &&
                activeEntry.record.stepsTaken.length > 0 && (
                  <div className="border-t border-border pt-4">
                    <h3 className="text-xs font-semibold text-foreground">
                      Steps Taken
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {activeEntry.record.stepsTaken.join(' → ')}
                    </p>
                  </div>
                )}
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-muted-foreground">
              Select a record to inspect full SDR intelligence fields.
            </p>
          )}
        </div>
      </div>

      {/* Create Sales Interaction Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              Log Outbound Sales Interaction
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Enforces Zod schema validation (requires company, contact, outcome, and phone or email).
            </p>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Company Name *</label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Contact Name *</label>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(555) 123-4567"
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Contact Role</label>
                  <input
                    type="text"
                    value={contactRole}
                    onChange={(e) => setContactRole(e.target.value)}
                    placeholder="VP Operations"
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Campaign</label>
                  <input
                    type="text"
                    value={campaign}
                    onChange={(e) => setCampaign(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Industry</label>
                  <input
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Type of Service</label>
                  <input
                    type="text"
                    value={typeOfService}
                    onChange={(e) => setTypeOfService(e.target.value)}
                    placeholder="Commercial HVAC PM"
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">System / Software</label>
                  <input
                    type="text"
                    value={system}
                    onChange={(e) => setSystem(e.target.value)}
                    placeholder="ServiceTitan / HubSpot"
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Internal Channel</label>
                  <input
                    type="text"
                    value={internalCommunicationChannel}
                    onChange={(e) => setInternalCommunicationChannel(e.target.value)}
                    placeholder="Slack / Microsoft Teams"
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Monthly Service Calls</label>
                  <input
                    type="number"
                    min={0}
                    value={serviceCalls}
                    onChange={(e) => setServiceCalls(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Headcount & Location</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      value={headcount}
                      onChange={(e) => setHeadcount(e.target.value)}
                      placeholder="Staff"
                      className="h-9 w-24 rounded-md border border-border bg-background px-3 text-sm"
                    />
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="City, ST"
                      className="h-9 flex-1 rounded-md border border-border bg-background px-3 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Interaction Count *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={interactionCount}
                    onChange={(e) => setInteractionCount(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Outcome *</label>
                  <input
                    type="text"
                    required
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Identified Pain Point</label>
                <input
                  type="text"
                  value={painPoint}
                  onChange={(e) => setPainPoint(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Interaction Notes</label>
                <textarea
                  rows={3}
                  value={interactionNotes}
                  onChange={(e) => setInteractionNotes(e.target.value)}
                  className="w-full rounded-md border border-border bg-background p-3 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-6 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isOwner}
                    onChange={(e) => setIsOwner(e.target.checked)}
                  />
                  <span>Is Business Owner</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activelyHiring}
                    onChange={(e) => setActivelyHiring(e.target.checked)}
                  />
                  <span>Actively Hiring</span>
                </label>
              </div>

              {formError && (
                <p className="flex items-center gap-1.5 text-xs text-destructive">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>{formError}</span>
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="h-9 rounded-md border border-border px-4 text-xs font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Validate & Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
