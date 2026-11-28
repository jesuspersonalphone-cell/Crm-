import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Play,
  Plug,
  Radio,
  RefreshCw,
  Send,
  Terminal,
  Webhook,
  XCircle,
} from 'lucide-react';
import { useCRMStore } from '@/store';
import {
  AiProviderMode,
  EnvReadiness,
  ExternalAiConfig,
  RemoteCommandRecord,
  RemoteWebhookConfig,
  claimRemoteToken,
  dispatchRemoteWebhook,
  enqueueRemoteCommand,
  fetchAiConnection,
  fetchApiHealth,
  fetchRemoteCommands,
  fetchRemoteSchema,
  fetchRemoteWebhook,
  invokeAiAssistant,
  pollAndExecutePendingRemoteCommands,
  saveAiConnection,
  saveRemoteWebhook,
  syncCrmSnapshotToServer,
  testAiConnection,
} from '@/lib/remote-bridge';
import { cn, formatDateTime } from '@/lib/utils';

type IntegrationsTab = 'ai_remote' | 'providers';

const AI_CAPABILITIES = [
  { id: 'read_snapshot', label: 'Read CRM Snapshot' },
  { id: 'summarize_calls', label: 'Summarize Call Velocity' },
  { id: 'draft_followup', label: 'Draft Follow-Ups' },
  { id: 'create_tasks', label: 'Create Remote Tasks' },
];

const WEBHOOK_EVENTS = [
  'call.logged',
  'task.created',
  'deal.stage_changed',
  'remote.heartbeat',
];

export function IntegrationsView() {
  const { integrations, updateIntegration } = useCRMStore();

  const [activeTab, setActiveTab] = useState<IntegrationsTab>('ai_remote');
  const [loadingBridge, setLoadingBridge] = useState(true);
  const [bridgeError, setBridgeError] = useState<string | null>(null);
  const [bridgeStatus, setBridgeStatus] = useState<string | null>(null);

  const [envInfo, setEnvInfo] = useState<EnvReadiness | null>(null);
  const [aiConfig, setAiConfig] = useState<ExternalAiConfig | null>(null);
  const [webhookConfig, setWebhookConfig] = useState<RemoteWebhookConfig | null>(null);
  const [commands, setCommands] = useState<RemoteCommandRecord[]>([]);
  const [schemaJson, setSchemaJson] = useState<string | null>(null);
  const [showSchema, setShowSchema] = useState(false);

  // Editable AI assistant connection form (metadata only — keys live on server)
  const [aiEnabled, setAiEnabled] = useState(true);
  const [aiProvider, setAiProvider] = useState<AiProviderMode>('gemini_bridge');
  const [aiLabel, setAiLabel] = useState('External AI Assistant Bridge');
  const [aiEndpoint, setAiEndpoint] = useState('https://api.openai.com/v1/chat/completions');
  const [aiModel, setAiModel] = useState('gemini-2.5-flash');
  const [aiSystemPrompt, setAiSystemPrompt] = useState('');
  const [aiCapabilities, setAiCapabilities] = useState<string[]>([
    'read_snapshot',
    'summarize_calls',
    'draft_followup',
    'create_tasks',
  ]);
  const [savingAi, setSavingAi] = useState(false);
  const [testingAi, setTestingAi] = useState(false);

  // Live AI invocation tester
  const [promptInput, setPromptInput] = useState(
    'Analyze our current pipeline and open tasks, and recommend the top 2 outbound priorities for today.'
  );
  const [invokingAi, setInvokingAi] = useState(false);
  const [aiReply, setAiReply] = useState<{
    text: string;
    model: string;
    latencyMs: number;
  } | null>(null);

  // Remote management token + webhook form
  const [claimedRawToken, setClaimedRawToken] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [webhookEnabled, setWebhookEnabled] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookEvents, setWebhookEvents] = useState<string[]>(WEBHOOK_EVENTS);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [dispatchingWebhook, setDispatchingWebhook] = useState(false);
  const [pollingCommands, setPollingCommands] = useState(false);
  const [syncingSnapshot, setSyncingSnapshot] = useState(false);

  const loadBridgeState = useCallback(async () => {
    setLoadingBridge(true);
    setBridgeError(null);
    try {
      const [health, aiRes, whRes, cmdRes] = await Promise.all([
        fetchApiHealth(),
        fetchAiConnection(),
        fetchRemoteWebhook(),
        fetchRemoteCommands('all'),
      ]);

      setEnvInfo(aiRes.env ?? health.env);
      setAiConfig(aiRes.config);
      setAiEnabled(aiRes.config.enabled);
      setAiProvider(aiRes.config.provider);
      setAiLabel(aiRes.config.label);
      setAiEndpoint(aiRes.config.endpointUrl);
      setAiModel(aiRes.config.model);
      setAiSystemPrompt(aiRes.config.systemPrompt);
      setAiCapabilities(aiRes.config.capabilities);

      setWebhookConfig(whRes.webhook);
      setWebhookEnabled(whRes.webhook.enabled);
      setWebhookUrl(whRes.webhook.url);
      setWebhookEvents(whRes.webhook.events);

      setCommands(cmdRes.commands);
    } catch (err) {
      setBridgeError(
        err instanceof Error
          ? err.message
          : 'Unable to reach CRM backend API bridge.'
      );
    } finally {
      setLoadingBridge(false);
    }
  }, []);

  useEffect(() => {
    void loadBridgeState();
  }, [loadBridgeState]);

  const handleSaveAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAi(true);
    setBridgeError(null);
    try {
      const res = await saveAiConnection({
        enabled: aiEnabled,
        provider: aiProvider,
        label: aiLabel,
        endpointUrl: aiEndpoint,
        model: aiModel,
        systemPrompt: aiSystemPrompt,
        capabilities: aiCapabilities,
      });
      setAiConfig(res.config);
      setEnvInfo(res.env);
      setBridgeStatus('Saved External AI Assistant connection settings on server.');
    } catch (err) {
      setBridgeError(err instanceof Error ? err.message : 'Failed to save AI config.');
    } finally {
      setSavingAi(false);
    }
  };

  const handleTestAi = async () => {
    setTestingAi(true);
    setBridgeError(null);
    try {
      const res = await testAiConnection();
      setAiConfig(res.config);
      setBridgeStatus(`AI connection verified in ${res.latencyMs}ms: "${res.reply}"`);
    } catch (err) {
      setBridgeError(err instanceof Error ? err.message : 'AI connection test failed.');
    } finally {
      setTestingAi(false);
    }
  };

  const handleInvokeAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptInput.trim()) return;
    setInvokingAi(true);
    setBridgeError(null);
    try {
      await syncCrmSnapshotToServer();
      const res = await invokeAiAssistant(promptInput.trim(), true);
      setAiReply({
        text: res.reply,
        model: res.model,
        latencyMs: res.latencyMs,
      });
    } catch (err) {
      setBridgeError(err instanceof Error ? err.message : 'AI invocation failed.');
    } finally {
      setInvokingAi(false);
    }
  };

  const handleClaimRemoteToken = async () => {
    setBridgeError(null);
    try {
      const res = await claimRemoteToken();
      setClaimedRawToken(res.token);
      setEnvInfo(res.env);
      setBridgeStatus('Generated new Remote Management Bearer token. Copy it before leaving this screen.');
    } catch (err) {
      setBridgeError(err instanceof Error ? err.message : 'Failed to generate remote token.');
    }
  };

  const handleCopyToken = async () => {
    if (!claimedRawToken) return;
    try {
      await navigator.clipboard.writeText(claimedRawToken);
      setCopiedToken(true);
      window.setTimeout(() => setCopiedToken(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWebhook(true);
    setBridgeError(null);
    try {
      const res = await saveRemoteWebhook({
        enabled: webhookEnabled,
        url: webhookUrl,
        events: webhookEvents,
      });
      setWebhookConfig(res.webhook);
      setBridgeStatus('Remote Management Webhook saved.');
    } catch (err) {
      setBridgeError(err instanceof Error ? err.message : 'Failed to save webhook.');
    } finally {
      setSavingWebhook(false);
    }
  };

  const handleDispatchWebhook = async () => {
    setDispatchingWebhook(true);
    setBridgeError(null);
    try {
      await syncCrmSnapshotToServer();
      const res = await dispatchRemoteWebhook('remote.heartbeat', {
        initiatedBy: 'Integrations Hub',
      });
      setWebhookConfig(res.webhook);
      setBridgeStatus(`Dispatched signed heartbeat webhook (HTTP ${res.status}).`);
    } catch (err) {
      setBridgeError(err instanceof Error ? err.message : 'Webhook dispatch failed.');
    } finally {
      setDispatchingWebhook(false);
    }
  };

  const handleSyncSnapshot = async () => {
    setSyncingSnapshot(true);
    setBridgeError(null);
    try {
      const res = await syncCrmSnapshotToServer();
      setBridgeStatus(`Live CRM snapshot synced to remote API at ${formatDateTime(res.syncedAt)}.`);
    } catch (err) {
      setBridgeError(err instanceof Error ? err.message : 'Snapshot sync failed.');
    } finally {
      setSyncingSnapshot(false);
    }
  };

  const handlePollCommands = async () => {
    setPollingCommands(true);
    setBridgeError(null);
    try {
      const results = await pollAndExecutePendingRemoteCommands();
      const cmdRes = await fetchRemoteCommands('all');
      setCommands(cmdRes.commands);
      setBridgeStatus(
        results.length > 0
          ? `Executed ${results.length} pending remote command(s).`
          : 'No pending remote commands in queue.'
      );
    } catch (err) {
      setBridgeError(err instanceof Error ? err.message : 'Command poll failed.');
    } finally {
      setPollingCommands(false);
    }
  };

  const handleSimulateRemoteCommand = async () => {
    setBridgeError(null);
    try {
      await enqueueRemoteCommand({
        type: 'create_task',
        source: 'Remote AI Orchestrator',
        payload: {
          title: 'Review AI-flagged Q1 priority callbacks',
          dueDate: new Date().toISOString().slice(0, 10),
          priority: 'high',
        },
      });
      await handlePollCommands();
    } catch (err) {
      setBridgeError(err instanceof Error ? err.message : 'Failed to test remote command.');
    }
  };

  const handleToggleSchema = async () => {
    if (showSchema) {
      setShowSchema(false);
      return;
    }
    try {
      const schema = await fetchRemoteSchema();
      setSchemaJson(JSON.stringify(schema, null, 2));
      setShowSchema(true);
    } catch (err) {
      setBridgeError(err instanceof Error ? err.message : 'Could not fetch API schema.');
    }
  };

  const handleSyncNow = (id: string) => {
    const now = new Date().toISOString();
    updateIntegration(id, {
      status: 'connected',
      syncHealth: 'healthy',
      lastSyncAt: now,
      error: undefined,
    });
  };

  const handleToggleConnect = (id: string, currentStatus: string) => {
    if (currentStatus === 'disconnected') {
      updateIntegration(id, {
        status: 'connected',
        syncHealth: 'healthy',
        connectedAccount: 'ops@aplusglobaloutreach.org',
        lastSyncAt: new Date().toISOString(),
        error: undefined,
      });
    } else {
      updateIntegration(id, {
        status: 'disconnected',
        syncHealth: 'error',
        error: 'Disconnected by workspace administrator.',
      });
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Integrations & External API Hub
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Connect external AI assistants, configure remote management endpoints, and monitor CRM sync health.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-muted p-1 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('ai_remote')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap',
              activeTab === 'ai_remote'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Bot className="h-3.5 w-3.5" />
            <span>External AI & Remote API</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('providers')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap',
              activeTab === 'providers'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Plug className="h-3.5 w-3.5" />
            <span>CRM & Voice Providers ({integrations.length})</span>
          </button>
        </div>
      </div>

      {bridgeStatus && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{bridgeStatus}</span>
          </div>
          <button
            type="button"
            onClick={() => setBridgeStatus(null)}
            className="underline ml-3 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {bridgeError && (
        <div className="flex items-center justify-between rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{bridgeError}</span>
          </div>
          <button
            type="button"
            onClick={() => setBridgeError(null)}
            className="underline ml-3 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'ai_remote' ? (
        <div className="space-y-6">
          {/* Server Secret Readiness Strip */}
          <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="text-xs text-muted-foreground">External AI Key (Server)</span>
              <p className="mt-1 font-mono text-xs font-semibold text-foreground">
                {loadingBridge
                  ? 'Checking...'
                  : envInfo?.externalAiKeyConfigured
                    ? 'Configured (EXTERNAL_AI_API_KEY)'
                    : 'Not set in Server Secrets'}
              </p>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">Gemini Bridge Key (Server)</span>
              <p className="mt-1 font-mono text-xs font-semibold text-foreground">
                {loadingBridge
                  ? 'Checking...'
                  : envInfo?.geminiConfigured
                    ? 'Configured (GEMINI_API_KEY)'
                    : 'Not set in Server Secrets'}
              </p>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">Remote Mgmt Bearer Auth</span>
              <p className="mt-1 font-mono text-xs font-semibold text-foreground">
                {loadingBridge
                  ? 'Checking...'
                  : envInfo?.remoteTokenConfigured
                    ? 'Managed via REMOTE_MGMT_TOKEN'
                    : envInfo?.claimedTokenActive
                      ? `Claimed (${envInfo.claimedTokenHint})`
                      : 'Session-only (Claim token below)'}
              </p>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">Webhook HMAC Signing</span>
              <p className="mt-1 font-mono text-xs font-semibold text-foreground">
                {loadingBridge
                  ? 'Checking...'
                  : envInfo?.webhookSecretConfigured
                    ? 'REMOTE_WEBHOOK_SECRET Active'
                    : 'Ephemeral Server HMAC'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: External AI Assistant Bridge */}
            <div className="space-y-6 lg:col-span-6">
              <section className="rounded-lg border border-border bg-card p-6 space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Bot className="h-4 w-4 text-primary" />
                      <h2 className="text-base font-semibold text-foreground">
                        External AI Assistant Connection
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Connect an OpenAI-compatible assistant, custom AI agent webhook, or server-side Gemini bridge. API keys stay strictly in Server Secrets.
                    </p>
                  </div>
                  <span
                    className={cn(
                      'text-xs font-medium shrink-0',
                      aiConfig?.lastTestStatus === 'ok'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : aiConfig?.lastTestStatus === 'error'
                          ? 'text-destructive'
                          : 'text-muted-foreground'
                    )}
                  >
                    {aiConfig?.lastTestStatus === 'ok'
                      ? 'Verified'
                      : aiConfig?.lastTestStatus === 'error'
                        ? 'Error'
                        : 'Ready'}
                  </span>
                </div>

                <form onSubmit={handleSaveAi} className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-foreground">
                        Provider Mode
                      </label>
                      <select
                        value={aiProvider}
                        onChange={(e) => {
                          const next = e.target.value as AiProviderMode;
                          setAiProvider(next);
                          if (next === 'gemini_bridge' && aiModel.startsWith('gpt')) {
                            setAiModel('gemini-2.5-flash');
                          } else if (next === 'openai_compatible' && aiModel.startsWith('gemini')) {
                            setAiModel('gpt-4o-mini');
                          }
                        }}
                        className="h-9 w-full rounded-md border border-border bg-background px-3 text-xs text-foreground"
                      >
                        <option value="openai_compatible">External OpenAI-Compatible API</option>
                        <option value="custom_webhook">Custom AI Agent Webhook</option>
                        <option value="gemini_bridge">Server Gemini Bridge</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-foreground">
                        Model Identifier
                      </label>
                      <input
                        type="text"
                        required
                        value={aiModel}
                        onChange={(e) => setAiModel(e.target.value)}
                        placeholder="gpt-4o-mini / claude-3-5-sonnet / gemini-2.5-flash"
                        className="h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-xs text-foreground"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-foreground">
                      Connection Label
                    </label>
                    <input
                      type="text"
                      required
                      value={aiLabel}
                      onChange={(e) => setAiLabel(e.target.value)}
                      className="h-9 w-full rounded-md border border-border bg-background px-3 text-xs text-foreground"
                    />
                  </div>

                  {aiProvider !== 'gemini_bridge' && (
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-foreground">
                        Assistant Endpoint URL (HTTPS)
                      </label>
                      <input
                        type="url"
                        required
                        value={aiEndpoint}
                        onChange={(e) => setAiEndpoint(e.target.value)}
                        placeholder="https://api.openai.com/v1/chat/completions"
                        className="h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-xs text-foreground"
                      />
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Authenticated server-side via `EXTERNAL_AI_API_KEY`. Private/loopback hosts are blocked.
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-foreground">
                      Assistant System Instructions
                    </label>
                    <textarea
                      rows={2}
                      value={aiSystemPrompt}
                      onChange={(e) => setAiSystemPrompt(e.target.value)}
                      className="w-full rounded-md border border-border bg-background p-2.5 text-xs text-foreground"
                    />
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-foreground">
                      Permitted Assistant Scopes
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {AI_CAPABILITIES.map((cap) => (
                        <label
                          key={cap.id}
                          className="flex cursor-pointer items-center gap-2 rounded border border-border bg-muted/20 px-2.5 py-1.5"
                        >
                          <input
                            type="checkbox"
                            checked={aiCapabilities.includes(cap.id)}
                            onChange={(e) =>
                              setAiCapabilities((prev) =>
                                e.target.checked
                                  ? [...prev, cap.id]
                                  : prev.filter((x) => x !== cap.id)
                              )
                            }
                          />
                          <span>{cap.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                      <input
                        type="checkbox"
                        checked={aiEnabled}
                        onChange={(e) => setAiEnabled(e.target.checked)}
                      />
                      <span>Bridge Enabled</span>
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTestAi}
                        disabled={testingAi}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50"
                      >
                        <Radio className="h-3.5 w-3.5" />
                        <span>{testingAi ? 'Testing...' : 'Test Connection'}</span>
                      </button>
                      <button
                        type="submit"
                        disabled={savingAi}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                      >
                        <span>{savingAi ? 'Saving...' : 'Save Connection'}</span>
                      </button>
                    </div>
                  </div>
                </form>

                {/* Live AI Bridge Runner */}
                <form
                  onSubmit={handleInvokeAi}
                  className="space-y-3 border-t border-border pt-4"
                >
                  <label className="block text-xs font-semibold text-foreground">
                    Live Assistant Query (with Synced CRM Snapshot)
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={promptInput}
                      onChange={(e) => setPromptInput(e.target.value)}
                      placeholder="Ask your connected assistant about active pipeline or tasks..."
                      className="h-9 flex-1 rounded-md border border-border bg-background px-3 text-xs text-foreground"
                    />
                    <button
                      type="submit"
                      disabled={invokingAi || !aiEnabled}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50 whitespace-nowrap"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{invokingAi ? 'Running...' : 'Invoke Assistant'}</span>
                    </button>
                  </div>

                  {aiReply && (
                    <div className="rounded-md border border-border bg-muted/25 p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono tabular-nums">
                        <span>Model: {aiReply.model}</span>
                        <span>{aiReply.latencyMs}ms</span>
                      </div>
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground">
                        {aiReply.text}
                      </p>
                    </div>
                  )}
                </form>
              </section>
            </div>

            {/* Right: Remote Management API, Webhooks & Command Queue */}
            <div className="space-y-6 lg:col-span-6">
              <section className="rounded-lg border border-border bg-card p-6 space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Terminal className="h-4 w-4 text-primary" />
                      <h2 className="text-base font-semibold text-foreground">
                        Remote Management & Agent Control API
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Allow external AI assistants or remote consoles to read CRM state and dispatch tasks, itinerary blocks, and DNC updates.
                    </p>
                  </div>
                </div>

                {/* Bearer Token & Snapshot Controls */}
                <div className="space-y-3 rounded-md border border-border bg-muted/20 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                      <KeyRound className="h-3.5 w-3.5 text-primary" />
                      <span>Remote Caller Authentication</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleClaimRemoteToken}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted whitespace-nowrap"
                      >
                        <span>
                          {envInfo?.claimedTokenActive ? 'Rotate Token' : 'Generate Remote Token'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleSchema}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted whitespace-nowrap"
                      >
                        <span>{showSchema ? 'Hide Schema' : 'API Tool Schema'}</span>
                      </button>
                    </div>
                  </div>

                  {claimedRawToken && (
                    <div className="flex items-center justify-between gap-2 rounded border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
                      <code className="truncate font-mono text-emerald-800 dark:text-emerald-200">
                        {claimedRawToken}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyToken}
                        className="inline-flex items-center gap-1 font-medium text-emerald-800 dark:text-emerald-200 shrink-0"
                      >
                        {copiedToken ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {showSchema && schemaJson && (
                    <pre className="max-h-56 overflow-auto rounded border border-border bg-background p-3 font-mono text-[11px] text-foreground">
                      {schemaJson}
                    </pre>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSyncSnapshot}
                      disabled={syncingSnapshot}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{syncingSnapshot ? 'Syncing...' : 'Sync CRM Snapshot Now'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePollCommands}
                      disabled={pollingCommands}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted disabled:opacity-50"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{pollingCommands ? 'Polling...' : 'Poll Remote Commands'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSimulateRemoteCommand}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
                    >
                      <span>Test Remote Task Dispatch</span>
                    </button>
                  </div>
                </div>

                {/* Outbound Remote Management Webhook */}
                <form
                  onSubmit={handleSaveWebhook}
                  className="space-y-3 border-t border-border pt-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                      <Webhook className="h-3.5 w-3.5 text-primary" />
                      <span>Outbound Remote Management Webhook</span>
                    </div>
                    {webhookConfig?.lastMessage && (
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {webhookConfig.lastMessage}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="url"
                      value={webhookUrl}
                      onChange={(e) => setWebhookUrl(e.target.value)}
                      placeholder="https://your-remote-orchestrator.example.com/crm-hook"
                      className="h-9 flex-1 rounded-md border border-border bg-background px-3 font-mono text-xs text-foreground"
                    />
                    <button
                      type="submit"
                      disabled={savingWebhook}
                      className="h-9 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted whitespace-nowrap"
                    >
                      {savingWebhook ? 'Saving...' : 'Save Webhook'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDispatchWebhook}
                      disabled={dispatchingWebhook || !webhookUrl.trim()}
                      className="h-9 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted disabled:opacity-50 whitespace-nowrap"
                    >
                      {dispatchingWebhook ? 'Sending...' : 'Send Heartbeat'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-foreground">
                      <input
                        type="checkbox"
                        checked={webhookEnabled}
                        onChange={(e) => setWebhookEnabled(e.target.checked)}
                      />
                      <span>Webhook Active</span>
                    </label>
                    {WEBHOOK_EVENTS.map((ev) => (
                      <label
                        key={ev}
                        className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[11px] text-muted-foreground"
                      >
                        <input
                          type="checkbox"
                          checked={webhookEvents.includes(ev)}
                          onChange={(e) =>
                            setWebhookEvents((prev) =>
                              e.target.checked
                                ? [...prev, ev]
                                : prev.filter((x) => x !== ev)
                            )
                          }
                        />
                        <span>{ev}</span>
                      </label>
                    ))}
                  </div>
                </form>

                {/* Inbound Remote Command Log */}
                <div className="border-t border-border pt-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-foreground">
                      Remote Command Execution Log ({commands.length})
                    </h3>
                    <span className="text-[11px] text-muted-foreground">
                      Auto-polled while workspace is open
                    </span>
                  </div>
                  <div className="mt-2 max-h-56 divide-y divide-border overflow-y-auto">
                    {commands.map((cmd) => (
                      <div key={cmd.id} className="py-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-medium text-foreground">
                            {cmd.type} · {cmd.source}
                          </span>
                          <span
                            className={cn(
                              'font-mono text-[11px] font-medium capitalize',
                              cmd.status === 'executed'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : cmd.status === 'failed'
                                  ? 'text-destructive'
                                  : 'text-amber-600 dark:text-amber-400'
                            )}
                          >
                            {cmd.status}
                          </span>
                        </div>
                        <p className="mt-0.5 text-muted-foreground">
                          {cmd.resultNote || JSON.stringify(cmd.payload)}
                        </p>
                      </div>
                    ))}
                    {commands.length === 0 && (
                      <p className="py-4 text-xs text-muted-foreground">
                        No remote commands received yet. Use &ldquo;Test Remote Task Dispatch&rdquo; or POST to `/api/remote/commands`.
                      </p>
                    )}
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {integrations.map((int) => {
            const HealthIcon =
              int.syncHealth === 'healthy'
                ? CheckCircle2
                : int.syncHealth === 'warning'
                  ? AlertTriangle
                  : XCircle;

            return (
              <div
                key={int.id}
                className="flex flex-col justify-between rounded-lg border border-border bg-card p-5 space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-foreground">
                        {int.provider}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {int.connectedAccount || 'No account linked'}
                      </p>
                    </div>

                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 text-xs font-medium capitalize',
                        int.syncHealth === 'healthy'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : int.syncHealth === 'warning'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-destructive'
                      )}
                    >
                      <HealthIcon className="h-3.5 w-3.5" />
                      <span>{int.status}</span>
                    </span>
                  </div>

                  <div className="text-xs text-muted-foreground">
                    <span>Scopes: </span>
                    <span className="font-mono">{int.scopes.join(', ')}</span>
                  </div>

                  {int.lastSyncAt && (
                    <p className="text-xs text-muted-foreground">
                      Last Sync:{' '}
                      <span className="font-mono tabular-nums">
                        {formatDateTime(int.lastSyncAt)}
                      </span>
                    </p>
                  )}

                  {int.error && (
                    <p className="rounded bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      {int.error}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
                  {int.status !== 'disconnected' && (
                    <button
                      type="button"
                      onClick={() => handleSyncNow(int.id)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Sync Now</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleToggleConnect(int.id, int.status)}
                    className={cn(
                      'inline-flex h-8 items-center rounded-md px-3 text-xs font-medium',
                      int.status === 'disconnected'
                        ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                        : 'border border-border text-foreground hover:bg-muted'
                    )}
                  >
                    {int.status === 'disconnected' ? 'Connect' : 'Disconnect'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

