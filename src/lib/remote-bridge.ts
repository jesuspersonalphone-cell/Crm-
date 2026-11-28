import { useCRMStore } from '@/store';
import { generateId } from '@/lib/utils';

export type AiProviderMode = 'openai_compatible' | 'custom_webhook' | 'gemini_bridge';

export interface EnvReadiness {
  externalAiKeyConfigured: boolean;
  geminiConfigured: boolean;
  remoteTokenConfigured: boolean;
  claimedTokenActive: boolean;
  claimedTokenHint: string | null;
  webhookSecretConfigured: boolean;
  operatorPasscodeRequired: boolean;
}

export interface ExternalAiConfig {
  enabled: boolean;
  provider: AiProviderMode;
  label: string;
  endpointUrl: string;
  model: string;
  systemPrompt: string;
  capabilities: string[];
  lastTestedAt: string | null;
  lastTestStatus: 'untested' | 'ok' | 'error';
  lastTestMessage: string | null;
  updatedAt: string;
}

export interface RemoteWebhookConfig {
  enabled: boolean;
  url: string;
  events: string[];
  lastDispatchedAt: string | null;
  lastStatus: 'idle' | 'ok' | 'error';
  lastMessage: string | null;
}

export type RemoteCommandType =
  | 'create_task'
  | 'add_itinerary_block'
  | 'update_daily_goal'
  | 'set_dnc'
  | 'broadcast_notice';

export interface RemoteCommandRecord {
  id: string;
  type: RemoteCommandType;
  source: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'executed' | 'failed';
  createdAt: string;
  executedAt?: string;
  resultNote?: string;
}

// Keep Bearer session token strictly in memory (never localStorage/sessionStorage)
let memorySessionToken: string | null = null;
let memoryTokenExpiresAtMs = 0;

export function clearMemoryApiSession(): void {
  memorySessionToken = null;
  memoryTokenExpiresAtMs = 0;
}

export async function ensureApiSession(
  operatorName?: string,
  operatorPin?: string
): Promise<string> {
  if (memorySessionToken && Date.now() < memoryTokenExpiresAtMs - 30000) {
    return memorySessionToken;
  }

  const res = await fetch('/api/remote/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ operatorName, operatorPin }),
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Failed to establish API session (${res.status})`);
  }

  const data = (await res.json()) as { token: string; expiresAt: string };
  memorySessionToken = data.token;
  memoryTokenExpiresAtMs = new Date(data.expiresAt).getTime();
  return data.token;
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const state = useCRMStore.getState();
  const token = await ensureApiSession(
    state.auth.user?.name || state.settings.ownerName
  );

  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res = await fetch(path, { ...options, headers });
  if (res.status === 401) {
    clearMemoryApiSession();
    const freshToken = await ensureApiSession(
      state.auth.user?.name || state.settings.ownerName
    );
    headers.set('Authorization', `Bearer ${freshToken}`);
    res = await fetch(path, { ...options, headers });
  }

  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(json.error || `API request failed (${res.status})`);
  }
  return json;
}

export async function fetchApiHealth(): Promise<{
  ok: boolean;
  service: string;
  timestamp: string;
  env: EnvReadiness;
}> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error(`Health check failed (${res.status})`);
  }
  return (await res.json()) as {
    ok: boolean;
    service: string;
    timestamp: string;
    env: EnvReadiness;
  };
}

export function fetchAiConnection() {
  return apiFetch<{ config: ExternalAiConfig; env: EnvReadiness }>(
    '/api/connections/ai-assistant'
  );
}

export function saveAiConnection(payload: {
  enabled: boolean;
  provider: AiProviderMode;
  label: string;
  endpointUrl: string;
  model: string;
  systemPrompt: string;
  capabilities: string[];
}) {
  return apiFetch<{ config: ExternalAiConfig; env: EnvReadiness }>(
    '/api/connections/ai-assistant',
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
}

export function testAiConnection() {
  return apiFetch<{
    ok: boolean;
    latencyMs: number;
    reply: string;
    config: ExternalAiConfig;
  }>('/api/connections/ai-assistant/test', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function invokeAiAssistant(prompt: string, includeSnapshot = true) {
  return apiFetch<{
    ok: boolean;
    reply: string;
    provider: AiProviderMode;
    model: string;
    latencyMs: number;
  }>('/api/connections/ai-assistant/invoke', {
    method: 'POST',
    body: JSON.stringify({ prompt, includeSnapshot }),
  });
}

export function fetchRemoteWebhook() {
  return apiFetch<{ webhook: RemoteWebhookConfig; env: EnvReadiness }>(
    '/api/connections/remote-webhook'
  );
}

export function saveRemoteWebhook(payload: {
  enabled: boolean;
  url: string;
  events: string[];
}) {
  return apiFetch<{ webhook: RemoteWebhookConfig }>(
    '/api/connections/remote-webhook',
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
}

export function dispatchRemoteWebhook(event = 'remote.heartbeat', data: Record<string, unknown> = {}) {
  return apiFetch<{
    ok: boolean;
    status: number;
    webhook: RemoteWebhookConfig;
  }>('/api/connections/remote-webhook/dispatch', {
    method: 'POST',
    body: JSON.stringify({ event, data }),
  });
}

export function claimRemoteToken() {
  return apiFetch<{
    token: string;
    hint: string;
    note: string;
    env: EnvReadiness;
  }>('/api/remote/claim-token', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function fetchRemoteSchema() {
  return apiFetch<{
    schemaVersion: string;
    service: string;
    baseUrl: string;
    authentication: { type: string; scheme: string; header: string };
    endpoints: Array<Record<string, unknown>>;
  }>('/api/remote/schema');
}

export function fetchRemoteCommands(status: 'all' | 'pending' = 'all') {
  return apiFetch<{ commands: RemoteCommandRecord[] }>(
    `/api/remote/commands?status=${encodeURIComponent(status)}`
  );
}

export function enqueueRemoteCommand(payload: {
  type: RemoteCommandType;
  source: string;
  payload: Record<string, unknown>;
}) {
  return apiFetch<{ command: RemoteCommandRecord }>('/api/remote/commands', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function ackRemoteCommand(
  id: string,
  status: 'executed' | 'failed',
  resultNote?: string
) {
  return apiFetch<{ command: RemoteCommandRecord }>(
    `/api/remote/commands/${encodeURIComponent(id)}/ack`,
    {
      method: 'POST',
      body: JSON.stringify({ status, resultNote }),
    }
  );
}

export async function syncCrmSnapshotToServer(): Promise<{ ok: boolean; syncedAt: string }> {
  const s = useCRMStore.getState();
  const now = new Date();
  const todayCallsCount = s.calls.filter((c) => {
    const d = new Date(c.startedAt);
    return (
      !Number.isNaN(d.getTime()) &&
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }).length;

  const pipelineValue = s.opportunities
    .filter((o) => o.stage !== 'Closed Lost')
    .reduce((sum, o) => sum + o.value, 0);

  return apiFetch<{ ok: boolean; syncedAt: string }>('/api/remote/snapshot', {
    method: 'POST',
    body: JSON.stringify({
      operatorName: s.auth.user?.name || s.settings.ownerName,
      operatorEmail: s.auth.user?.email || s.settings.ownerEmail,
      organizationName: s.settings.organizationName || 'Aplus Global Outbound',
      dailyDialGoal: s.dailyDialGoal,
      metrics: {
        accountsCount: s.accounts.length,
        contactsCount: s.contacts.length,
        dialableContactsCount: s.contacts.filter((c) => !c.doNotCall).length,
        callsCount: s.calls.length,
        todayCallsCount,
        openTasksCount: s.tasks.filter((t) => !t.completed).length,
        opportunitiesCount: s.opportunities.length,
        pipelineValue,
      },
      accounts: s.accounts.slice(0, 100).map((a) => ({
        id: a.id,
        companyName: a.companyName,
        industry: a.industry,
        location: a.location,
      })),
      openTasks: s.tasks
        .filter((t) => !t.completed)
        .slice(0, 100)
        .map((t) => ({
          id: t.id,
          title: t.title,
          dueDate: t.dueDate,
          priority: t.priority,
        })),
      opportunities: s.opportunities.slice(0, 100).map((o) => ({
        id: o.id,
        name: o.name,
        stage: o.stage,
        value: o.value,
      })),
    }),
  });
}

export function applyRemoteCommandToStore(cmd: RemoteCommandRecord): string {
  const store = useCRMStore.getState();
  const p = cmd.payload ?? {};
  const today = new Date().toISOString().slice(0, 10);

  switch (cmd.type) {
    case 'create_task': {
      const title =
        typeof p.title === 'string' && p.title.trim()
          ? p.title.trim()
          : 'Remote AI Follow-Up Task';
      const dueDate =
        typeof p.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.dueDate)
          ? p.dueDate
          : today;
      const priority =
        p.priority === 'high' || p.priority === 'low' ? p.priority : 'medium';
      const accountId =
        typeof p.accountId === 'string' ? p.accountId : store.accounts[0]?.id;
      store.addTask({
        id: generateId(),
        title,
        dueDate,
        priority,
        category: 'follow_up',
        accountId,
        assignedTo: store.settings.ownerName,
        notes: `Queued remotely by ${cmd.source}`,
        completed: false,
        createdAt: new Date().toISOString(),
      });
      return `Created follow-up task "${title}" (due ${dueDate}).`;
    }

    case 'add_itinerary_block': {
      const title =
        typeof p.title === 'string' && p.title.trim()
          ? p.title.trim()
          : 'Remote Scheduled Call Block';
      const time =
        typeof p.time === 'string' && /^\d{2}:\d{2}$/.test(p.time)
          ? p.time
          : '14:00';
      const durationMinutes =
        typeof p.durationMinutes === 'number' && p.durationMinutes > 0
          ? Math.min(240, Math.round(p.durationMinutes))
          : 30;
      store.addItineraryItem({
        id: generateId(),
        time,
        durationMinutes,
        title,
        category: 'dial_block',
        notes: `Scheduled remotely via ${cmd.source}`,
        completed: false,
        priority: 'high',
      });
      return `Added itinerary block "${title}" at ${time}.`;
    }

    case 'update_daily_goal': {
      const goalVal = Number(p.goal);
      if (!Number.isFinite(goalVal) || goalVal < 1) {
        throw new Error('Invalid goal value in update_daily_goal payload.');
      }
      store.setDailyDialGoal(goalVal);
      return `Updated daily dial target to ${Math.round(goalVal)} calls.`;
    }

    case 'set_dnc': {
      const contactId = typeof p.contactId === 'string' ? p.contactId : '';
      const target = store.contacts.find((c) => c.id === contactId);
      if (!target) {
        throw new Error(`Contact "${contactId}" not found.`);
      }
      const dncFlag = p.doNotCall !== false;
      store.updateContact(target.id, {
        doNotCall: dncFlag,
        consentStatus: dncFlag ? 'Do Not Call' : 'Verified Direct',
      });
      return `Updated DNC flag for ${target.name} to ${String(dncFlag)}.`;
    }

    case 'broadcast_notice': {
      const msg =
        typeof p.message === 'string' && p.message.trim()
          ? p.message.trim()
          : 'Remote management sync check received.';
      store.addActivity({
        id: generateId(),
        type: 'Remote Management Notice',
        date: new Date().toISOString(),
        owner: cmd.source,
        notes: msg,
        outcome: 'Applied to workspace activity log',
        createdAt: new Date().toISOString(),
      });
      return `Logged remote notice: "${msg}"`;
    }

    default:
      throw new Error(`Unsupported command type: ${String(cmd.type)}`);
  }
}

export async function pollAndExecutePendingRemoteCommands(): Promise<
  Array<{ id: string; status: 'executed' | 'failed'; note: string }>
> {
  const { commands } = await fetchRemoteCommands('pending');
  const results: Array<{ id: string; status: 'executed' | 'failed'; note: string }> = [];

  for (const cmd of commands) {
    try {
      const note = applyRemoteCommandToStore(cmd);
      await ackRemoteCommand(cmd.id, 'executed', note);
      results.push({ id: cmd.id, status: 'executed', note });
    } catch (err) {
      const note = err instanceof Error ? err.message : 'Execution error';
      await ackRemoteCommand(cmd.id, 'failed', note).catch(() => undefined);
      results.push({ id: cmd.id, status: 'failed', note });
    }
  }

  return results;
}
