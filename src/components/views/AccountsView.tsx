import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Download,
  Mail,
  MapPin,
  Pencil,
  Phone,
  PhoneCall,
  PhoneOff,
  Plus,
  Search,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCRMStore } from '@/store';
import { Contact } from '@/types';
import { downloadExportFile } from '@/lib/crm-generators';
import { cn, formatCurrency, formatDate, formatDateTime, generateId } from '@/lib/utils';
import { MarkdownPreview } from '@/components/ui/RiseMarkdownEditor';

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function escapeCsvCell(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function AccountsView() {
  const {
    accounts,
    contacts,
    opportunities,
    activities,
    calls,
    accountRiseNotes,
    auth,
    settings,
    focusedAccountId,
    setFocusedAccountId,
    addAccount,
    updateAccount,
    deleteAccount,
    addContact,
    updateContact,
    deleteContact,
    updateAccountRiseNote,
    deleteAccountRiseNote,
    addDialerQueue,
    setActiveModule,
  } = useCRMStore();

  const [search, setSearch] = useState('');
  const [industryFilter, setIndustryFilter] = useState('All');
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    focusedAccountId || accounts[0]?.id || ''
  );

  useEffect(() => {
    if (focusedAccountId && accounts.some((a) => a.id === focusedAccountId)) {
      setSelectedAccountId(focusedAccountId);
      setFocusedAccountId(null);
    }
  }, [focusedAccountId, accounts, setFocusedAccountId]);

  const [showAddAccount, setShowAddAccount] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('Commercial HVAC');
  const [location, setLocation] = useState('');
  const [headcount, setHeadcount] = useState('');
  const [overview, setOverview] = useState('');

  const [editingAccount, setEditingAccount] = useState(false);
  const [editCompanyName, setEditCompanyName] = useState('');
  const [editIndustry, setEditIndustry] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editHeadcount, setEditHeadcount] = useState('');
  const [editOverview, setEditOverview] = useState('');

  const [showAddContact, setShowAddContact] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactTitle, setContactTitle] = useState('');
  const [contactRole, setContactRole] = useState('Decision Maker');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactIsOwner, setContactIsOwner] = useState(false);

  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [editConName, setEditConName] = useState('');
  const [editConTitle, setEditConTitle] = useState('');
  const [editConRole, setEditConRole] = useState('Decision Maker');
  const [editConPhone, setEditConPhone] = useState('');
  const [editConEmail, setEditConEmail] = useState('');
  const [editConIsOwner, setEditConIsOwner] = useState(false);

  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState(
    'Company,Industry,Location,Headcount,Contact Name,Title,Role,Phone,Email,DNC\nApex Commercial Roofing,Commercial Construction,"Columbus, OH",78,Rachel Navarro,VP Operations,Decision Maker,+1 (614) 555-0148,rachel@apexroofingoh.com,false\nBeacon Fleet Services,Fleet & Logistics,"Nashville, TN",110,Derek Holt,Fleet Director,Decision Maker,+1 (615) 555-0193,dholt@beaconfleet.com,false'
  );
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const industries = useMemo(() => {
    const set = new Set(
      accounts.map((a) => a.industry).filter((i): i is string => Boolean(i))
    );
    return ['All', ...Array.from(set)];
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    return accounts.filter((acc) => {
      const matchesIndustry =
        industryFilter === 'All' || acc.industry === industryFilter;
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        acc.companyName.toLowerCase().includes(q) ||
        (acc.location ?? '').toLowerCase().includes(q) ||
        (acc.industry ?? '').toLowerCase().includes(q);
      return matchesIndustry && matchesQuery;
    });
  }, [accounts, industryFilter, search]);

  const selectedAccount =
    accounts.find((a) => a.id === selectedAccountId) ?? filteredAccounts[0];
  const accountContacts = contacts.filter(
    (c) => c.accountId === selectedAccount?.id
  );
  const accountOpps = opportunities.filter(
    (o) => o.accountId === selectedAccount?.id
  );
  const accountNotes = accountRiseNotes.filter(
    (n) => n.accountId === selectedAccount?.id
  );
  const accountTimeline = useMemo(() => {
    if (!selectedAccount) return [];
    const actEvents = activities
      .filter((a) => a.accountId === selectedAccount.id)
      .map((a) => ({
        id: `act-${a.id}`,
        kind: a.type,
        summary: a.outcome || a.notes || 'CRM activity logged',
        owner: a.owner,
        timestamp: a.date,
      }));
    const callEvents = calls
      .filter((c) => c.accountId === selectedAccount.id)
      .map((c) => ({
        id: `call-${c.id}`,
        kind: `Call · ${c.disposition}`,
        summary: c.outcome || c.notes || 'Outbound call completed',
        owner: c.rep,
        timestamp: c.startedAt,
      }));
    return [...callEvents, ...actEvents]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 8);
  }, [activities, calls, selectedAccount]);

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) return;
    const now = new Date().toISOString();
    const id = generateId();
    addAccount({
      id,
      organizationId: 'org-aplus-outbound',
      companyName: companyName.trim(),
      industry: industry.trim() || undefined,
      headcount: headcount ? Number(headcount) : null,
      companySize: headcount ? `${headcount} employees` : undefined,
      location: location.trim() || null,
      overview: overview.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    });
    setSelectedAccountId(id);
    setCompanyName('');
    setLocation('');
    setHeadcount('');
    setOverview('');
    setShowAddAccount(false);
  };

  const openEditAccount = () => {
    if (!selectedAccount) return;
    setEditCompanyName(selectedAccount.companyName);
    setEditIndustry(selectedAccount.industry ?? '');
    setEditLocation(selectedAccount.location ?? '');
    setEditHeadcount(selectedAccount.headcount ? String(selectedAccount.headcount) : '');
    setEditOverview(selectedAccount.overview ?? '');
    setEditingAccount(true);
  };

  const handleSaveAccountEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount || !editCompanyName.trim()) return;
    const parsedHeadcount = editHeadcount.trim() ? Number(editHeadcount) : null;
    updateAccount(selectedAccount.id, {
      companyName: editCompanyName.trim(),
      industry: editIndustry.trim() || undefined,
      location: editLocation.trim() || null,
      headcount: Number.isFinite(parsedHeadcount) ? parsedHeadcount : null,
      companySize: parsedHeadcount ? `${parsedHeadcount} employees` : undefined,
      overview: editOverview.trim() || undefined,
    });
    setEditingAccount(false);
    setStatusBanner(`Updated account profile for ${editCompanyName.trim()}.`);
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount || !contactName.trim()) return;
    const now = new Date().toISOString();
    addContact({
      id: generateId(),
      accountId: selectedAccount.id,
      name: contactName.trim(),
      title: contactTitle.trim() || undefined,
      role: contactRole,
      isOwner: contactIsOwner,
      phone: contactPhone.trim() || undefined,
      email: contactEmail.trim() || undefined,
      doNotCall: false,
      consentStatus: 'Verified Direct',
      createdAt: now,
      updatedAt: now,
    });
    setContactName('');
    setContactTitle('');
    setContactPhone('');
    setContactEmail('');
    setContactIsOwner(false);
    setShowAddContact(false);
  };

  const openEditContact = (c: Contact) => {
    setEditingContact(c);
    setEditConName(c.name);
    setEditConTitle(c.title ?? '');
    setEditConRole(c.role ?? 'Decision Maker');
    setEditConPhone(c.phone ?? '');
    setEditConEmail(c.email ?? '');
    setEditConIsOwner(Boolean(c.isOwner));
  };

  const handleSaveContactEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContact || !editConName.trim()) return;
    updateContact(editingContact.id, {
      name: editConName.trim(),
      title: editConTitle.trim() || undefined,
      role: editConRole,
      phone: editConPhone.trim() || undefined,
      email: editConEmail.trim() || undefined,
      isOwner: editConIsOwner,
    });
    setEditingContact(null);
    setStatusBanner(`Updated contact ${editConName.trim()}.`);
  };

  const handleExportCsv = () => {
    const headers = [
      'Company',
      'Industry',
      'Location',
      'Headcount',
      'Contact Name',
      'Title',
      'Role',
      'Phone',
      'Email',
      'DNC',
    ];
    const rows: string[] = [headers.join(',')];

    accounts.forEach((acc) => {
      const accContacts = contacts.filter((c) => c.accountId === acc.id);
      if (accContacts.length === 0) {
        rows.push(
          [
            acc.companyName,
            acc.industry ?? '',
            acc.location ?? '',
            acc.headcount ? String(acc.headcount) : '',
            '',
            '',
            '',
            '',
            '',
            'false',
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      } else {
        accContacts.forEach((con) => {
          rows.push(
            [
              acc.companyName,
              acc.industry ?? '',
              acc.location ?? '',
              acc.headcount ? String(acc.headcount) : '',
              con.name,
              con.title ?? '',
              con.role ?? '',
              con.phone ?? '',
              con.email ?? '',
              con.doNotCall ? 'true' : 'false',
            ]
              .map(escapeCsvCell)
              .join(',')
          );
        });
      }
    });

    downloadExportFile(
      `aplus-accounts-contacts-${new Date().toISOString().slice(0, 10)}.csv`,
      'csv',
      rows.join('\n'),
      'accounts',
      auth.user?.id ?? 'demo-user-001'
    );
    setStatusBanner(`Exported ${accounts.length} accounts and ${contacts.length} contacts to CSV.`);
  };

  const handleImportCsv = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const firstCols = parseCsvLine(lines[0]).map((c) => c.toLowerCase());
    const startIdx =
      firstCols.some((c) => c.includes('company')) ||
      firstCols.some((c) => c.includes('contact'))
        ? 1
        : 0;

    const now = new Date().toISOString();
    const accountByName = new Map<string, string>();
    accounts.forEach((a) => accountByName.set(a.companyName.toLowerCase(), a.id));

    let addedAccounts = 0;
    let addedContacts = 0;
    let lastAccountId = '';

    for (let i = startIdx; i < lines.length; i += 1) {
      const cols = parseCsvLine(lines[i]);
      const rawCompany = cols[0]?.trim();
      if (!rawCompany) continue;

      let accId = accountByName.get(rawCompany.toLowerCase());
      if (!accId) {
        accId = generateId();
        const hc = cols[3] ? Number(cols[3]) : null;
        addAccount({
          id: accId,
          organizationId: 'org-aplus-outbound',
          companyName: rawCompany,
          industry: cols[1] || 'Commercial B2B',
          location: cols[2] || null,
          headcount: hc && Number.isFinite(hc) ? hc : null,
          companySize: hc && Number.isFinite(hc) ? `${hc} employees` : undefined,
          createdAt: now,
          updatedAt: now,
        });
        accountByName.set(rawCompany.toLowerCase(), accId);
        addedAccounts += 1;
      }
      lastAccountId = accId;

      const cName = cols[4]?.trim();
      if (cName) {
        const isDnc = /^(true|yes|1|dnc)$/i.test(cols[9] ?? '');
        addContact({
          id: generateId(),
          accountId: accId,
          name: cName,
          title: cols[5] || undefined,
          role: cols[6] || 'Decision Maker',
          phone: cols[7] || undefined,
          email: cols[8] || undefined,
          doNotCall: isDnc,
          consentStatus: isDnc ? 'Do Not Call' : 'Verified Direct',
          createdAt: now,
          updatedAt: now,
        });
        addedContacts += 1;
      }
    }

    if (lastAccountId) {
      setSelectedAccountId(lastAccountId);
    }
    setShowCsvModal(false);
    setStatusBanner(
      `Imported ${addedAccounts} new accounts and ${addedContacts} contacts from CSV.`
    );
  };

  const handleQueueAccountForDialer = () => {
    if (!selectedAccount) return;
    const dialableIds = accountContacts
      .filter((c) => !c.doNotCall && Boolean(c.phone))
      .map((c) => c.id);
    if (dialableIds.length === 0) {
      setStatusBanner(
        `No dialable contacts with phone numbers found on ${selectedAccount.companyName}.`
      );
      return;
    }
    addDialerQueue({
      id: generateId(),
      name: `${selectedAccount.companyName} Focus`,
      owner: auth.user?.name ?? settings.ownerName,
      contactIds: dialableIds,
      status: 'active',
      createdAt: new Date().toISOString(),
    });
    setActiveModule('dialer');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Accounts & Contacts
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage commercial accounts, stakeholder hierarchies, CSV lists, and Do Not Call compliance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowCsvModal(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddAccount(true)}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Account</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="underline ml-3"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, city, or vertical..."
            className="h-9 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1">
          {industries.map((ind) => (
            <button
              key={ind}
              type="button"
              onClick={() => setIndustryFilter(ind)}
              className={cn(
                'rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap',
                industryFilter === ind
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {ind}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Table */}
        <div className="overflow-hidden rounded-lg border border-border bg-card lg:col-span-7">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Company</th>
                  <th className="px-4 py-2.5 font-medium">Industry</th>
                  <th className="px-4 py-2.5 font-medium text-right">Headcount</th>
                  <th className="px-4 py-2.5 font-medium text-right">Contacts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredAccounts.map((acc) => {
                  const count = contacts.filter((c) => c.accountId === acc.id).length;
                  const isSelected = acc.id === selectedAccount?.id;
                  return (
                    <tr
                      key={acc.id}
                      onClick={() => setSelectedAccountId(acc.id)}
                      className={cn(
                        'h-11 cursor-pointer transition-colors',
                        isSelected ? 'bg-muted/70' : 'hover:bg-muted/30'
                      )}
                    >
                      <td className="px-4 py-2">
                        <div className="font-medium text-foreground">
                          {acc.companyName}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {acc.location || 'Location unverified'}
                        </div>
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {acc.industry || '—'}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs text-foreground tabular-nums">
                        {acc.headcount ?? '—'}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-xs text-foreground tabular-nums">
                        {count}
                      </td>
                    </tr>
                  );
                })}
                {filteredAccounts.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-10 text-center text-sm text-muted-foreground"
                    >
                      No matching accounts found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Account Detail Pane */}
        <div className="rounded-lg border border-border bg-card p-6 lg:col-span-5">
          {selectedAccount ? (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">
                    {selectedAccount.companyName}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5" />
                      {selectedAccount.industry ?? 'B2B Commercial'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {selectedAccount.location ?? 'US'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Users className="h-3.5 w-3.5" />
                      {selectedAccount.headcount ?? '—'} staff
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleQueueAccountForDialer}
                    title="Send Account Contacts to Power Dialer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
                  >
                    <PhoneCall className="h-3.5 w-3.5 text-primary" />
                    <span>Dial Queue</span>
                  </button>
                  <button
                    type="button"
                    onClick={openEditAccount}
                    title="Edit Account"
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAccount(selectedAccount.id)}
                    title="Delete Account"
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {selectedAccount.overview && (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {selectedAccount.overview}
                </p>
              )}

              {/* Contacts */}
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-foreground">
                    Stakeholders ({accountContacts.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddContact(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Add Contact</span>
                  </button>
                </div>

                <div className="mt-3 divide-y divide-border">
                  {accountContacts.map((c) => (
                    <div key={c.id} className="py-3 first:pt-1 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            {c.name}
                            {c.isOwner && (
                              <span className="ml-2 text-xs font-normal text-primary">
                                · Owner
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {c.title} · {c.role}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditContact(c)}
                            aria-label={`Edit ${c.name}`}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateContact(c.id, {
                                doNotCall: !c.doNotCall,
                                consentStatus: !c.doNotCall
                                  ? 'Do Not Call'
                                  : 'Verified Direct',
                              })
                            }
                            className={cn(
                              'text-xs font-medium hover:underline',
                              c.doNotCall ? 'text-destructive' : 'text-muted-foreground'
                            )}
                          >
                            {c.doNotCall ? 'DNC Active' : 'Mark DNC'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteContact(c.id)}
                            aria-label={`Remove ${c.name}`}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        {c.phone && (
                          <span className="font-mono tabular-nums">
                            {c.doNotCall ? (
                              <span className="inline-flex items-center gap-1 text-destructive">
                                <PhoneOff className="h-3 w-3" />
                                {c.phone}
                              </span>
                            ) : (
                              <a
                                href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}
                                className="inline-flex items-center gap-1 text-primary hover:underline"
                              >
                                <Phone className="h-3 w-3" />
                                {c.phone}
                              </a>
                            )}
                          </span>
                        )}
                        {c.email && (
                          <a
                            href={`mailto:${c.email}`}
                            className="inline-flex items-center gap-1 hover:text-foreground hover:underline"
                          >
                            <Mail className="h-3 w-3" />
                            <span>{c.email}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                  {accountContacts.length === 0 && (
                    <p className="py-4 text-xs text-muted-foreground">
                      No contacts mapped yet.
                    </p>
                  )}
                </div>
              </div>

              {/* Linked Opportunities */}
              <div className="border-t border-border pt-4">
                <h3 className="text-xs font-semibold text-foreground">
                  Opportunities ({accountOpps.length})
                </h3>
                <div className="mt-2 space-y-2">
                  {accountOpps.map((opp) => (
                    <div
                      key={opp.id}
                      className="flex items-center justify-between rounded-md bg-muted/40 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium text-foreground">{opp.name}</p>
                        <p className="text-muted-foreground">
                          {opp.stage} · Close {opp.closeDate ? formatDate(opp.closeDate) : 'TBD'}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-foreground tabular-nums">
                        {formatCurrency(opp.value)}
                      </span>
                    </div>
                  ))}
                  {accountOpps.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      No active deals linked.
                    </p>
                  )}
                </div>
              </div>

              {/* Account R.I.S.E. Notes */}
              <div className="border-t border-border pt-4">
                <h3 className="text-xs font-semibold text-foreground">
                  R.I.S.E. Call Notes ({accountNotes.length})
                </h3>
                <div className="mt-2 space-y-2.5">
                  {accountNotes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-md border border-border bg-muted/20 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-medium text-foreground">
                            {note.title}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {note.author} ·{' '}
                            <span className="font-mono tabular-nums">
                              {formatDateTime(note.updatedAt)}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteAccountRiseNote(note.id)}
                          aria-label={`Delete note ${note.title}`}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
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
                  {accountNotes.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      No R.I.S.E. notes saved yet. Capture notes during calls in Power Dialer.
                    </p>
                  )}
                </div>
              </div>

              {/* Account Activity & Call History Timeline */}
              <div className="border-t border-border pt-4">
                <h3 className="text-xs font-semibold text-foreground">
                  Activity & Call History ({accountTimeline.length})
                </h3>
                <div className="mt-2 divide-y divide-border">
                  {accountTimeline.map((item) => (
                    <div key={item.id} className="py-2 first:pt-1 last:pb-0 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground">{item.kind}</span>
                        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                          {formatDateTime(item.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-muted-foreground line-clamp-2">
                        {item.summary} · {item.owner}
                      </p>
                    </div>
                  ))}
                  {accountTimeline.length === 0 && (
                    <p className="py-2 text-xs text-muted-foreground">
                      No outbound calls or touches logged for this account yet.
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-muted-foreground">
              Select an account to view stakeholders and pipeline context.
            </p>
          )}
        </div>
      </div>

      {/* Add Account Modal */}
      {showAddAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              Add Target Account
            </h2>
            <form onSubmit={handleAddAccount} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Company Name
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Industry
                  </label>
                  <input
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Headcount
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={headcount}
                    onChange={(e) => setHeadcount(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="City, State"
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Overview
                </label>
                <textarea
                  rows={3}
                  value={overview}
                  onChange={(e) => setOverview(e.target.value)}
                  className="w-full rounded-md border border-border bg-background p-3 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddAccount(false)}
                  className="h-9 rounded-md border border-border px-4 text-xs font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Account Modal */}
      {editingAccount && selectedAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              Edit Account
            </h2>
            <form onSubmit={handleSaveAccountEdit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Company Name
                </label>
                <input
                  type="text"
                  required
                  value={editCompanyName}
                  onChange={(e) => setEditCompanyName(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Industry
                  </label>
                  <input
                    type="text"
                    value={editIndustry}
                    onChange={(e) => setEditIndustry(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Headcount
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editHeadcount}
                    onChange={(e) => setEditHeadcount(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Location
                </label>
                <input
                  type="text"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Overview
                </label>
                <textarea
                  rows={3}
                  value={editOverview}
                  onChange={(e) => setEditOverview(e.target.value)}
                  className="w-full rounded-md border border-border bg-background p-3 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAccount(false)}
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

      {/* Add Contact Modal */}
      {showAddContact && selectedAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              Add Contact · {selectedAccount.companyName}
            </h2>
            <form onSubmit={handleAddContact} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Title
                  </label>
                  <input
                    type="text"
                    value={contactTitle}
                    onChange={(e) => setContactTitle(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Role
                  </label>
                  <select
                    value={contactRole}
                    onChange={(e) => setContactRole(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  >
                    <option value="Decision Maker">Decision Maker</option>
                    <option value="Influencer">Influencer</option>
                    <option value="Gatekeeper">Gatekeeper</option>
                    <option value="Stakeholder">Stakeholder</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Email
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={contactIsOwner}
                  onChange={(e) => setContactIsOwner(e.target.checked)}
                />
                <span>Contact is Business Owner / Final Signer</span>
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddContact(false)}
                  className="h-9 rounded-md border border-border px-4 text-xs font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Save Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Contact Modal */}
      {editingContact && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              Edit Contact
            </h2>
            <form onSubmit={handleSaveContactEdit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editConName}
                  onChange={(e) => setEditConName(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Title
                  </label>
                  <input
                    type="text"
                    value={editConTitle}
                    onChange={(e) => setEditConTitle(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Role
                  </label>
                  <select
                    value={editConRole}
                    onChange={(e) => setEditConRole(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  >
                    <option value="Decision Maker">Decision Maker</option>
                    <option value="Influencer">Influencer</option>
                    <option value="Gatekeeper">Gatekeeper</option>
                    <option value="Stakeholder">Stakeholder</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={editConPhone}
                    onChange={(e) => setEditConPhone(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Email
                  </label>
                  <input
                    type="email"
                    value={editConEmail}
                    onChange={(e) => setEditConEmail(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={editConIsOwner}
                  onChange={(e) => setEditConIsOwner(e.target.checked)}
                />
                <span>Contact is Business Owner / Final Signer</span>
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingContact(null)}
                  className="h-9 rounded-md border border-border px-4 text-xs font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Update Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk CSV Prospect Import Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-xl rounded-lg border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              Bulk Import Prospects (CSV)
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Paste CSV rows or upload a `.csv` file with columns: Company, Industry, Location, Headcount, Contact Name, Title, Role, Phone, Email, DNC.
            </p>
            <form onSubmit={handleImportCsv} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Upload CSV File (Optional)
                </label>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setCsvText(reader.result);
                      }
                    };
                    reader.readAsText(file);
                  }}
                  className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-md file:border file:border-border file:bg-background file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-foreground hover:file:bg-muted"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  CSV Payload
                </label>
                <textarea
                  rows={8}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="w-full rounded-md border border-border bg-background p-3 font-mono text-xs text-foreground"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCsvModal(false)}
                  className="h-9 rounded-md border border-border px-4 text-xs font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Import Rows
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

