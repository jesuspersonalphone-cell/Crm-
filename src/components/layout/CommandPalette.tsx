import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CalendarClock,
  CheckSquare,
  FileText,
  ListChecks,
  Moon,
  Network,
  PhoneCall,
  Search,
  Settings,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useCRMStore } from '@/store';
import { cn, formatCurrency } from '@/lib/utils';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

interface CommandItem {
  id: string;
  category: 'Module' | 'Account' | 'Contact' | 'Deal' | 'Task' | 'Workflow' | 'R.I.S.E. Note';
  title: string;
  subtitle: string;
  meta?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const {
    accounts,
    contacts,
    opportunities,
    tasks,
    workflows,
    accountRiseNotes,
    darkMode,
    setDarkMode,
    setActiveModule,
    setFocusedAccountId,
  } = useCRMStore();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
    }
  }, [isOpen]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();

    const moduleShortcuts: CommandItem[] = [
      {
        id: 'mod-dialer',
        category: 'Module',
        title: 'Power Dialer & Call Timer',
        subtitle: 'Open dial keypad, playbooks, and R.I.S.E. notes',
        icon: PhoneCall,
        onSelect: () => {
          setActiveModule('dialer');
          onClose();
        },
      },
      {
        id: 'mod-tasks',
        category: 'Module',
        title: 'Tasks & Outbound Cadences',
        subtitle: 'Follow-up queue and multi-touch SDR sequences',
        icon: ListChecks,
        onSelect: () => {
          setActiveModule('tasks');
          onClose();
        },
      },
      {
        id: 'mod-accounts',
        category: 'Module',
        title: 'Accounts & Contacts',
        subtitle: 'Company directory, CSV import/export, and DNC control',
        icon: Building2,
        onSelect: () => {
          setActiveModule('accounts');
          onClose();
        },
      },
      {
        id: 'mod-pipeline',
        category: 'Module',
        title: 'Pipeline & Weighted Forecast',
        subtitle: 'Manage deal stages, probabilities, and commits',
        icon: Briefcase,
        onSelect: () => {
          setActiveModule('pipeline');
          onClose();
        },
      },
      {
        id: 'mod-itinerary',
        category: 'Module',
        title: 'Daily Itinerary',
        subtitle: 'Time-blocked outbound schedule and focus windows',
        icon: CalendarClock,
        onSelect: () => {
          setActiveModule('itinerary');
          onClose();
        },
      },
      {
        id: 'mod-mindmap',
        category: 'Module',
        title: 'Mind Map, Mermaid Graph & Workflows',
        subtitle: 'Relationship topology and milestone stage tracker',
        icon: Network,
        onSelect: () => {
          setActiveModule('mindmap');
          onClose();
        },
      },
      {
        id: 'mod-settings',
        category: 'Module',
        title: 'Settings & Super User Vault',
        subtitle: 'Personal CRM identity, PIN vault, and JSON backup',
        icon: Settings,
        onSelect: () => {
          setActiveModule('settings');
          onClose();
        },
      },
      {
        id: 'mod-theme',
        category: 'Module',
        title: darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        subtitle: 'Toggle workspace visual appearance',
        icon: darkMode ? Sun : Moon,
        onSelect: () => {
          setDarkMode(!darkMode);
          onClose();
        },
      },
    ];

    const accountItems: CommandItem[] = accounts.map((acc) => ({
      id: `acc-${acc.id}`,
      category: 'Account',
      title: acc.companyName,
      subtitle: `${acc.industry ?? 'B2B Commercial'} · ${acc.location ?? 'US'}`,
      meta: acc.headcount ? `${acc.headcount} staff` : undefined,
      icon: Building2,
      onSelect: () => {
        setFocusedAccountId(acc.id);
        setActiveModule('accounts');
        onClose();
      },
    }));

    const contactItems: CommandItem[] = contacts.map((con) => {
      const acc = accounts.find((a) => a.id === con.accountId);
      return {
        id: `con-${con.id}`,
        category: 'Contact',
        title: con.name,
        subtitle: `${con.title ?? con.role ?? 'Stakeholder'} · ${acc?.companyName ?? 'Account'}`,
        meta: con.doNotCall ? 'DNC' : con.phone || con.email || undefined,
        icon: User,
        onSelect: () => {
          if (con.accountId) {
            setFocusedAccountId(con.accountId);
          }
          setActiveModule('accounts');
          onClose();
        },
      };
    });

    const oppItems: CommandItem[] = opportunities.map((opp) => {
      const acc = accounts.find((a) => a.id === opp.accountId);
      return {
        id: `opp-${opp.id}`,
        category: 'Deal',
        title: opp.name,
        subtitle: `${acc?.companyName ?? 'Account'} · ${opp.stage}`,
        meta: formatCurrency(opp.value),
        icon: Briefcase,
        onSelect: () => {
          setActiveModule('pipeline');
          onClose();
        },
      };
    });

    const taskItems: CommandItem[] = tasks.map((task) => {
      const acc = accounts.find((a) => a.id === task.accountId);
      return {
        id: `task-${task.id}`,
        category: 'Task',
        title: task.title,
        subtitle: `${acc?.companyName ?? 'Workspace'} · Due ${task.dueDate}`,
        meta: task.completed ? 'Done' : task.priority.toUpperCase(),
        icon: CheckSquare,
        onSelect: () => {
          setActiveModule('tasks');
          onClose();
        },
      };
    });

    const workflowItems: CommandItem[] = workflows.map((wf) => ({
      id: `wf-${wf.id}`,
      category: 'Workflow',
      title: wf.title,
      subtitle: `${wf.entityType} · Stage: ${wf.currentStage}`,
      meta: `${wf.steps.filter((s) => s.status === 'completed').length}/${wf.steps.length}`,
      icon: Network,
      onSelect: () => {
        setActiveModule('mindmap');
        onClose();
      },
    }));

    const noteItems: CommandItem[] = accountRiseNotes.map((note) => {
      const acc = accounts.find((a) => a.id === note.accountId);
      return {
        id: `note-${note.id}`,
        category: 'R.I.S.E. Note',
        title: note.title,
        subtitle: `${acc?.companyName ?? 'Account'} · ${note.author}`,
        icon: FileText,
        onSelect: () => {
          setFocusedAccountId(note.accountId);
          setActiveModule('accounts');
          onClose();
        },
      };
    });

    const all = [
      ...moduleShortcuts,
      ...accountItems,
      ...contactItems,
      ...oppItems,
      ...taskItems,
      ...workflowItems,
      ...noteItems,
    ];

    if (!q) {
      return [...moduleShortcuts.slice(0, 5), ...accountItems.slice(0, 4), ...taskItems.slice(0, 3)];
    }

    return all
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.meta && item.meta.toLowerCase().includes(q))
      )
      .slice(0, 16);
  }, [
    accounts,
    accountRiseNotes,
    contacts,
    darkMode,
    onClose,
    opportunities,
    query,
    setActiveModule,
    setDarkMode,
    setFocusedAccountId,
    tasks,
    workflows,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        items.length ? (prev - 1 + items.length) % items.length : 0
      );
      return;
    }
    if (e.key === 'Enter' && items[selectedIndex]) {
      e.preventDefault();
      items[selectedIndex].onSelect();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16 sm:pt-24"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick Search & Command Palette"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-2xl overflow-hidden rounded-lg border border-border bg-card shadow-xl"
      >
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search accounts, contacts, deals, tasks, R.I.S.E. notes, or jump to module..."
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search palette"
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto divide-y divide-border">
          {items.map((item, idx) => {
            const Icon = item.icon;
            const active = idx === selectedIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onSelect}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={cn(
                  'flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors',
                  active ? 'bg-muted/80' : 'hover:bg-muted/40'
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-foreground">
                        {item.title}
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        · {item.category}
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {item.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {item.meta && (
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      {item.meta}
                    </span>
                  )}
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                </div>
              </button>
            );
          })}
          {items.length === 0 && (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">
              No CRM records matched "{query}".
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
          <span>Use Up/Down arrows and Enter to jump directly</span>
          <span className="font-mono">Esc to close</span>
        </div>
      </div>
    </div>
  );
}
