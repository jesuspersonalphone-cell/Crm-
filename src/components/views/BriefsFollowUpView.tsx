import { useMemo, useState } from 'react';
import { Check, Copy, Mail, Printer, Send } from 'lucide-react';
import { useCRMStore } from '@/store';
import {
  generateAccountBrief,
  generateFollowUpEmail,
} from '@/lib/crm-generators';
import { cn, formatCurrency, formatDate, generateId } from '@/lib/utils';

export function BriefsFollowUpView() {
  const {
    accounts,
    contacts,
    opportunities,
    activities,
    auth,
    addActivity,
  } = useCRMStore();

  const [tab, setTab] = useState<'brief' | 'followup'>('brief');
  const [selectedAccountId, setSelectedAccountId] = useState(
    accounts[0]?.id ?? ''
  );
  const [tone, setTone] = useState<'consultative' | 'executive' | 'warm'>(
    'consultative'
  );
  const [customContext, setCustomContext] = useState(
    'Expanding dedicated outbound appointment setting to eliminate estimator cold-call bottlenecks and lock 12+ qualified commercial meetings/month.'
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [loggedFeedback, setLoggedFeedback] = useState(false);

  const selectedAccount =
    accounts.find((a) => a.id === selectedAccountId) ?? accounts[0];
  const accContacts = contacts.filter((c) => c.accountId === selectedAccount?.id);
  const accOpps = opportunities.filter((o) => o.accountId === selectedAccount?.id);
  const accActivities = activities.filter(
    (a) => a.accountId === selectedAccount?.id
  );

  const brief = useMemo(() => {
    if (!selectedAccount) return null;
    return generateAccountBrief(
      { accountName: selectedAccount.companyName },
      selectedAccount,
      accContacts,
      accOpps,
      accActivities
    );
  }, [selectedAccount, accContacts, accOpps, accActivities]);

  const primaryContact = accContacts[0];
  const generatedEmail = useMemo(() => {
    return generateFollowUpEmail({
      context: customContext,
      recipientName: primaryContact?.name,
      recipientCompany: selectedAccount?.companyName,
      senderName: auth.user?.name ?? 'Jesus Valenzuela',
      tone,
    });
  }, [customContext, primaryContact, selectedAccount, auth.user, tone]);

  const [subjectDraft, setSubjectDraft] = useState('');
  const [bodyDraft, setBodyDraft] = useState('');

  const activeSubject = subjectDraft || generatedEmail.subject;
  const activeBody = bodyDraft || generatedEmail.body;

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleLogEmailActivity = () => {
    if (!selectedAccount) return;
    const now = new Date().toISOString();
    addActivity({
      id: generateId(),
      accountId: selectedAccount.id,
      opportunityId: accOpps[0]?.id,
      type: 'Follow-Up Email',
      date: now,
      owner: auth.user?.name ?? 'Jesus Valenzuela',
      notes: `Subject: ${activeSubject}`,
      outcome: `Prepared ${tone} follow-up for ${primaryContact?.name ?? selectedAccount.companyName}`,
      createdAt: now,
    });
    setLoggedFeedback(true);
    window.setTimeout(() => setLoggedFeedback(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Account Briefs & Follow-Up Composer
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Synthesize verified stakeholder intelligence and draft tone-calibrated follow-ups.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            aria-label="Select target account"
            value={selectedAccount?.id ?? ''}
            onChange={(e) => {
              setSelectedAccountId(e.target.value);
              setSubjectDraft('');
              setBodyDraft('');
            }}
            className="h-9 rounded-md border border-border bg-background px-3 text-sm"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.companyName}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setTab('brief')}
              className={cn(
                'rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap',
                tab === 'brief'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Account Brief
            </button>
            <button
              type="button"
              onClick={() => setTab('followup')}
              className={cn(
                'rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap',
                tab === 'followup'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Follow-Up Email
            </button>
          </div>
        </div>
      </div>

      {tab === 'brief' && brief && selectedAccount && (
        <div className="rounded-lg border border-border bg-card p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
            <div>
              <h2 className="text-xl font-semibold text-foreground">
                {selectedAccount.companyName} — Pre-Call Account Brief
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {brief.companyOverview.industry ?? 'Industry N/A'} ·{' '}
                {brief.companyOverview.companySize ?? 'Size N/A'} ·{' '}
                {brief.companyOverview.context}
              </p>
            </div>
            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Brief</span>
              </button>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-muted-foreground">
            {brief.companyOverview.description}
          </p>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Stakeholders */}
            <div>
              <h3 className="text-xs font-semibold text-foreground">
                Stakeholder Coverage & Data Integrity
              </h3>
              <div className="mt-3 divide-y divide-border">
                {brief.stakeholders.map((st, idx) => (
                  <div key={idx} className="py-3 first:pt-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {st.name}
                      </span>
                      <span
                        className={cn(
                          'text-xs font-medium capitalize',
                          st.integrity === 'confirmed'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : st.integrity === 'inferred'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-destructive'
                        )}
                      >
                        {st.integrity}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {st.role ?? 'Role unmapped'} ·{' '}
                      {st.relationship ?? 'Relationship unverified'}
                    </p>
                    {st.notes && (
                      <p className="mt-1 text-xs text-muted-foreground">{st.notes}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Deal Stage & Open Risks */}
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-foreground">
                  Deal Posture
                </h3>
                <div className="mt-2 grid grid-cols-2 gap-3 rounded-md border border-border bg-muted/20 p-4 text-xs">
                  <div>
                    <span className="text-muted-foreground">Stage</span>
                    <p className="mt-0.5 font-medium text-foreground">
                      {brief.dealStage.stage ?? 'Pre-Pipeline'}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Estimated Value</span>
                    <p className="mt-0.5 font-mono font-semibold text-foreground tabular-nums">
                      {brief.dealStage.value != null
                        ? formatCurrency(brief.dealStage.value)
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Target Close</span>
                    <p className="mt-0.5 font-mono text-foreground tabular-nums">
                      {brief.dealStage.closeDate
                        ? formatDate(brief.dealStage.closeDate)
                        : 'TBD'}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Forecast</span>
                    <p className="mt-0.5 font-medium text-foreground">
                      {brief.dealStage.forecastCategory ?? 'Unassigned'}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-foreground">
                  Open Execution Risks
                </h3>
                <div className="mt-2 space-y-2">
                  {brief.openRisks.map((risk, idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between gap-3 rounded-md border border-border px-3 py-2.5 text-xs"
                    >
                      <span className="text-foreground">{risk.description}</span>
                      <span
                        className={cn(
                          'shrink-0 font-medium capitalize',
                          risk.severity === 'high'
                            ? 'text-destructive'
                            : 'text-amber-600 dark:text-amber-400'
                        )}
                      >
                        {risk.severity}
                      </span>
                    </div>
                  ))}
                  {brief.openRisks.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      No active deal risks flagged.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'followup' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-lg border border-border bg-card p-6 space-y-4 lg:col-span-5">
            <h2 className="text-sm font-semibold text-foreground">
              Email Calibration Controls
            </h2>

            <div>
              <label className="mb-1.5 block text-xs font-medium">
                Recipient
              </label>
              <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-xs">
                <p className="font-medium text-foreground">
                  {primaryContact?.name ?? 'Primary Stakeholder'}
                </p>
                <p className="text-muted-foreground">
                  {primaryContact?.email ?? 'No email on file'}
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium">Tone</label>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
                {(['consultative', 'executive', 'warm'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTone(t);
                      setSubjectDraft('');
                      setBodyDraft('');
                    }}
                    className={cn(
                      'rounded-md py-1.5 text-xs font-medium capitalize',
                      tone === t
                        ? 'bg-card text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium">
                Call / Discovery Context
              </label>
              <textarea
                rows={5}
                value={customContext}
                onChange={(e) => {
                  setCustomContext(e.target.value);
                  setSubjectDraft('');
                  setBodyDraft('');
                }}
                className="w-full rounded-md border border-border bg-background p-3 text-sm"
              />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-6 space-y-4 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold text-foreground">
                  Draft Output
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyText('email', `Subject: ${activeSubject}\n\n${activeBody}`)
                  }
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                >
                  {copiedKey === 'email' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedKey === 'email' ? 'Copied' : 'Copy Email'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogEmailActivity}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{loggedFeedback ? 'Logged to CRM' : 'Log Activity'}</span>
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Subject Line
              </label>
              <input
                type="text"
                value={activeSubject}
                onChange={(e) => setSubjectDraft(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm font-medium"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Body
              </label>
              <textarea
                rows={12}
                value={activeBody}
                onChange={(e) => setBodyDraft(e.target.value)}
                className="w-full rounded-md border border-border bg-background p-3 text-sm leading-relaxed"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
