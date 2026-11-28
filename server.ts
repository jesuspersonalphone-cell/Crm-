import 'dotenv/config';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

type AiProviderMode = 'openai_compatible' | 'custom_webhook' | 'gemini_bridge';

interface ExternalAiConfig {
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

interface RemoteWebhookConfig {
  enabled: boolean;
  url: string;
  events: string[];
  lastDispatchedAt: string | null;
  lastStatus: 'idle' | 'ok' | 'error';
  lastMessage: string | null;
}

type RemoteCommandType =
  | 'create_task'
  | 'add_itinerary_block'
  | 'update_daily_goal'
  | 'set_dnc'
  | 'broadcast_notice';

interface RemoteCommandRecord {
  id: string;
  type: RemoteCommandType;
  source: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'executed' | 'failed';
  createdAt: string;
  executedAt?: string;
  resultNote?: string;
}

interface CrmSnapshot {
  syncedAt: string;
  operatorName: string;
  operatorEmail: string;
  organizationName: string;
  dailyDialGoal: number;
  metrics: {
    accountsCount: number;
    contactsCount: number;
    dialableContactsCount: number;
    callsCount: number;
    todayCallsCount: number;
    openTasksCount: number;
    opportunitiesCount: number;
    pipelineValue: number;
  };
  accounts: Array<{ id: string; companyName: string; industry?: string; location?: string | null }>;
  openTasks: Array<{ id: string; title: string; dueDate: string; priority: string }>;
  opportunities: Array<{ id: string; name: string; stage: string; value: number }>;
}

// Server-side state (kept in memory; secrets never exposed to client)
let claimedRemoteToken: { salt: string; hash: string; hint: string } | null = null;

let externalAiConfig: ExternalAiConfig = {
  enabled: true,
  provider: process.env.EXTERNAL_AI_API_KEY ? 'openai_compatible' : 'gemini_bridge',
  label: 'External AI Assistant Bridge',
  endpointUrl: 'https://api.openai.com/v1/chat/completions',
  model: process.env.EXTERNAL_AI_API_KEY ? 'gpt-4o-mini' : 'gemini-2.5-flash',
  systemPrompt:
    'You are an executive B2B outbound SDR operations assistant connected to Aplus Global Outbound CRM. Provide concise, actionable recommendations grounded in the synced CRM snapshot.',
  capabilities: ['read_snapshot', 'summarize_calls', 'draft_followup', 'create_tasks'],
  lastTestedAt: null,
  lastTestStatus: 'untested',
  lastTestMessage: null,
  updatedAt: new Date().toISOString(),
};

let remoteWebhookConfig: RemoteWebhookConfig = {
  enabled: false,
  url: '',
  events: ['call.logged', 'task.created', 'deal.stage_changed', 'remote.heartbeat'],
  lastDispatchedAt: null,
  lastStatus: 'idle',
  lastMessage: null,
};

let latestCrmSnapshot: CrmSnapshot | null = null;
const remoteCommands: RemoteCommandRecord[] = [];

// Security helpers
function sha256Digest(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = sha256Digest(a);
  const bufB = sha256Digest(b);
  return crypto.timingSafeEqual(bufA, bufB);
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  let host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host.startsWith('::ffff:')) {
    host = host.slice(7);
  }
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::'
  ) {
    return true;
  }

  const ipVersion = net.isIP(host);
  if (ipVersion === 4) {
    const parts = host.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  } else if (ipVersion === 6) {
    if (
      host === '::1' ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd')
    ) {
      return true;
    }
  }
  return false;
}

function validateOutboundUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: 'Invalid URL format.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, reason: 'Only http:// and https:// endpoints are supported.' };
  }
  if (isPrivateOrLoopbackHost(parsed.hostname)) {
    return {
      ok: false,
      reason: 'Loopback, local, and private network addresses are blocked.',
    };
  }
  return { ok: true, url: parsed };
}

async function assertSafeOutboundUrl(rawUrl: string): Promise<URL> {
  const check = validateOutboundUrl(rawUrl);
  if (!check.ok) {
    throw new Error(check.reason);
  }
  const hostname = check.url.hostname.replace(/^\[|\]$/g, '');
  if (!net.isIP(hostname)) {
    const resolved = await dns.lookup(hostname, { all: true }).catch(() => []);
    for (const entry of resolved) {
      if (isPrivateOrLoopbackHost(entry.address)) {
        throw new Error('Target hostname resolves to a blocked private or loopback IP.');
      }
    }
  }
  return check.url;
}

function createSignedSessionToken(operatorName: string): { token: string; expiresAt: string } {
  const expMs = Date.now() + 60 * 60 * 1000;
  const payload = Buffer.from(
    JSON.stringify({ sub: operatorName, exp: expMs, jti: crypto.randomUUID() }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return {
    token: `${payload}.${sig}`,
    expiresAt: new Date(expMs).toISOString(),
  };
}

function verifySignedSessionToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  if (!safeEqualString(sig, expectedSig)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      exp?: number;
    };
    return typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function verifyBearerAccess(token: string): { valid: boolean; kind: 'session' | 'env_remote' | 'claimed_remote' | null } {
  if (!token) return { valid: false, kind: null };
  if (verifySignedSessionToken(token)) {
    return { valid: true, kind: 'session' };
  }
  const envRemote = process.env.REMOTE_MGMT_TOKEN?.trim();
  if (envRemote && safeEqualString(token, envRemote)) {
    return { valid: true, kind: 'env_remote' };
  }
  if (claimedRemoteToken) {
    const derived = crypto
      .scryptSync(token, claimedRemoteToken.salt, 32)
      .toString('hex');
    if (safeEqualString(derived, claimedRemoteToken.hash)) {
      return { valid: true, kind: 'claimed_remote' };
    }
  }
  return { valid: false, kind: null };
}

function requireApiAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.header('authorization') ?? '';
  const bearer = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : (req.header('x-crm-remote-token') ?? '').trim();

  const check = verifyBearerAccess(bearer);
  if (!check.valid) {
    res.status(401).json({
      error: 'Unauthorized. Provide a valid Bearer session or Remote Management token.',
    });
    return;
  }
  next();
}

// Zod request schemas
const sessionRequestSchema = z.object({
  operatorName: z.string().min(1).max(120).optional(),
  operatorPin: z.string().max(32).optional(),
});

const aiConfigUpdateSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(['openai_compatible', 'custom_webhook', 'gemini_bridge']),
  label: z.string().min(1).max(100),
  endpointUrl: z.string().max(500).optional().default(''),
  model: z.string().min(1).max(100),
  systemPrompt: z.string().max(2000).optional().default(''),
  capabilities: z.array(z.string().min(1).max(60)).max(12),
});

const aiInvokeSchema = z.object({
  prompt: z.string().min(1).max(4000),
  includeSnapshot: z.boolean().optional().default(true),
  contextOverride: z.string().max(4000).optional(),
});

const remoteWebhookSchema = z.object({
  enabled: z.boolean(),
  url: z.string().max(500),
  events: z.array(z.string().min(1).max(60)).max(16),
});

const remoteCommandCreateSchema = z.object({
  type: z.enum([
    'create_task',
    'add_itinerary_block',
    'update_daily_goal',
    'set_dnc',
    'broadcast_notice',
  ]),
  source: z.string().min(1).max(100).optional().default('External API'),
  payload: z.record(z.string(), z.unknown()),
});

const remoteCommandAckSchema = z.object({
  status: z.enum(['executed', 'failed']),
  resultNote: z.string().max(500).optional(),
});

const snapshotSchema = z.object({
  operatorName: z.string().min(1).max(120),
  operatorEmail: z.string().max(160),
  organizationName: z.string().min(1).max(120),
  dailyDialGoal: z.number().int().min(1).max(500),
  metrics: z.object({
    accountsCount: z.number().int().min(0),
    contactsCount: z.number().int().min(0),
    dialableContactsCount: z.number().int().min(0),
    callsCount: z.number().int().min(0),
    todayCallsCount: z.number().int().min(0),
    openTasksCount: z.number().int().min(0),
    opportunitiesCount: z.number().int().min(0),
    pipelineValue: z.number().min(0),
  }),
  accounts: z
    .array(
      z.object({
        id: z.string(),
        companyName: z.string(),
        industry: z.string().optional(),
        location: z.string().nullable().optional(),
      })
    )
    .max(250),
  openTasks: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        dueDate: z.string(),
        priority: z.string(),
      })
    )
    .max(250),
  opportunities: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        stage: z.string(),
        value: z.number(),
      })
    )
    .max(250),
});

function buildEnvReadiness() {
  return {
    externalAiKeyConfigured: Boolean(process.env.EXTERNAL_AI_API_KEY?.trim()),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    remoteTokenConfigured: Boolean(process.env.REMOTE_MGMT_TOKEN?.trim()),
    claimedTokenActive: Boolean(claimedRemoteToken),
    claimedTokenHint: claimedRemoteToken?.hint ?? null,
    webhookSecretConfigured: Boolean(process.env.REMOTE_WEBHOOK_SECRET?.trim()),
    operatorPasscodeRequired: Boolean(process.env.CRM_OPERATOR_PASSCODE?.trim()),
  };
}

async function runAssistantCall(prompt: string, contextText: string): Promise<{ reply: string; modelUsed: string }> {
  const systemText = [externalAiConfig.systemPrompt, contextText].filter(Boolean).join('\n\n');

  if (externalAiConfig.provider === 'gemini_bridge') {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured in server Secrets.');
    }
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: externalAiConfig.model || 'gemini-2.5-flash',
      contents: `${systemText}\n\nOperator Request: ${prompt}`,
    });
    return {
      reply: response.text || 'No response returned by Gemini bridge.',
      modelUsed: externalAiConfig.model || 'gemini-2.5-flash',
    };
  }

  const safeUrl = await assertSafeOutboundUrl(externalAiConfig.endpointUrl);

  const extKey = process.env.EXTERNAL_AI_API_KEY?.trim();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (extKey) {
    headers.Authorization = `Bearer ${extKey}`;
  }

  const body =
    externalAiConfig.provider === 'openai_compatible'
      ? {
          model: externalAiConfig.model || 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemText },
            { role: 'user', content: prompt },
          ],
          temperature: 0.3,
        }
      : {
          source: 'aplus-crm',
          model: externalAiConfig.model,
          systemPrompt: externalAiConfig.systemPrompt,
          crmContext: contextText,
          prompt,
        };

  const resp = await fetch(safeUrl.toString(), {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`External AI endpoint returned HTTP ${resp.status}: ${errText.slice(0, 180)}`);
  }

  const data = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    reply?: string;
    output?: string;
    text?: string;
    message?: string;
  };

  const replyText =
    data.choices?.[0]?.message?.content ||
    data.reply ||
    data.output ||
    data.text ||
    data.message ||
    JSON.stringify(data, null, 2);

  return {
    reply: replyText,
    modelUsed: externalAiConfig.model,
  };
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // 1. Health & Env Readiness (no secrets returned)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'aplus-crm-api-bridge',
      timestamp: new Date().toISOString(),
      env: buildEnvReadiness(),
    });
  });

  // 2. Browser Workspace Session Token (held in React memory, never localStorage)
  app.post('/api/remote/session', (req: Request, res: Response) => {
    const origin = req.header('origin');
    const host = req.header('x-forwarded-host') || req.header('host');
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          res.status(403).json({ error: 'Cross-origin session requests are not permitted.' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'Invalid Origin header.' });
        return;
      }
    }

    const parsed = sessionRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid session request payload.' });
      return;
    }

    const requiredPasscode = process.env.CRM_OPERATOR_PASSCODE?.trim();
    if (requiredPasscode) {
      const provided = parsed.data.operatorPin?.trim() ?? '';
      if (!provided || !safeEqualString(provided, requiredPasscode)) {
        res.status(401).json({ error: 'Valid operator passcode is required.' });
        return;
      }
    }

    const session = createSignedSessionToken(parsed.data.operatorName || 'Jesus Valenzuela');
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      env: buildEnvReadiness(),
    });
  });

  // 3. Claim or Rotate Remote Management Bearer Token (when REMOTE_MGMT_TOKEN env is unset)
  app.post('/api/remote/claim-token', requireApiAuth, (_req: Request, res: Response) => {
    const rawToken = `aplus_rmt_${crypto.randomBytes(24).toString('base64url')}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(rawToken, salt, 32).toString('hex');
    const hint = `${rawToken.slice(0, 14)}...${rawToken.slice(-4)}`;

    claimedRemoteToken = { salt, hash, hint };
    res.json({
      token: rawToken,
      hint,
      note: 'Copy this token now. Only its salted scrypt hash is retained in server memory.',
      env: buildEnvReadiness(),
    });
  });

  // 4. External AI Assistant Config & Bridge
  app.get('/api/connections/ai-assistant', requireApiAuth, (_req: Request, res: Response) => {
    res.json({
      config: externalAiConfig,
      env: buildEnvReadiness(),
    });
  });

  app.put('/api/connections/ai-assistant', requireApiAuth, (req: Request, res: Response) => {
    const parsed = aiConfigUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid AI assistant config.' });
      return;
    }

    if (parsed.data.provider !== 'gemini_bridge') {
      if (!parsed.data.endpointUrl?.trim()) {
        res.status(400).json({ error: 'Endpoint URL is required for external AI providers.' });
        return;
      }
      const check = validateOutboundUrl(parsed.data.endpointUrl);
      if (!check.ok) {
        res.status(400).json({ error: check.reason });
        return;
      }
    }

    externalAiConfig = {
      ...externalAiConfig,
      enabled: parsed.data.enabled,
      provider: parsed.data.provider,
      label: parsed.data.label.trim(),
      endpointUrl: parsed.data.endpointUrl?.trim() ?? '',
      model: parsed.data.model.trim(),
      systemPrompt: parsed.data.systemPrompt?.trim() ?? externalAiConfig.systemPrompt,
      capabilities: parsed.data.capabilities,
      updatedAt: new Date().toISOString(),
    };

    res.json({ config: externalAiConfig, env: buildEnvReadiness() });
  });

  app.post('/api/connections/ai-assistant/test', requireApiAuth, async (_req: Request, res: Response) => {
    const started = Date.now();
    try {
      const result = await runAssistantCall(
        'Reply with "CRM Bridge Online" and confirm readiness in one short sentence.',
        'Health check ping from Aplus Global Outbound CRM.'
      );
      const latencyMs = Date.now() - started;
      externalAiConfig = {
        ...externalAiConfig,
        lastTestedAt: new Date().toISOString(),
        lastTestStatus: 'ok',
        lastTestMessage: `Verified (${latencyMs}ms · ${result.modelUsed})`,
      };
      res.json({
        ok: true,
        latencyMs,
        reply: result.reply,
        config: externalAiConfig,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Connection test failed.';
      externalAiConfig = {
        ...externalAiConfig,
        lastTestedAt: new Date().toISOString(),
        lastTestStatus: 'error',
        lastTestMessage: message,
      };
      res.status(502).json({
        ok: false,
        error: message,
        config: externalAiConfig,
      });
    }
  });

  app.post('/api/connections/ai-assistant/invoke', requireApiAuth, async (req: Request, res: Response) => {
    if (!externalAiConfig.enabled) {
      res.status(400).json({ error: 'External AI Assistant connection is currently disabled.' });
      return;
    }

    const parsed = aiInvokeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid prompt payload.' });
      return;
    }

    const snapshotContext =
      parsed.data.includeSnapshot && latestCrmSnapshot
        ? `Live CRM Snapshot (synced ${latestCrmSnapshot.syncedAt}):
- Operator: ${latestCrmSnapshot.operatorName} (${latestCrmSnapshot.organizationName})
- Calls Today: ${latestCrmSnapshot.metrics.todayCallsCount}/${latestCrmSnapshot.dailyDialGoal} goal (${latestCrmSnapshot.metrics.callsCount} total calls)
- Accounts: ${latestCrmSnapshot.metrics.accountsCount}, Dialable Contacts: ${latestCrmSnapshot.metrics.dialableContactsCount}/${latestCrmSnapshot.metrics.contactsCount}
- Open Tasks: ${latestCrmSnapshot.metrics.openTasksCount}
- Pipeline: ${latestCrmSnapshot.metrics.opportunitiesCount} deals ($${latestCrmSnapshot.metrics.pipelineValue.toLocaleString()})
- Top Deals: ${latestCrmSnapshot.opportunities.slice(0, 5).map((o) => `${o.name} [${o.stage}, $${o.value}]`).join('; ') || 'None'}
- Due Tasks: ${latestCrmSnapshot.openTasks.slice(0, 5).map((t) => `${t.title} (due ${t.dueDate})`).join('; ') || 'None'}`
        : '';

    const fullContext = [snapshotContext, parsed.data.contextOverride ?? '']
      .filter(Boolean)
      .join('\n\n');

    const started = Date.now();
    try {
      const result = await runAssistantCall(parsed.data.prompt, fullContext);
      res.json({
        ok: true,
        reply: result.reply,
        provider: externalAiConfig.provider,
        model: result.modelUsed,
        latencyMs: Date.now() - started,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Assistant invocation failed.',
      });
    }
  });

  // 5. Remote Management Outbound Webhook
  app.get('/api/connections/remote-webhook', requireApiAuth, (_req: Request, res: Response) => {
    res.json({ webhook: remoteWebhookConfig, env: buildEnvReadiness() });
  });

  app.put('/api/connections/remote-webhook', requireApiAuth, (req: Request, res: Response) => {
    const parsed = remoteWebhookSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid webhook configuration.' });
      return;
    }

    if (parsed.data.url.trim()) {
      const urlCheck = validateOutboundUrl(parsed.data.url);
      if (!urlCheck.ok) {
        res.status(400).json({ error: urlCheck.reason });
        return;
      }
    } else if (parsed.data.enabled) {
      res.status(400).json({ error: 'Provide a valid https:// webhook URL before enabling.' });
      return;
    }

    remoteWebhookConfig = {
      ...remoteWebhookConfig,
      enabled: parsed.data.enabled,
      url: parsed.data.url.trim(),
      events: parsed.data.events,
    };
    res.json({ webhook: remoteWebhookConfig });
  });

  app.post('/api/connections/remote-webhook/dispatch', requireApiAuth, async (req: Request, res: Response) => {
    if (!remoteWebhookConfig.url) {
      res.status(400).json({ error: 'Configure a Remote Management Webhook URL first.' });
      return;
    }
    let safeWebhookUrl: URL;
    try {
      safeWebhookUrl = await assertSafeOutboundUrl(remoteWebhookConfig.url);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid webhook URL.' });
      return;
    }

    const eventName =
      typeof req.body?.event === 'string' && req.body.event.trim()
        ? req.body.event.trim()
        : 'remote.heartbeat';

    const payload = JSON.stringify({
      event: eventName,
      timestamp: new Date().toISOString(),
      source: 'aplus-global-outbound-crm',
      snapshot: latestCrmSnapshot,
      data: req.body?.data ?? {},
    });

    const signingKey = process.env.REMOTE_WEBHOOK_SECRET?.trim() || SESSION_SECRET;
    const signature = crypto
      .createHmac('sha256', signingKey)
      .update(payload)
      .digest('hex');

    try {
      const resp = await fetch(safeWebhookUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Aplus-Event': eventName,
          'X-Aplus-Signature': `sha256=${signature}`,
        },
        body: payload,
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });

      remoteWebhookConfig = {
        ...remoteWebhookConfig,
        lastDispatchedAt: new Date().toISOString(),
        lastStatus: resp.ok ? 'ok' : 'error',
        lastMessage: `HTTP ${resp.status} (${eventName})`,
      };

      res.status(resp.ok ? 200 : 502).json({
        ok: resp.ok,
        status: resp.status,
        webhook: remoteWebhookConfig,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Webhook delivery failed.';
      remoteWebhookConfig = {
        ...remoteWebhookConfig,
        lastDispatchedAt: new Date().toISOString(),
        lastStatus: 'error',
        lastMessage: msg,
      };
      res.status(502).json({ ok: false, error: msg, webhook: remoteWebhookConfig });
    }
  });

  // 6. Remote Management Snapshot & Inbound Command Queue
  app.get('/api/remote/snapshot', requireApiAuth, (_req: Request, res: Response) => {
    res.json({
      snapshot: latestCrmSnapshot,
      pendingCommands: remoteCommands.filter((c) => c.status === 'pending').length,
    });
  });

  app.post('/api/remote/snapshot', requireApiAuth, (req: Request, res: Response) => {
    const parsed = snapshotSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid CRM snapshot.' });
      return;
    }
    latestCrmSnapshot = {
      ...parsed.data,
      syncedAt: new Date().toISOString(),
    };
    res.json({ ok: true, syncedAt: latestCrmSnapshot.syncedAt });
  });

  app.get('/api/remote/commands', requireApiAuth, (req: Request, res: Response) => {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'all';
    const items =
      statusFilter === 'all'
        ? remoteCommands
        : remoteCommands.filter((c) => c.status === statusFilter);
    res.json({ commands: items.slice(0, 50) });
  });

  app.post('/api/remote/commands', requireApiAuth, (req: Request, res: Response) => {
    const parsed = remoteCommandCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid remote command.' });
      return;
    }

    const command: RemoteCommandRecord = {
      id: `cmd_${crypto.randomUUID().slice(0, 12)}`,
      type: parsed.data.type,
      source: parsed.data.source,
      payload: parsed.data.payload,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    remoteCommands.unshift(command);
    if (remoteCommands.length > 100) {
      remoteCommands.length = 100;
    }

    res.status(201).json({ command });
  });

  app.post('/api/remote/commands/:id/ack', requireApiAuth, (req: Request, res: Response) => {
    const parsed = remoteCommandAckSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid acknowledgment payload.' });
      return;
    }
    const target = remoteCommands.find((c) => c.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Remote command not found.' });
      return;
    }
    target.status = parsed.data.status;
    target.executedAt = new Date().toISOString();
    target.resultNote = parsed.data.resultNote;
    res.json({ command: target });
  });

  // 7. OpenAPI / External AI Assistant Tool Schema Discovery
  app.get('/api/remote/schema', requireApiAuth, (req: Request, res: Response) => {
    const baseUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL
        : `${req.protocol}://${req.get('host')}`;

    res.json({
      schemaVersion: '1.0.0',
      service: 'Aplus Global Outbound Remote CRM API',
      baseUrl,
      authentication: {
        type: 'http',
        scheme: 'bearer',
        header: 'Authorization: Bearer <REMOTE_MGMT_TOKEN>',
      },
      endpoints: [
        {
          method: 'GET',
          path: '/api/remote/snapshot',
          description: 'Read synced CRM pipeline, open follow-up tasks, dial metrics, and account directory.',
        },
        {
          method: 'POST',
          path: '/api/remote/commands',
          description: 'Dispatch a remote management command into the active CRM workspace.',
          supportedCommandTypes: [
            {
              type: 'create_task',
              examplePayload: { title: 'Follow up with Marcus Delgado', dueDate: '2026-12-01', priority: 'high' },
            },
            {
              type: 'add_itinerary_block',
              examplePayload: { time: '14:00', durationMinutes: 30, title: 'AI-Scheduled Callback Sprint', category: 'dial_block' },
            },
            {
              type: 'update_daily_goal',
              examplePayload: { goal: 35 },
            },
            {
              type: 'set_dnc',
              examplePayload: { contactId: 'con-207', doNotCall: true },
            },
            {
              type: 'broadcast_notice',
              examplePayload: { message: 'Afternoon priority list updated remotely.' },
            },
          ],
        },
        {
          method: 'POST',
          path: '/api/connections/ai-assistant/invoke',
          description: 'Ask the connected AI assistant a CRM-grounded question.',
          exampleBody: { prompt: 'Summarize today’s top 3 deals and overdue follow-ups.', includeSnapshot: true },
        },
      ],
    });
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aplus CRM server listening on http://0.0.0.0:${PORT}`);
  });
}

void createServer();
