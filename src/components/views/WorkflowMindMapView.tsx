import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  Maximize2,
  Network,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCRMStore } from '@/store';
import {
  buildAccountMindMapMermaid,
  buildCrmEcosystemMermaid,
  buildDealWorkflowMermaid,
  GraphNodeKind,
  GraphPreset,
  ParsedGraphNode,
  parseMermaidToGraph,
} from '@/lib/mermaid-engine';
import { downloadExportFile } from '@/lib/crm-generators';
import {
  WorkflowEntityType,
  WorkflowStageStatus,
  WorkflowStep,
} from '@/types';
import { cn, formatCurrency, generateId } from '@/lib/utils';

const NODE_STYLES: Record<
  GraphNodeKind,
  { fill: string; stroke: string; text: string; tag: string }
> = {
  root: {
    fill: '#0f172a',
    stroke: '#2563eb',
    text: '#f8fafc',
    tag: 'Root',
  },
  user: {
    fill: '#eef2ff',
    stroke: '#6366f1',
    text: '#1e1b4b',
    tag: 'User',
  },
  account: {
    fill: '#f8fafc',
    stroke: '#64748b',
    text: '#0f172a',
    tag: 'Account',
  },
  contact: {
    fill: '#eff6ff',
    stroke: '#3b82f6',
    text: '#1e3a8a',
    tag: 'Contact',
  },
  deal: {
    fill: '#f0f9ff',
    stroke: '#0284c7',
    text: '#0c4a6e',
    tag: 'Deal / Opp',
  },
  workflow: {
    fill: '#fffbeb',
    stroke: '#d97706',
    text: '#78350f',
    tag: 'Workflow',
  },
  stage: {
    fill: '#f1f5f9',
    stroke: '#475569',
    text: '#0f172a',
    tag: 'Stage',
  },
  note: {
    fill: '#f5f3ff',
    stroke: '#7c3aed',
    text: '#3b0764',
    tag: 'R.I.S.E.',
  },
  blocked: {
    fill: '#fef2f2',
    stroke: '#dc2626',
    text: '#7f1d1d',
    tag: 'Blocked / DNC',
  },
  completed: {
    fill: '#ecfdf5',
    stroke: '#16a34a',
    text: '#14532d',
    tag: 'Completed',
  },
};

const NODE_STYLES_DARK: Record<
  GraphNodeKind,
  { fill: string; stroke: string; text: string; tag: string }
> = {
  root: {
    fill: '#1e3a8a',
    stroke: '#60a5fa',
    text: '#f8fafc',
    tag: 'Root',
  },
  user: {
    fill: '#1e1b4b',
    stroke: '#818cf8',
    text: '#e0e7ff',
    tag: 'User',
  },
  account: {
    fill: '#1e293b',
    stroke: '#64748b',
    text: '#f1f5f9',
    tag: 'Account',
  },
  contact: {
    fill: '#172554',
    stroke: '#60a5fa',
    text: '#dbeafe',
    tag: 'Contact',
  },
  deal: {
    fill: '#0c4a6e',
    stroke: '#38bdf8',
    text: '#e0f2fe',
    tag: 'Deal / Opp',
  },
  workflow: {
    fill: '#451a03',
    stroke: '#f59e0b',
    text: '#fef3c7',
    tag: 'Workflow',
  },
  stage: {
    fill: '#0f172a',
    stroke: '#94a3b8',
    text: '#e2e8f0',
    tag: 'Stage',
  },
  note: {
    fill: '#2e1065',
    stroke: '#a78bfa',
    text: '#ede9fe',
    tag: 'R.I.S.E.',
  },
  blocked: {
    fill: '#450a0a',
    stroke: '#f87171',
    text: '#fee2e2',
    tag: 'Blocked / DNC',
  },
  completed: {
    fill: '#052e16',
    stroke: '#4ade80',
    text: '#dcfce7',
    tag: 'Completed',
  },
};

const STEP_STATUS_LABELS: Record<WorkflowStageStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
  blocked: 'Blocked',
};

const ENTITY_LABELS: Record<WorkflowEntityType, string> = {
  contact: 'Contact',
  user: 'User',
  deal: 'Deal',
  opportunity: 'Opportunity',
};

export function WorkflowMindMapView() {
  const {
    accounts,
    contacts,
    opportunities,
    accountRiseNotes,
    workflows,
    settings,
    auth,
    darkMode,
    setActiveModule,
    addWorkflow,
    cycleWorkflowStepStatus,
    deleteWorkflow,
    updateWorkflow,
  } = useCRMStore();

  const [preset, setPreset] = useState<GraphPreset>('ecosystem');
  const [focusAccountId, setFocusAccountId] = useState<string>(
    accounts[0]?.id ?? ''
  );
  const [customMermaidMode, setCustomMermaidMode] = useState(false);
  const [showCodeEditor, setShowCodeEditor] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [selectedNode, setSelectedNode] = useState<ParsedGraphNode | null>(null);

  // Workflow Tracker filters
  const [entityFilter, setEntityFilter] = useState<'all' | WorkflowEntityType>('all');
  const [wfSearch, setWfSearch] = useState('');
  const [addingStepWfId, setAddingStepWfId] = useState<string | null>(null);
  const [newStepTitle, setNewStepTitle] = useState('');

  // Create workflow modal state
  const [showNewWfModal, setShowNewWfModal] = useState(false);
  const [wfTitle, setWfTitle] = useState('');
  const [wfEntityType, setWfEntityType] = useState<WorkflowEntityType>('deal');
  const [wfAccountId, setWfAccountId] = useState(accounts[0]?.id ?? '');
  const [wfContactId, setWfContactId] = useState(contacts[0]?.id ?? '');
  const [wfOpportunityId, setWfOpportunityId] = useState(opportunities[0]?.id ?? '');
  const [wfOwner, setWfOwner] = useState(auth.user?.name ?? settings.ownerName);
  const [wfPriority, setWfPriority] = useState<'high' | 'medium' | 'low'>('high');
  const [wfStage, setWfStage] = useState('Qualification');
  const [wfInitialSteps, setWfInitialSteps] = useState(
    'Verify decision maker\nSend R.I.S.E. summary & proposal\nConfirm next scheduled touch'
  );

  const generatedMermaid = useMemo(() => {
    const ownerName = auth.user?.name ?? settings.ownerName;
    if (preset === 'mindmap') {
      const targetAcc = accounts.find((a) => a.id === focusAccountId) ?? accounts[0];
      return buildAccountMindMapMermaid({
        account: targetAcc,
        contacts,
        opportunities,
        workflows,
        riseNotes: accountRiseNotes,
        ownerName,
      });
    }
    if (preset === 'pipeline') {
      return buildDealWorkflowMermaid({
        accounts,
        opportunities,
        workflows,
      });
    }
    return buildCrmEcosystemMermaid({
      accounts,
      contacts,
      opportunities,
      workflows,
      ownerName,
      selectedAccountId: focusAccountId === 'ALL' ? undefined : undefined,
    });
  }, [
    preset,
    focusAccountId,
    accounts,
    contacts,
    opportunities,
    workflows,
    accountRiseNotes,
    auth.user?.name,
    settings.ownerName,
  ]);

  const [mermaidSource, setMermaidSource] = useState(generatedMermaid);

  useEffect(() => {
    if (!customMermaidMode) {
      setMermaidSource(generatedMermaid);
    }
  }, [generatedMermaid, customMermaidMode]);

  const parsedGraph = useMemo(
    () => parseMermaidToGraph(mermaidSource),
    [mermaidSource]
  );

  const nodeMap = useMemo(() => {
    const map = new Map<string, ParsedGraphNode>();
    parsedGraph.nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [parsedGraph.nodes]);

  // Workflow stats & filtered list
  const workflowStats = useMemo(() => {
    const totalWorkflows = workflows.length;
    const allSteps = workflows.flatMap((w) => w.steps);
    const completedSteps = allSteps.filter((s) => s.status === 'completed').length;
    const activeSteps = allSteps.filter((s) => s.status === 'in_progress').length;
    const blockedSteps = allSteps.filter((s) => s.status === 'blocked').length;
    return {
      totalWorkflows,
      totalSteps: allSteps.length,
      completedSteps,
      activeSteps,
      blockedSteps,
    };
  }, [workflows]);

  const filteredWorkflows = useMemo(() => {
    const q = wfSearch.trim().toLowerCase();
    return workflows.filter((wf) => {
      const matchesType =
        entityFilter === 'all' || wf.entityType === entityFilter;
      if (!matchesType) return false;
      if (!q) return true;
      const accName =
        accounts.find((a) => a.id === wf.accountId)?.companyName ?? '';
      const conName = contacts.find((c) => c.id === wf.contactId)?.name ?? '';
      const oppName =
        opportunities.find((o) => o.id === wf.opportunityId)?.name ?? '';
      return (
        wf.title.toLowerCase().includes(q) ||
        wf.ownerName.toLowerCase().includes(q) ||
        accName.toLowerCase().includes(q) ||
        conName.toLowerCase().includes(q) ||
        oppName.toLowerCase().includes(q)
      );
    });
  }, [workflows, entityFilter, wfSearch, accounts, contacts, opportunities]);

  const handleCopyMermaid = async () => {
    try {
      await navigator.clipboard.writeText(mermaidSource);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgRef.current);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aplus-${preset}-graph.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCreateWorkflow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wfTitle.trim()) return;
    const steps: WorkflowStep[] = wfInitialSteps
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((title, idx) => ({
        id: generateId(),
        title,
        assignee: wfOwner.trim() || settings.ownerName,
        status: idx === 0 ? 'in_progress' : 'pending',
      }));

    const now = new Date().toISOString();
    addWorkflow({
      id: generateId(),
      title: wfTitle.trim(),
      entityType: wfEntityType,
      accountId: wfAccountId || undefined,
      contactId: wfContactId || undefined,
      opportunityId: wfOpportunityId || undefined,
      ownerName: wfOwner.trim() || settings.ownerName,
      priority: wfPriority,
      currentStage: wfStage.trim() || 'Active',
      steps:
        steps.length > 0
          ? steps
          : [
              {
                id: generateId(),
                title: 'Initial qualification touch',
                assignee: wfOwner.trim() || settings.ownerName,
                status: 'in_progress',
              },
            ],
      createdAt: now,
      updatedAt: now,
    });

    setWfTitle('');
    setShowNewWfModal(false);
  };

  const handleAddStepToWorkflow = (wfId: string) => {
    const wf = workflows.find((w) => w.id === wfId);
    if (!wf || !newStepTitle.trim()) return;
    updateWorkflow(wfId, {
      steps: [
        ...wf.steps,
        {
          id: generateId(),
          title: newStepTitle.trim(),
          assignee: wf.ownerName,
          status: 'pending',
        },
      ],
    });
    setNewStepTitle('');
    setAddingStepWfId(null);
  };

  const palette = darkMode ? NODE_STYLES_DARK : NODE_STYLES;

  const renderNodeInspector = () => {
    if (!selectedNode) {
      return (
        <p className="text-xs text-muted-foreground">
          Click any node on the Mind Map or Mermaid graph to inspect linked Contacts, Users, Deals, or Workflow steps.
        </p>
      );
    }

    const ref = selectedNode.entityRef;
    const linkedAccount =
      ref?.type === 'account'
        ? accounts.find((a) => a.id === ref.id)
        : undefined;
    const linkedContact =
      ref?.type === 'contact'
        ? contacts.find((c) => c.id === ref.id)
        : undefined;
    const linkedOpp =
      ref?.type === 'opportunity'
        ? opportunities.find((o) => o.id === ref.id)
        : undefined;
    const linkedWorkflow =
      ref?.type === 'workflow'
        ? workflows.find((w) => w.id === ref.id)
        : undefined;

    return (
      <div className="space-y-3 text-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">
              {palette[selectedNode.kind].tag} Node
            </p>
            <h3 className="text-sm font-semibold text-foreground">
              {selectedNode.label}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setSelectedNode(null)}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Clear
          </button>
        </div>

        {linkedAccount && (
          <div className="space-y-1.5 rounded-md border border-border bg-muted/30 p-3">
            <p className="text-muted-foreground">
              {linkedAccount.industry} · {linkedAccount.location ?? 'US'}
            </p>
            <p className="text-foreground">{linkedAccount.overview}</p>
            <button
              type="button"
              onClick={() => setActiveModule('accounts')}
              className="mt-1 inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              <span>Open in Accounts</span>
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        )}

        {linkedContact && (
          <div className="space-y-1.5 rounded-md border border-border bg-muted/30 p-3">
            <p className="font-medium text-foreground">
              {linkedContact.title} · {linkedContact.role}
            </p>
            <p className="font-mono text-muted-foreground tabular-nums">
              {linkedContact.phone ?? linkedContact.email}
            </p>
            <button
              type="button"
              onClick={() => setActiveModule('dialer')}
              className="mt-1 inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              <span>Open in Power Dialer</span>
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        )}

        {linkedOpp && (
          <div className="space-y-1.5 rounded-md border border-border bg-muted/30 p-3">
            <p className="font-mono font-semibold text-foreground tabular-nums">
              {formatCurrency(linkedOpp.value)} · {linkedOpp.stage}
            </p>
            <p className="text-muted-foreground">
              Owner: {linkedOpp.owner ?? settings.ownerName} · Forecast:{' '}
              {linkedOpp.forecastCategory ?? 'Pipeline'}
            </p>
            {linkedOpp.riskReason && (
              <p className="text-amber-600 dark:text-amber-400">
                Risk: {linkedOpp.riskReason}
              </p>
            )}
            <button
              type="button"
              onClick={() => setActiveModule('pipeline')}
              className="mt-1 inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              <span>Open in Pipeline</span>
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        )}

        {linkedWorkflow && (
          <div className="space-y-2 rounded-md border border-border bg-muted/30 p-3">
            <p className="font-medium text-foreground">{linkedWorkflow.title}</p>
            <div className="space-y-1">
              {linkedWorkflow.steps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() =>
                    cycleWorkflowStepStatus(linkedWorkflow.id, step.id)
                  }
                  className="flex w-full items-center justify-between rounded bg-background px-2 py-1 text-left hover:bg-muted"
                >
                  <span className="truncate text-foreground">{step.title}</span>
                  <span className="ml-2 shrink-0 text-[11px] font-medium text-primary">
                    {STEP_STATUS_LABELS[step.status]}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Mind Map, Mermaid Graph & Workflow Tracker
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Visualize live relationships across Contacts, Users, Deals, and Opportunities and advance execution steps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadExportFile(
                `aplus-${preset}-diagram.mmd`,
                'markdown',
                mermaidSource,
                'mindmap',
                auth.user?.id ?? 'demo-user'
              )
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export .mmd</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export .svg</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNewWfModal(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Workflow</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Active Workflows</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-foreground tabular-nums">
            {workflowStats.totalWorkflows}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">In-Progress Steps</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-primary tabular-nums">
            {workflowStats.activeSteps}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Completed Steps</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {workflowStats.completedSteps}/{workflowStats.totalSteps}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Blocked Items</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-destructive tabular-nums">
            {workflowStats.blockedSteps}
          </p>
        </div>
      </div>

      {/* Mind Map & Mermaid Graph Workspace */}
      <section
        aria-label="Interactive Mind Map and Mermaid Graph"
        className="rounded-lg border border-border bg-card overflow-hidden"
      >
        {/* Graph Controls Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/25 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-md bg-muted p-1">
              <button
                type="button"
                onClick={() => {
                  setPreset('ecosystem');
                  setCustomMermaidMode(false);
                }}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap',
                  preset === 'ecosystem' && !customMermaidMode
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Network className="h-3.5 w-3.5" />
                <span>Ecosystem Graph</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreset('mindmap');
                  setCustomMermaidMode(false);
                }}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap',
                  preset === 'mindmap' && !customMermaidMode
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <GitBranch className="h-3.5 w-3.5" />
                <span>Account Mind Map</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreset('pipeline');
                  setCustomMermaidMode(false);
                }}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap',
                  preset === 'pipeline' && !customMermaidMode
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <GitBranch className="h-3.5 w-3.5" />
                <span>Deals & Pipeline Flow</span>
              </button>
            </div>

            {preset === 'mindmap' && accounts.length > 0 && (
              <select
                aria-label="Focus account for mind map"
                value={focusAccountId}
                onChange={(e) => {
                  setFocusAccountId(e.target.value);
                  setCustomMermaidMode(false);
                }}
                className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.companyName}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))}
              aria-label="Zoom out graph"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[44px] text-center font-mono text-xs text-muted-foreground tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, +(z + 0.15).toFixed(2)))}
              aria-label="Zoom in graph"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              title="Reset zoom and pan"
              className="inline-flex h-8 items-center gap-1 rounded border border-border bg-background px-2.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Fit</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCodeEditor((prev) => !prev)}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded border border-border px-2.5 text-xs font-medium',
                showCodeEditor
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background text-foreground hover:bg-muted'
              )}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Mermaid Code</span>
            </button>
          </div>
        </div>

        {/* Canvas + Mermaid Editor Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Interactive SVG Graph Canvas */}
          <div
            className={cn(
              'relative min-h-[460px] overflow-hidden bg-background/60 select-none',
              showCodeEditor ? 'lg:col-span-8 border-b lg:border-b-0 lg:border-r border-border' : 'lg:col-span-12'
            )}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('[data-graph-node="true"]')) {
                return;
              }
              dragRef.current = {
                dragging: true,
                startX: e.clientX,
                startY: e.clientY,
                origX: pan.x,
                origY: pan.y,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.dragging) return;
              setPan({
                x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
                y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
              });
            }}
            onPointerUp={() => {
              dragRef.current.dragging = false;
            }}
            onPointerLeave={() => {
              dragRef.current.dragging = false;
            }}
          >
            {/* Legend Bar */}
            <div className="flex flex-wrap items-center gap-4 border-b border-border/70 bg-card/80 px-4 py-2 text-[11px] text-muted-foreground">
              <span>Nodes: {parsedGraph.nodes.length}</span>
              <span aria-hidden="true">·</span>
              <span>Links: {parsedGraph.edges.length}</span>
              <span aria-hidden="true">·</span>
              <span>Drag background to pan · Click node to inspect</span>
              {customMermaidMode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-primary">Custom Mermaid Mode</span>
                </>
              )}
            </div>

            <div className="h-[440px] w-full overflow-auto cursor-grab active:cursor-grabbing">
              <svg
                ref={svgRef}
                width={parsedGraph.width * zoom}
                height={parsedGraph.height * zoom}
                viewBox={`0 0 ${parsedGraph.width} ${parsedGraph.height}`}
                className="block"
              >
                <defs>
                  <marker
                    id="aplus-arrow"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path
                      d="M 0 1 L 10 5 L 0 9 z"
                      fill={darkMode ? '#64748b' : '#94a3b8'}
                    />
                  </marker>
                </defs>

                <g transform={`translate(${pan.x / zoom}, ${pan.y / zoom})`}>
                  {/* Edges */}
                  {parsedGraph.edges.map((edge) => {
                    const from = nodeMap.get(edge.from);
                    const to = nodeMap.get(edge.to);
                    if (!from || !to) return null;

                    const isLR = parsedGraph.direction === 'LR';
                    const x1 = isLR ? from.x + from.width : from.x + from.width / 2;
                    const y1 = isLR ? from.y + from.height / 2 : from.y + from.height;
                    const x2 = isLR ? to.x : to.x + to.width / 2;
                    const y2 = isLR ? to.y + to.height / 2 : to.y;

                    const pathD = isLR
                      ? `M ${x1} ${y1} C ${x1 + 48} ${y1}, ${x2 - 48} ${y2}, ${x2} ${y2}`
                      : `M ${x1} ${y1} C ${x1} ${y1 + 36}, ${x2} ${y2 - 36}, ${x2} ${y2}`;

                    const midX = (x1 + x2) / 2;
                    const midY = (y1 + y2) / 2;

                    return (
                      <g key={edge.id}>
                        <path
                          d={pathD}
                          fill="none"
                          stroke={
                            edge.style === 'thick'
                              ? darkMode
                                ? '#38bdf8'
                                : '#0284c7'
                              : darkMode
                                ? '#475569'
                                : '#94a3b8'
                          }
                          strokeWidth={edge.style === 'thick' ? 2.2 : 1.5}
                          strokeDasharray={
                            edge.style === 'dashed' ? '5 4' : undefined
                          }
                          markerEnd="url(#aplus-arrow)"
                        />
                        {edge.label && (
                          <g transform={`translate(${midX}, ${midY})`}>
                            <rect
                              x={-Math.min(48, edge.label.length * 3.5 + 8)}
                              y={-9}
                              width={Math.min(96, edge.label.length * 7 + 16)}
                              height={18}
                              rx={4}
                              fill={darkMode ? '#0f172a' : '#ffffff'}
                              stroke={darkMode ? '#334155' : '#e2e8f0'}
                            />
                            <text
                              textAnchor="middle"
                              dominantBaseline="central"
                              fontSize="10"
                              fill={darkMode ? '#cbd5e1' : '#475569'}
                            >
                              {edge.label.length > 16
                                ? `${edge.label.slice(0, 14)}…`
                                : edge.label}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {/* Nodes */}
                  {parsedGraph.nodes.map((node) => {
                    const st = palette[node.kind];
                    const isSelected = selectedNode?.id === node.id;
                    const rx =
                      node.shape === 'pill' || node.shape === 'circle'
                        ? 22
                        : node.shape === 'round'
                          ? 10
                          : 6;
                    const displayLabel =
                      node.label.length > 28
                        ? `${node.label.slice(0, 26)}…`
                        : node.label;

                    return (
                      <g
                        key={node.id}
                        data-graph-node="true"
                        transform={`translate(${node.x}, ${node.y})`}
                        onClick={() => setSelectedNode(node)}
                        className="cursor-pointer"
                      >
                        <rect
                          width={node.width}
                          height={node.height}
                          rx={rx}
                          fill={st.fill}
                          stroke={isSelected ? '#2563eb' : st.stroke}
                          strokeWidth={isSelected ? 2.5 : 1.5}
                        />
                        <text
                          x={12}
                          y={16}
                          fontSize="9"
                          fontWeight="600"
                          fill={st.stroke}
                        >
                          {st.tag}
                        </text>
                        <text
                          x={12}
                          y={33}
                          fontSize="11.5"
                          fontWeight="500"
                          fill={st.text}
                        >
                          {displayLabel}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </svg>
            </div>

            {/* Bottom Inspector Bar inside Canvas */}
            <div className="border-t border-border bg-card px-4 py-3">
              {renderNodeInspector()}
            </div>
          </div>

          {/* Mermaid Source Editor */}
          {showCodeEditor && (
            <div className="flex flex-col bg-card lg:col-span-4">
              <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                <span className="text-xs font-semibold text-foreground">
                  Mermaid Source ({parsedGraph.diagramType})
                </span>
                <div className="flex items-center gap-1.5">
                  {customMermaidMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomMermaidMode(false);
                        setMermaidSource(generatedMermaid);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Sync CRM</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyMermaid}
                    className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
                  >
                    {copiedCode ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <textarea
                aria-label="Mermaid diagram source editor"
                value={mermaidSource}
                onChange={(e) => {
                  setCustomMermaidMode(true);
                  setMermaidSource(e.target.value);
                }}
                spellCheck={false}
                className="min-h-[380px] flex-1 resize-none bg-background p-3.5 font-mono text-[11px] leading-relaxed text-foreground focus:outline-none"
              />

              <div className="border-t border-border bg-muted/25 px-4 py-2.5 text-[11px] text-muted-foreground">
                Supports <code className="font-mono">flowchart LR/TD</code> and{' '}
                <code className="font-mono">mindmap</code> syntax. Edits update the graph immediately.
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Workflow Tracker for Contacts, Users, Deals & Opportunities */}
      <section
        aria-label="CRM Workflow Tracker"
        className="rounded-lg border border-border bg-card p-6 space-y-5"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Workflow Tracker — Contacts, Users, Deals & Opportunities
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Click any step below to advance its status (`Pending` → `In Progress` → `Completed` → `Blocked`) and sync the Mermaid graph.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                value={wfSearch}
                onChange={(e) => setWfSearch(e.target.value)}
                placeholder="Search contact, user, or deal..."
                className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-3 text-xs text-foreground sm:w-56"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-md bg-muted p-1">
              {(
                [
                  ['all', 'All'],
                  ['contact', 'Contacts'],
                  ['user', 'Users'],
                  ['deal', 'Deals'],
                  ['opportunity', 'Opportunities'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setEntityFilter(key)}
                  className={cn(
                    'rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors',
                    entityFilter === key
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredWorkflows.map((wf) => {
            const acc = accounts.find((a) => a.id === wf.accountId);
            const con = contacts.find((c) => c.id === wf.contactId);
            const opp = opportunities.find((o) => o.id === wf.opportunityId);
            const completedCount = wf.steps.filter(
              (s) => s.status === 'completed'
            ).length;
            const pct =
              wf.steps.length > 0
                ? Math.round((completedCount / wf.steps.length) * 100)
                : 0;

            return (
              <div
                key={wf.id}
                className="rounded-lg border border-border bg-background/60 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span className="font-semibold text-primary">
                        {ENTITY_LABELS[wf.entityType]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Owner: {wf.ownerName}</span>
                      <span aria-hidden="true">·</span>
                      <span>Stage: {wf.currentStage}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{wf.priority} priority</span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-foreground">
                      {wf.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {acc?.companyName ?? 'General Workspace'}
                      {con ? ` · Contact: ${con.name}` : ''}
                      {opp ? ` · ${formatCurrency(opp.value)}` : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteWorkflow(wf.id)}
                    aria-label={`Delete workflow ${wf.title}`}
                    className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Execution Progress</span>
                    <span className="font-mono font-medium text-foreground tabular-nums">
                      {completedCount}/{wf.steps.length} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        'h-full transition-all duration-300',
                        pct === 100 ? 'bg-emerald-600' : 'bg-primary'
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Interactive Steps */}
                <div className="divide-y divide-border rounded-md border border-border bg-card">
                  {wf.steps.map((step) => (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => cycleWorkflowStepStatus(wf.id, step.id)}
                      className="flex min-h-[40px] w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors hover:bg-muted/40"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {step.status === 'completed' ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : step.status === 'blocked' ? (
                          <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
                        ) : (
                          <Clock
                            className={cn(
                              'h-4 w-4 shrink-0',
                              step.status === 'in_progress'
                                ? 'text-primary'
                                : 'text-muted-foreground'
                            )}
                          />
                        )}
                        <span
                          className={cn(
                            'truncate font-medium',
                            step.status === 'completed'
                              ? 'line-through text-muted-foreground'
                              : 'text-foreground'
                          )}
                        >
                          {step.title}
                        </span>
                      </div>
                      <span
                        className={cn(
                          'shrink-0 text-[11px] font-medium',
                          step.status === 'completed'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : step.status === 'blocked'
                              ? 'text-destructive'
                              : step.status === 'in_progress'
                                ? 'text-primary'
                                : 'text-muted-foreground'
                        )}
                      >
                        {STEP_STATUS_LABELS[step.status]}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Add Step Inline */}
                {addingStepWfId === wf.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newStepTitle}
                      onChange={(e) => setNewStepTitle(e.target.value)}
                      placeholder="New workflow step..."
                      className="h-8 flex-1 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddStepToWorkflow(wf.id)}
                      className="h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingStepWfId(null);
                        setNewStepTitle('');
                      }}
                      className="h-8 rounded-md border border-border px-2.5 text-xs text-muted-foreground hover:bg-muted"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingStepWfId(wf.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Step</span>
                  </button>
                )}
              </div>
            );
          })}

          {filteredWorkflows.length === 0 && (
            <div className="col-span-full py-10 text-center text-sm text-muted-foreground">
              No workflow tracks match the current filter. Click &ldquo;New Workflow&rdquo; to create one.
            </div>
          )}
        </div>
      </section>

      {/* Create New Workflow Modal */}
      {showNewWfModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-lg border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              Create CRM Workflow Track
            </h2>
            <form onSubmit={handleCreateWorkflow} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Workflow Title
                </label>
                <input
                  type="text"
                  required
                  value={wfTitle}
                  onChange={(e) => setWfTitle(e.target.value)}
                  placeholder="e.g., Cascade Telematics — CRO Procurement Review"
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Entity Type
                  </label>
                  <select
                    value={wfEntityType}
                    onChange={(e) =>
                      setWfEntityType(e.target.value as WorkflowEntityType)
                    }
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                  >
                    <option value="contact">Contact</option>
                    <option value="user">User</option>
                    <option value="deal">Deal</option>
                    <option value="opportunity">Opportunity</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Assigned User
                  </label>
                  <input
                    type="text"
                    value={wfOwner}
                    onChange={(e) => setWfOwner(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Account
                  </label>
                  <select
                    value={wfAccountId}
                    onChange={(e) => setWfAccountId(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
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
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Contact
                  </label>
                  <select
                    value={wfContactId}
                    onChange={(e) => setWfContactId(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                  >
                    <option value="">None</option>
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Deal / Opportunity
                  </label>
                  <select
                    value={wfOpportunityId}
                    onChange={(e) => setWfOpportunityId(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                  >
                    <option value="">None</option>
                    {opportunities.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Stage Label
                  </label>
                  <input
                    type="text"
                    value={wfStage}
                    onChange={(e) => setWfStage(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Priority
                  </label>
                  <select
                    value={wfPriority}
                    onChange={(e) =>
                      setWfPriority(e.target.value as 'high' | 'medium' | 'low')
                    }
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Workflow Steps (One per line)
                </label>
                <textarea
                  rows={3}
                  value={wfInitialSteps}
                  onChange={(e) => setWfInitialSteps(e.target.value)}
                  className="w-full rounded-md border border-border bg-background p-2.5 text-xs text-foreground"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewWfModal(false)}
                  className="h-9 rounded-md border border-border px-4 text-xs font-medium text-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Create Workflow
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
