import {
  Account,
  AccountRiseNote,
  Contact,
  Opportunity,
  WorkflowTrackerItem,
} from '@/types';
import { formatCurrency } from '@/lib/utils';

export type GraphPreset = 'ecosystem' | 'mindmap' | 'pipeline';

export type GraphNodeKind =
  | 'root'
  | 'user'
  | 'account'
  | 'contact'
  | 'deal'
  | 'workflow'
  | 'stage'
  | 'note'
  | 'blocked'
  | 'completed';

export interface ParsedGraphNode {
  id: string;
  label: string;
  sublabel?: string;
  kind: GraphNodeKind;
  shape: 'rect' | 'round' | 'pill' | 'diamond' | 'circle';
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  entityRef?: {
    type: 'user' | 'account' | 'contact' | 'opportunity' | 'workflow';
    id: string;
  };
}

export interface ParsedGraphEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  style: 'solid' | 'dashed' | 'thick';
}

export interface ParsedGraphLayout {
  diagramType: 'flowchart' | 'mindmap';
  direction: 'LR' | 'TD';
  nodes: ParsedGraphNode[];
  edges: ParsedGraphEdge[];
  width: number;
  height: number;
  warnings: string[];
}

function safeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_]/g, '_');
}

function safeLabel(raw: string): string {
  return raw.replace(/["[\](){}]/g, '').replace(/\s+/g, ' ').trim();
}

export function buildCrmEcosystemMermaid(params: {
  accounts: Account[];
  contacts: Contact[];
  opportunities: Opportunity[];
  workflows: WorkflowTrackerItem[];
  ownerName: string;
  selectedAccountId?: string;
}): string {
  const {
    accounts,
    contacts,
    opportunities,
    workflows,
    ownerName,
    selectedAccountId,
  } = params;

  const targetAccounts = selectedAccountId
    ? accounts.filter((a) => a.id === selectedAccountId)
    : accounts.slice(0, 4);

  const lines: string[] = [
    'flowchart LR',
    '  %% Users -> Accounts -> Contacts -> Deals & Opportunities -> Workflows',
  ];

  const usersSet = new Set<string>([ownerName]);
  opportunities.forEach((o) => {
    if (o.owner) usersSet.add(o.owner);
  });
  workflows.forEach((w) => {
    if (w.ownerName) usersSet.add(w.ownerName);
  });

  Array.from(usersSet).forEach((u) => {
    const uid = `usr_${safeId(u)}`;
    lines.push(`  ${uid}(["User: ${safeLabel(u)}"]):::user`);
  });

  targetAccounts.forEach((acc) => {
    const accId = `acc_${safeId(acc.id)}`;
    lines.push(`  ${accId}["${safeLabel(acc.companyName)}"]:::account`);

    const accContacts = contacts.filter((c) => c.accountId === acc.id);
    const accOpps = opportunities.filter((o) => o.accountId === acc.id);
    const accWfs = workflows.filter((w) => w.accountId === acc.id);

    // Connect primary user to account
    const primaryOwner = accOpps[0]?.owner ?? accWfs[0]?.ownerName ?? ownerName;
    lines.push(`  usr_${safeId(primaryOwner)} -->|Manages| ${accId}`);

    accContacts.slice(0, 3).forEach((con) => {
      const conId = `con_${safeId(con.id)}`;
      const tag = con.doNotCall ? ' (DNC)' : con.isOwner ? ' (Owner)' : '';
      lines.push(
        `  ${conId}("${safeLabel(con.name)}${tag}"):::${con.doNotCall ? 'blocked' : 'contact'}`
      );
      lines.push(`  ${accId} -->|${safeLabel(con.role ?? 'Contact')}| ${conId}`);
    });

    accOpps.slice(0, 3).forEach((opp) => {
      const oppId = `opp_${safeId(opp.id)}`;
      const dealClass = opp.stage === 'Closed Won' ? 'completed' : 'deal';
      lines.push(
        `  ${oppId}["Deal: ${safeLabel(opp.name.split('—')[0])} · ${formatCurrency(opp.value)}"]:::${dealClass}`
      );
      const firstContact = accContacts[0];
      if (firstContact) {
        lines.push(
          `  con_${safeId(firstContact.id)} -->|${safeLabel(opp.stage)}| ${oppId}`
        );
      } else {
        lines.push(`  ${accId} -->|${safeLabel(opp.stage)}| ${oppId}`);
      }
    });

    accWfs.slice(0, 2).forEach((wf) => {
      const wfId = `wf_${safeId(wf.id)}`;
      const done = wf.steps.filter((s) => s.status === 'completed').length;
      const hasBlocked = wf.steps.some((s) => s.status === 'blocked');
      const wfClass = hasBlocked
        ? 'blocked'
        : done === wf.steps.length && wf.steps.length > 0
          ? 'completed'
          : 'workflow';
      lines.push(
        `  ${wfId}{"Workflow: ${done}/${wf.steps.length} steps"}:::${wfClass}`
      );
      if (wf.opportunityId && accOpps.some((o) => o.id === wf.opportunityId)) {
        lines.push(`  opp_${safeId(wf.opportunityId)} -.->|Track| ${wfId}`);
      } else {
        lines.push(`  ${accId} -.->|Track| ${wfId}`);
      }
    });
  });

  if (targetAccounts.length === 0) {
    lines.push('  empty["No Accounts Loaded — Add an Account to Map"]:::account');
  }

  return lines.join('\n');
}

export function buildAccountMindMapMermaid(params: {
  account?: Account;
  contacts: Contact[];
  opportunities: Opportunity[];
  workflows: WorkflowTrackerItem[];
  riseNotes: AccountRiseNote[];
  ownerName: string;
}): string {
  const {
    account,
    contacts,
    opportunities,
    workflows,
    riseNotes,
    ownerName,
  } = params;

  if (!account) {
    return [
      'mindmap',
      '  root((Aplus Personal CRM))',
      `    User: ${safeLabel(ownerName)}`,
      '    Accounts',
      '    Contacts',
      '    Deals & Opportunities',
      '    Workflows',
    ].join('\n');
  }

  const accContacts = contacts.filter((c) => c.accountId === account.id);
  const accOpps = opportunities.filter((o) => o.accountId === account.id);
  const accWfs = workflows.filter((w) => w.accountId === account.id);
  const accNotes = riseNotes.filter((n) => n.accountId === account.id);

  const lines: string[] = [
    'mindmap',
    `  root((${safeLabel(account.companyName)}))`,
    `    Users & Owners`,
  ];

  const owners = new Set<string>([ownerName]);
  accOpps.forEach((o) => o.owner && owners.add(o.owner));
  accWfs.forEach((w) => w.ownerName && owners.add(w.ownerName));
  Array.from(owners).forEach((o) => {
    lines.push(`      ${safeLabel(o)}`);
  });

  lines.push(`    Contacts (${accContacts.length})`);
  if (accContacts.length === 0) {
    lines.push('      No contacts mapped');
  } else {
    accContacts.forEach((c) => {
      lines.push(
        `      ${safeLabel(c.name)} — ${safeLabel(c.role ?? c.title ?? 'Contact')}`
      );
    });
  }

  lines.push(`    Deals & Opportunities (${accOpps.length})`);
  if (accOpps.length === 0) {
    lines.push('      Create Opportunity');
  } else {
    accOpps.forEach((o) => {
      lines.push(
        `      ${safeLabel(o.stage)}: ${formatCurrency(o.value)} — ${safeLabel(o.name)}`
      );
    });
  }

  lines.push(`    Workflows (${accWfs.length})`);
  if (accWfs.length === 0) {
    lines.push('      No workflow tracks');
  } else {
    accWfs.forEach((w) => {
      const done = w.steps.filter((s) => s.status === 'completed').length;
      lines.push(`      ${safeLabel(w.title)} (${done}/${w.steps.length})`);
      w.steps.forEach((step) => {
        lines.push(`        [${step.status}] ${safeLabel(step.title)}`);
      });
    });
  }

  lines.push(`    R.I.S.E. Notes (${accNotes.length})`);
  accNotes.slice(0, 3).forEach((n) => {
    lines.push(`      ${safeLabel(n.title)}`);
  });

  return lines.join('\n');
}

export function buildDealWorkflowMermaid(params: {
  accounts: Account[];
  opportunities: Opportunity[];
  workflows: WorkflowTrackerItem[];
}): string {
  const { accounts, opportunities, workflows } = params;
  const stages = ['Discovery', 'Qualified', 'Proposal', 'Negotiation', 'Closed Won'];

  const lines: string[] = [
    'flowchart LR',
    '  %% Pipeline Stages -> Deals & Opportunities -> Workflow Execution',
  ];

  stages.forEach((stage, i) => {
    const sid = `stg_${safeId(stage)}`;
    lines.push(`  ${sid}(["${stage}"]):::stage`);
    if (i > 0) {
      lines.push(`  stg_${safeId(stages[i - 1])} --> ${sid}`);
    }
  });

  opportunities.forEach((opp) => {
    const oppId = `opp_${safeId(opp.id)}`;
    const acc = accounts.find((a) => a.id === opp.accountId);
    const dealClass = opp.riskReason
      ? 'blocked'
      : opp.stage === 'Closed Won'
        ? 'completed'
        : 'deal';
    lines.push(
      `  ${oppId}["${safeLabel(acc?.companyName ?? opp.name)} · ${formatCurrency(opp.value)}"]:::${dealClass}`
    );
    const stageId = `stg_${safeId(stages.includes(opp.stage) ? opp.stage : 'Discovery')}`;
    lines.push(`  ${stageId} ==>|${safeLabel(opp.owner ?? 'Rep')}| ${oppId}`);

    const linkedWfs = workflows.filter((w) => w.opportunityId === opp.id);
    linkedWfs.forEach((wf) => {
      const wfId = `wf_${safeId(wf.id)}`;
      const done = wf.steps.filter((s) => s.status === 'completed').length;
      const blocked = wf.steps.some((s) => s.status === 'blocked');
      lines.push(
        `  ${wfId}{"${safeLabel(wf.title)} (${done}/${wf.steps.length})"}:::${blocked ? 'blocked' : 'workflow'}`
      );
      lines.push(`  ${oppId} -.-> ${wfId}`);
    });
  });

  return lines.join('\n');
}

function inferKindFromIdOrClass(
  id: string,
  classTag?: string,
  label?: string
): GraphNodeKind {
  const tag = (classTag ?? '').toLowerCase();
  if (tag === 'user') return 'user';
  if (tag === 'account') return 'account';
  if (tag === 'contact') return 'contact';
  if (tag === 'deal' || tag === 'opportunity') return 'deal';
  if (tag === 'workflow') return 'workflow';
  if (tag === 'stage') return 'stage';
  if (tag === 'blocked') return 'blocked';
  if (tag === 'completed') return 'completed';

  if (id.startsWith('usr_')) return 'user';
  if (id.startsWith('acc_')) return 'account';
  if (id.startsWith('con_')) return 'contact';
  if (id.startsWith('opp_')) return 'deal';
  if (id.startsWith('wf_')) return 'workflow';
  if (id.startsWith('stg_')) return 'stage';

  const lower = (label ?? '').toLowerCase();
  if (lower.startsWith('user:') || lower.includes('owner')) return 'user';
  if (lower.startsWith('deal:') || lower.includes('$')) return 'deal';
  if (lower.startsWith('workflow:') || lower.includes('steps')) return 'workflow';
  if (lower.includes('dnc') || lower.includes('blocked')) return 'blocked';
  return 'account';
}

function inferEntityRef(
  id: string
): ParsedGraphNode['entityRef'] | undefined {
  if (id.startsWith('acc_')) {
    return { type: 'account', id: id.slice(4).replace(/_/g, '-') };
  }
  if (id.startsWith('con_')) {
    return { type: 'contact', id: id.slice(4).replace(/_/g, '-') };
  }
  if (id.startsWith('opp_')) {
    return { type: 'opportunity', id: id.slice(4).replace(/_/g, '-') };
  }
  if (id.startsWith('wf_')) {
    return { type: 'workflow', id: id.slice(3).replace(/_/g, '-') };
  }
  if (id.startsWith('usr_')) {
    return { type: 'user', id: id.slice(4).replace(/_/g, ' ') };
  }
  return undefined;
}

function parseNodeToken(rawToken: string): {
  id: string;
  label?: string;
  shape?: ParsedGraphNode['shape'];
  classTag?: string;
} {
  let token = rawToken.trim();
  let classTag: string | undefined;

  const classMatch = /:::([a-zA-Z0-9_-]+)$/.exec(token);
  if (classMatch) {
    classTag = classMatch[1];
    token = token.slice(0, classMatch.index).trim();
  }

  // Match shapes: id(["..."]), id((...)), id{...}, id[...], id(...)
  const patterns: Array<{
    regex: RegExp;
    shape: ParsedGraphNode['shape'];
  }> = [
    { regex: /^([a-zA-Z0-9_-]+)\(\["?(.+?)"?\]\)$/, shape: 'pill' },
    { regex: /^([a-zA-Z0-9_-]+)\(\("?(.+?)"?\)\)$/, shape: 'circle' },
    { regex: /^([a-zA-Z0-9_-]+)\{"?(.+?)"?\}$/, shape: 'diamond' },
    { regex: /^([a-zA-Z0-9_-]+)\["?(.+?)"?\]$/, shape: 'rect' },
    { regex: /^([a-zA-Z0-9_-]+)\("?(.+?)"?\)$/, shape: 'round' },
  ];

  for (const { regex, shape } of patterns) {
    const m = regex.exec(token);
    if (m) {
      return {
        id: m[1],
        label: m[2].replace(/^"|"$/g, '').trim(),
        shape,
        classTag,
      };
    }
  }

  return {
    id: safeId(token),
    classTag,
  };
}

function parseMindMapSource(source: string): ParsedGraphLayout {
  const lines = source.split('\n');
  interface TreeNode {
    id: string;
    label: string;
    indent: number;
    kind: GraphNodeKind;
    shape: ParsedGraphNode['shape'];
    children: TreeNode[];
    depth: number;
  }

  const stack: TreeNode[] = [];
  let root: TreeNode | null = null;
  let counter = 0;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed === 'mindmap' || trimmed.startsWith('%%')) continue;
    const indent = rawLine.search(/\S/);
    let label = trimmed;
    let shape: ParsedGraphNode['shape'] = 'round';

    const circleMatch = /^\w*\(\((.+)\)\)$/.exec(trimmed);
    const pillMatch = /^\w*\(\[(.+)\]\)$/.exec(trimmed);
    const rectMatch = /^\w*\[(.+)\]$/.exec(trimmed);
    if (circleMatch) {
      label = circleMatch[1];
      shape = 'pill';
    } else if (pillMatch) {
      label = pillMatch[1];
      shape = 'pill';
    } else if (rectMatch && !trimmed.startsWith('[')) {
      label = rectMatch[1];
      shape = 'rect';
    }

    const lower = label.toLowerCase();
    let kind: GraphNodeKind = 'account';
    if (!root) kind = 'root';
    else if (lower.includes('user') || lower.includes('owner') || lower.includes('jesus') || lower.includes('maya'))
      kind = 'user';
    else if (lower.includes('contact')) kind = 'contact';
    else if (lower.includes('deal') || lower.includes('opportunit') || lower.includes('$'))
      kind = 'deal';
    else if (lower.includes('workflow') || lower.includes('[in_progress]') || lower.includes('[pending]'))
      kind = 'workflow';
    else if (lower.includes('[completed]')) kind = 'completed';
    else if (lower.includes('[blocked]')) kind = 'blocked';
    else if (lower.includes('r.i.s.e') || lower.includes('note')) kind = 'note';

    const node: TreeNode = {
      id: `mm_${counter++}`,
      label,
      indent,
      kind,
      shape,
      children: [],
      depth: 0,
    };

    if (!root) {
      root = node;
      stack.push(node);
      continue;
    }

    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];
    node.depth = parent.depth + 1;
    parent.children.push(node);
    stack.push(node);
  }

  if (!root) {
    return {
      diagramType: 'mindmap',
      direction: 'LR',
      nodes: [],
      edges: [],
      width: 800,
      height: 420,
      warnings: ['Add nodes below `mindmap` to render branches.'],
    };
  }

  // Assign tree Y positions bottom-up using leaf count
  const NODE_H = 44;
  const V_GAP = 18;
  const H_STEP = 250;

  const nodes: ParsedGraphNode[] = [];
  const edges: ParsedGraphEdge[] = [];
  let nextLeafY = 48;

  const layoutNode = (tn: TreeNode): number => {
    const textWidth = Math.min(240, Math.max(128, tn.label.length * 7.1 + 30));
    let centerY: number;

    if (tn.children.length === 0) {
      centerY = nextLeafY + NODE_H / 2;
      nextLeafY += NODE_H + V_GAP;
    } else {
      const childCenters = tn.children.map((child) => layoutNode(child));
      centerY = (childCenters[0] + childCenters[childCenters.length - 1]) / 2;
    }

    const x = 44 + tn.depth * H_STEP;
    const y = centerY - NODE_H / 2;

    nodes.push({
      id: tn.id,
      label: tn.label,
      kind: tn.kind,
      shape: tn.shape,
      x,
      y,
      width: textWidth,
      height: NODE_H,
      depth: tn.depth,
    });

    tn.children.forEach((child) => {
      edges.push({
        id: `e_${tn.id}_${child.id}`,
        from: tn.id,
        to: child.id,
        style: 'solid',
      });
    });

    return centerY;
  };

  layoutNode(root);

  const maxX = Math.max(820, ...nodes.map((n) => n.x + n.width + 60));
  const maxY = Math.max(400, ...nodes.map((n) => n.y + n.height + 50));

  return {
    diagramType: 'mindmap',
    direction: 'LR',
    nodes,
    edges,
    width: maxX,
    height: maxY,
    warnings: [],
  };
}

export function parseMermaidToGraph(source: string): ParsedGraphLayout {
  const trimmedSource = source.trim();
  if (!trimmedSource) {
    return {
      diagramType: 'flowchart',
      direction: 'LR',
      nodes: [],
      edges: [],
      width: 800,
      height: 400,
      warnings: ['Mermaid source is empty.'],
    };
  }

  const firstNonComment = trimmedSource
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('%%'));

  if (firstNonComment && /^mindmap\b/i.test(firstNonComment)) {
    return parseMindMapSource(trimmedSource);
  }

  let direction: 'LR' | 'TD' = 'LR';
  if (firstNonComment && /(TD|TB)\b/i.test(firstNonComment)) {
    direction = 'TD';
  }

  const nodeMap = new Map<
    string,
    {
      id: string;
      label: string;
      kind: GraphNodeKind;
      shape: ParsedGraphNode['shape'];
    }
  >();
  const edges: ParsedGraphEdge[] = [];
  const warnings: string[] = [];

  const ensureNode = (token: ReturnType<typeof parseNodeToken>) => {
    const existing = nodeMap.get(token.id);
    const label = token.label ?? existing?.label ?? token.id;
    const shape = token.shape ?? existing?.shape ?? 'rect';
    const kind =
      token.classTag || !existing
        ? inferKindFromIdOrClass(token.id, token.classTag, label)
        : existing.kind;
    nodeMap.set(token.id, { id: token.id, label, kind, shape });
  };

  const lines = trimmedSource.split('\n');
  for (const rawLine of lines) {
    const line = rawLine.trim().replace(/;$/, '');
    if (
      !line ||
      line.startsWith('%%') ||
      /^(flowchart|graph|subgraph|end|classDef|class|style)\b/i.test(line)
    ) {
      continue;
    }

    // Check edge syntax: A -->|label| B, A -.->|label| B, A ==>|label| B, A --> B, A -.-> B, A ==> B
    const edgeMatch =
      /^(.+?)\s+(-->|-\.->|==>)(?:\|([^|]+)\|)?\s+(.+)$/.exec(line);
    if (edgeMatch) {
      const [, leftRaw, arrow, edgeLabel, rightRaw] = edgeMatch;
      const leftToken = parseNodeToken(leftRaw);
      const rightToken = parseNodeToken(rightRaw);
      ensureNode(leftToken);
      ensureNode(rightToken);
      edges.push({
        id: `e_${edges.length}_${leftToken.id}_${rightToken.id}`,
        from: leftToken.id,
        to: rightToken.id,
        label: edgeLabel?.trim(),
        style:
          arrow === '-.->' ? 'dashed' : arrow === '==>' ? 'thick' : 'solid',
      });
      continue;
    }

    // Standalone node declaration
    const singleToken = parseNodeToken(line);
    if (singleToken.id) {
      ensureNode(singleToken);
    } else {
      warnings.push(`Skipped line: ${line}`);
    }
  }

  // Compute topological/BFS layer depth
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  nodeMap.forEach((_, id) => {
    inDegree.set(id, 0);
    adj.set(id, []);
  });
  edges.forEach((e) => {
    adj.get(e.from)?.push(e.to);
    inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1);
  });

  const depthMap = new Map<string, number>();
  const queue: string[] = [];
  nodeMap.forEach((_, id) => {
    if ((inDegree.get(id) ?? 0) === 0) {
      depthMap.set(id, 0);
      queue.push(id);
    }
  });

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    const d = depthMap.get(curr) ?? 0;
    for (const next of adj.get(curr) ?? []) {
      const prevD = depthMap.get(next) ?? -1;
      if (d + 1 > prevD && d < 12) {
        depthMap.set(next, d + 1);
        queue.push(next);
      }
    }
  }

  nodeMap.forEach((_, id) => {
    if (!depthMap.has(id)) depthMap.set(id, 0);
  });

  const layers = new Map<number, string[]>();
  nodeMap.forEach((_, id) => {
    const d = depthMap.get(id) ?? 0;
    const arr = layers.get(d) ?? [];
    arr.push(id);
    layers.set(d, arr);
  });

  const positionedNodes: ParsedGraphNode[] = [];
  const LAYER_KEYS = Array.from(layers.keys()).sort((a, b) => a - b);

  if (direction === 'LR') {
    const COL_WIDTH = 265;
    const ROW_HEIGHT = 76;
    LAYER_KEYS.forEach((layerIdx) => {
      const ids = layers.get(layerIdx) ?? [];
      ids.forEach((id, rowIdx) => {
        const meta = nodeMap.get(id)!;
        const w = Math.min(230, Math.max(138, meta.label.length * 6.8 + 28));
        positionedNodes.push({
          ...meta,
          x: 40 + layerIdx * COL_WIDTH,
          y: 44 + rowIdx * ROW_HEIGHT,
          width: w,
          height: 48,
          depth: layerIdx,
          entityRef: inferEntityRef(id),
        });
      });
    });
  } else {
    const COL_WIDTH = 225;
    const ROW_HEIGHT = 110;
    LAYER_KEYS.forEach((layerIdx) => {
      const ids = layers.get(layerIdx) ?? [];
      ids.forEach((id, colIdx) => {
        const meta = nodeMap.get(id)!;
        const w = Math.min(205, Math.max(135, meta.label.length * 6.8 + 28));
        positionedNodes.push({
          ...meta,
          x: 40 + colIdx * COL_WIDTH,
          y: 44 + layerIdx * ROW_HEIGHT,
          width: w,
          height: 48,
          depth: layerIdx,
          entityRef: inferEntityRef(id),
        });
      });
    });
  }

  const width = Math.max(
    860,
    ...positionedNodes.map((n) => n.x + n.width + 60)
  );
  const height = Math.max(
    440,
    ...positionedNodes.map((n) => n.y + n.height + 60)
  );

  return {
    diagramType: 'flowchart',
    direction,
    nodes: positionedNodes,
    edges,
    width,
    height,
    warnings,
  };
}
