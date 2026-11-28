import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { useCRMStore } from '@/store';
import { useOnlineStatus, usePWAInstall } from '@/lib/usePWA';
import { cn } from '@/lib/utils';

export function SettingsView() {
  const {
    accounts,
    contacts,
    opportunities,
    activities,
    meetings,
    calls,
    dialerQueues,
    salesInteractions,
    itinerary,
    dailyDialGoal,
    darkMode,
    settings,
    updateSettings,
    setDailyDialGoal,
    setDarkMode,
    resetDemoData,
    purgeAllData,
    importBackupData,
  } = useCRMStore();

  const { isInstallable, isInstalled, isIOS, isAndroid, install } =
    usePWAInstall();
  const isOnline = useOnlineStatus();

  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const storageUsageKb = useMemo(() => {
    try {
      const raw = window.localStorage.getItem('aplus-crm-demo-storage') ?? '';
      return (new Blob([raw]).size / 1024).toFixed(1);
    } catch {
      return '0.0';
    }
  }, [
    accounts.length,
    contacts.length,
    opportunities.length,
    calls.length,
    salesInteractions.length,
    itinerary.length,
  ]);

  const handleUnlockSuperUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === settings.superUserPin) {
      updateSettings({ superUserUnlocked: true, superUserEnabled: true });
      setPinInput('');
      setPinError(null);
      setStatusMessage('Super User access unlocked.');
    } else {
      setPinError('Incorrect PIN. Default Super User PIN is 2468.');
    }
  };

  const handleLockSuperUser = () => {
    updateSettings({ superUserUnlocked: false });
    setConfirmPurge(false);
    setStatusMessage('Super User vault locked.');
  };

  const handleExportFullBackup = () => {
    const state = useCRMStore.getState();
    const snapshot = {
      exportedAt: new Date().toISOString(),
      version: 2,
      settings: state.settings,
      dailyDialGoal: state.dailyDialGoal,
      accounts: state.accounts,
      contacts: state.contacts,
      opportunities: state.opportunities,
      activities: state.activities,
      meetings: state.meetings,
      calls: state.calls,
      dialerQueues: state.dialerQueues,
      integrations: state.integrations,
      salesInteractions: state.salesInteractions,
      itinerary: state.itinerary,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aplus-personal-crm-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMessage('Full Personal CRM JSON backup downloaded.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      importBackupData(parsed);
      setStatusMessage(`Restored CRM backup from ${file.name}.`);
    } catch {
      setPinError('Could not parse JSON backup file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Personal CRM Settings & Super User Access
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure owner profile, call timer behavior, Super User administrative controls, and Android APK packaging.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>
            Mode: {settings.personalMode ? 'Personal CRM' : 'Team Workspace'}
          </span>
          <span aria-hidden="true">·</span>
          <span
            className={cn(
              'font-medium',
              settings.superUserUnlocked
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            )}
          >
            {settings.superUserUnlocked ? 'Super User Active' : 'Super User Locked'}
          </span>
        </div>
      </div>

      {statusMessage && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Owner Profile & Dialer/Timer Preferences */}
        <div className="space-y-6 lg:col-span-6">
          {/* Personal CRM Owner Profile */}
          <section className="rounded-lg border border-border bg-card p-6 space-y-4">
            <div className="border-b border-border pb-3">
              <h2 className="text-base font-semibold text-foreground">
                Personal CRM Owner Profile
              </h2>
              <p className="text-xs text-muted-foreground">
                Identity bound to outgoing call logs, R.I.S.E. notes, and leadership recaps.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Owner Name
                </label>
                <input
                  type="text"
                  value={settings.ownerName}
                  onChange={(e) => updateSettings({ ownerName: e.target.value })}
                  className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Owner Email
                </label>
                <input
                  type="email"
                  value={settings.ownerEmail}
                  onChange={(e) => updateSettings({ ownerEmail: e.target.value })}
                  className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Workspace / Brand Name
                </label>
                <input
                  type="text"
                  value={settings.organizationName}
                  onChange={(e) =>
                    updateSettings({ organizationName: e.target.value })
                  }
                  className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Daily Dialing Target
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={dailyDialGoal}
                  onChange={(e) =>
                    setDailyDialGoal(Number(e.target.value) || 25)
                  }
                  className="h-10 w-full rounded-md border border-border bg-background px-3 font-mono text-sm text-foreground tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-border pt-4 text-xs">
              <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-3">
                <div>
                  <span className="font-medium text-foreground">
                    Personal CRM Mode
                  </span>
                  <p className="text-muted-foreground">
                    Streamlines ownership and local device storage for solo mobile operation.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.personalMode}
                  onChange={(e) =>
                    updateSettings({ personalMode: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-border"
                />
              </label>

              <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-3">
                <div>
                  <span className="font-medium text-foreground">Dark Theme</span>
                  <p className="text-muted-foreground">
                    High-contrast dark surface theme for low-light mobile dialing.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={darkMode}
                  onChange={(e) => setDarkMode(e.target.checked)}
                  className="h-4 w-4 rounded border-border"
                />
              </label>
            </div>
          </section>

          {/* Dialer & Call Timer Preferences */}
          <section className="rounded-lg border border-border bg-card p-6 space-y-4">
            <div className="border-b border-border pb-3">
              <h2 className="text-base font-semibold text-foreground">
                Dialer & Call Timer Preferences
              </h2>
              <p className="text-xs text-muted-foreground">
                Control how the global call timer and device `tel:` handoff behave.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-3">
                <div>
                  <span className="font-medium text-foreground">
                    Auto-start Call Timer on Device Call (`tel:`)
                  </span>
                  <p className="text-muted-foreground">
                    Starts the persistent wall-clock timer as soon as you launch your phone app.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoStartTimerOnDial}
                  onChange={(e) =>
                    updateSettings({ autoStartTimerOnDial: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-border"
                />
              </label>

              <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-3">
                <div>
                  <span className="font-medium text-foreground">
                    DTMF Keypad Audio Tones
                  </span>
                  <p className="text-muted-foreground">
                    Plays tactile dual-tone audio when tapping keypad digits.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.playDtmfTones}
                  onChange={(e) =>
                    updateSettings({ playDtmfTones: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-border"
                />
              </label>

              <div className="pt-2">
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Default Country Prefix
                </label>
                <input
                  type="text"
                  value={settings.defaultCountryCode}
                  onChange={(e) =>
                    updateSettings({ defaultCountryCode: e.target.value })
                  }
                  className="h-10 w-32 rounded-md border border-border bg-background px-3 font-mono text-sm text-foreground"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Super User Access & Android APK / PWA */}
        <div className="space-y-6 lg:col-span-6">
          {/* Super User Access Console */}
          <section className="rounded-lg border border-border bg-card p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  <h2 className="text-base font-semibold text-foreground">
                    Super User Access & Data Vault
                  </h2>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Root operator privileges for backup export/restore, PIN security, and dataset reset.
                </p>
              </div>

              {settings.superUserUnlocked && (
                <button
                  type="button"
                  onClick={handleLockSuperUser}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Lock Vault</span>
                </button>
              )}
            </div>

            {!settings.superUserUnlocked ? (
              <form onSubmit={handleUnlockSuperUser} className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Enter your 4-digit Super User PIN to unlock JSON backup/restore, PIN rotation, and workspace purge controls.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Enter PIN (default 2468)"
                    className="h-10 flex-1 rounded-md border border-border bg-background px-3 font-mono text-sm text-foreground"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Unlock Super User</span>
                  </button>
                </div>
                {pinError && (
                  <p className="text-xs text-destructive">{pinError}</p>
                )}
              </form>
            ) : (
              <div className="space-y-5">
                {/* Storage Summary */}
                <div className="grid grid-cols-2 gap-3 rounded-md border border-border bg-muted/20 p-4 text-xs sm:grid-cols-4">
                  <div>
                    <span className="text-muted-foreground">Accounts</span>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                      {accounts.length}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Contacts</span>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                      {contacts.length}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Calls / Logs</span>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                      {calls.length + salesInteractions.length}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Local Vault</span>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                      {storageUsageKb} KB
                    </p>
                  </div>
                </div>

                {/* Super User PIN Config */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-foreground">
                      <KeyRound className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>Super User PIN</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      value={settings.superUserPin}
                      onChange={(e) =>
                        updateSettings({ superUserPin: e.target.value })
                      }
                      className="h-10 w-full rounded-md border border-border bg-background px-3 font-mono text-sm text-foreground"
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="flex h-10 w-full cursor-pointer items-center justify-between rounded-md border border-border px-3 text-xs">
                      <span className="font-medium text-foreground">
                        Role: Super Admin
                      </span>
                      <input
                        type="checkbox"
                        checked={settings.superUserEnabled}
                        onChange={(e) =>
                          updateSettings({ superUserEnabled: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-border"
                      />
                    </label>
                  </div>
                </div>

                {/* Backup & Restore */}
                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                  <button
                    type="button"
                    onClick={handleExportFullBackup}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-background px-3.5 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export Full Backup (.json)</span>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-background px-3.5 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import Backup</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      resetDemoData();
                      setStatusMessage('Demo dataset restored.');
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-background px-3.5 text-xs font-medium text-foreground hover:bg-muted whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Load Demo Data</span>
                  </button>
                </div>

                {/* Blank-Slate Personal CRM Purge */}
                <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 space-y-3">
                  <div className="flex items-start gap-2 text-xs">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                    <div>
                      <p className="font-semibold text-foreground">
                        Start Blank Personal CRM
                      </p>
                      <p className="text-muted-foreground">
                        Clears all sample accounts, contacts, calls, and pipeline deals while keeping your Super User profile and preferences intact.
                      </p>
                    </div>
                  </div>

                  {!confirmPurge ? (
                    <button
                      type="button"
                      onClick={() => setConfirmPurge(true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-md border border-destructive/40 px-3 text-xs font-medium text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear All CRM Records</span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          purgeAllData();
                          setConfirmPurge(false);
                          setStatusMessage(
                            'All CRM records cleared. Ready for your personal contacts.'
                          );
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md bg-destructive px-3 text-xs font-medium text-destructive-foreground hover:bg-destructive/90"
                      >
                        <span>Confirm Permanent Clear</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmPurge(false)}
                        className="h-9 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Android APK & PWA Packaging Card */}
          <section className="rounded-lg border border-border bg-card p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-primary" />
                  <h2 className="text-base font-semibold text-foreground">
                    Android APK & Offline PWA Status
                  </h2>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Install directly on Android or wrap as a Trusted Web Activity (TWA) / Capacitor APK.
                </p>
              </div>
              <span
                className={cn(
                  'text-xs font-medium shrink-0',
                  isOnline
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                )}
              >
                {isOnline ? 'Online' : 'Offline Mode'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Android Application ID
                </label>
                <input
                  type="text"
                  value={settings.apkPackageId}
                  onChange={(e) =>
                    updateSettings({ apkPackageId: e.target.value })
                  }
                  className="h-10 w-full rounded-md border border-border bg-background px-3 font-mono text-xs text-foreground"
                />
              </div>
              <div className="flex items-end">
                <div className="flex h-10 w-full items-center justify-between rounded-md border border-border bg-muted/30 px-3 text-xs">
                  <span className="text-muted-foreground">Runtime Mode</span>
                  <span className="font-medium text-foreground">
                    {isInstalled
                      ? 'Standalone App'
                      : isAndroid
                        ? 'Android Browser'
                        : 'Web Browser'}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2 rounded-md border border-border bg-muted/20 p-4 text-xs text-muted-foreground">
              <div className="flex items-center gap-2 text-foreground font-medium">
                <Database className="h-3.5 w-3.5 text-primary" />
                <span>APK Readiness Checklist</span>
              </div>
              <p>
                • Web App Manifest (`standalone`, `192x192`, `512x512`, `maskable` icons) and Workbox service worker configured.
              </p>
              <p>
                • Native `tel:` dialer intent wired for Android Phone app handoff with persistent wall-clock Call Timer.
              </p>
              <p>
                • Offline-first storage persisted locally under `aplus-crm-demo-storage` ({activities.length} activities, {meetings.length} meetings, {dialerQueues.length} queues).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {isInstalled ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Running in Standalone App / APK Mode</span>
                </span>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <Smartphone className="h-4 w-4" />
                  <span>Install App on Device</span>
                </button>
              ) : isIOS ? (
                <button
                  type="button"
                  onClick={() => setShowIOSGuide((prev) => !prev)}
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-xs font-medium text-foreground hover:bg-muted"
                >
                  <Smartphone className="h-4 w-4" />
                  <span>How to Install on iOS / Safari</span>
                </button>
              ) : (
                <p className="text-xs text-muted-foreground">
                  To build an Android `.apk`, open this hosted URL in Chrome on Android (`Install App`) or wrap `dist/` with Capacitor / Bubblewrap (`{settings.apkPackageId}`).
                </p>
              )}
            </div>

            {showIOSGuide && (
              <div className="rounded-md border border-border bg-muted/40 p-3 text-xs text-foreground">
                1. Tap Share in Safari. 2. Tap <strong>Add to Home Screen</strong>.
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
