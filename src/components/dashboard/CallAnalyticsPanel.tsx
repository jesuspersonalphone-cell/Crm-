import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, BarChart3, Clock, PhoneCall } from 'lucide-react';
import { getTimerElapsedSeconds, useCRMStore } from '@/store';
import { Call } from '@/types';
import { cn } from '@/lib/utils';

type TimeRange = 'today' | '7d' | 'all';

function isConvertedDisposition(disposition: string): boolean {
  return /meeting|booked|qualified/i.test(disposition);
}

function isConnectedDisposition(disposition: string): boolean {
  return /meeting|booked|qualified|connected|callback/i.test(disposition);
}

function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function shortDispositionLabel(disposition: string): string {
  switch (disposition) {
    case 'Meeting Booked':
      return 'Booked';
    case 'Connected - Qualified':
      return 'Qualified';
    case 'Connected - Callback Requested':
      return 'Callback';
    case 'Voicemail Left':
      return 'Voicemail';
    case 'No Answer':
      return 'No Answer';
    case 'Gatekeeper Blocked':
      return 'Gatekeeper';
    case 'Do Not Call':
      return 'DNC';
    default:
      return disposition.length > 12 ? `${disposition.slice(0, 11)}…` : disposition;
  }
}

interface TrendPoint {
  bucket: string;
  calls: number;
  conversionRate: number;
  avgTalkMinutes: number;
  avgTalkSeconds: number;
}

interface DispositionPoint {
  name: string;
  fullName: string;
  count: number;
  avgTalkSeconds: number;
  converted: boolean;
}

export function CallAnalyticsPanel() {
  const { calls, activeCallTimer, darkMode, setActiveModule } = useCRMStore();
  const [range, setRange] = useState<TimeRange>('all');
  const [liveTimerSec, setLiveTimerSec] = useState(() =>
    getTimerElapsedSeconds(activeCallTimer)
  );

  // Sync live active call timer so real-time talk-time updates every second during a call
  useEffect(() => {
    setLiveTimerSec(getTimerElapsedSeconds(activeCallTimer));
    if (activeCallTimer.status !== 'running') return;
    const id = window.setInterval(() => {
      setLiveTimerSec(getTimerElapsedSeconds(activeCallTimer));
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeCallTimer]);

  const filteredCalls = useMemo<Call[]>(() => {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();
    const sevenDaysAgo = startOfToday - 6 * 86400000;

    return calls.filter((c) => {
      if (range === 'all') return true;
      const t = new Date(c.startedAt).getTime();
      if (Number.isNaN(t)) return false;
      if (range === 'today') return t >= startOfToday;
      return t >= sevenDaysAgo;
    });
  }, [calls, range]);

  const summary = useMemo(() => {
    const total = filteredCalls.length;
    const converted = filteredCalls.filter((c) =>
      isConvertedDisposition(c.disposition)
    ).length;
    const booked = filteredCalls.filter((c) =>
      /meeting|booked/i.test(c.disposition)
    ).length;
    const connected = filteredCalls.filter((c) =>
      isConnectedDisposition(c.disposition)
    ).length;

    const loggedTalkSec = filteredCalls.reduce(
      (sum, c) => sum + (c.durationSeconds ?? 0),
      0
    );
    const includeLive = activeCallTimer.status !== 'idle' && liveTimerSec > 0;
    const totalTalkSec = loggedTalkSec + (includeLive ? liveTimerSec : 0);
    const denominator = total + (includeLive ? 1 : 0);

    const avgTalkSec = denominator > 0 ? totalTalkSec / denominator : 0;
    const conversionRate = total > 0 ? Math.round((converted / total) * 100) : 0;
    const connectRate = total > 0 ? Math.round((connected / total) * 100) : 0;

    return {
      total,
      converted,
      booked,
      connected,
      conversionRate,
      connectRate,
      avgTalkSec,
      totalTalkSec,
      includeLive,
    };
  }, [filteredCalls, activeCallTimer.status, liveTimerSec]);

  // Build trend series dynamically from calls in range
  const trendData = useMemo<TrendPoint[]>(() => {
    if (filteredCalls.length === 0) return [];

    const buckets = new Map<
      string,
      { label: string; sortKey: number; list: Call[] }
    >();

    filteredCalls.forEach((c) => {
      const d = new Date(c.startedAt);
      if (Number.isNaN(d.getTime())) return;

      if (range === 'today') {
        const hour = d.getHours();
        const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${hour}`;
        const label = `${hour.toString().padStart(2, '0')}:00`;
        const entry = buckets.get(key) ?? {
          label,
          sortKey: new Date(
            d.getFullYear(),
            d.getMonth(),
            d.getDate(),
            hour
          ).getTime(),
          list: [],
        };
        entry.list.push(c);
        buckets.set(key, entry);
      } else {
        const key = `${d.getFullYear()}-${(d.getMonth() + 1)
          .toString()
          .padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`;
        const label = new Intl.DateTimeFormat('en-US', {
          month: 'short',
          day: 'numeric',
        }).format(d);
        const entry = buckets.get(key) ?? {
          label,
          sortKey: new Date(
            d.getFullYear(),
            d.getMonth(),
            d.getDate()
          ).getTime(),
          list: [],
        };
        entry.list.push(c);
        buckets.set(key, entry);
      }
    });

    return Array.from(buckets.values())
      .sort((a, b) => a.sortKey - b.sortKey)
      .map((b) => {
        const count = b.list.length;
        const conv = b.list.filter((c) =>
          isConvertedDisposition(c.disposition)
        ).length;
        const totalSec = b.list.reduce(
          (sum, c) => sum + (c.durationSeconds ?? 0),
          0
        );
        const avgSec = count > 0 ? totalSec / count : 0;
        return {
          bucket: b.label,
          calls: count,
          conversionRate: count > 0 ? Math.round((conv / count) * 100) : 0,
          avgTalkMinutes: Number((avgSec / 60).toFixed(2)),
          avgTalkSeconds: Math.round(avgSec),
        };
      });
  }, [filteredCalls, range]);

  // Disposition breakdown with average talk time per outcome
  const dispositionData = useMemo<DispositionPoint[]>(() => {
    const map = new Map<string, Call[]>();
    filteredCalls.forEach((c) => {
      const list = map.get(c.disposition) ?? [];
      list.push(c);
      map.set(c.disposition, list);
    });

    return Array.from(map.entries())
      .map(([disposition, list]) => {
        const avgSec =
          list.reduce((sum, c) => sum + (c.durationSeconds ?? 0), 0) /
          Math.max(1, list.length);
        return {
          name: shortDispositionLabel(disposition),
          fullName: disposition,
          count: list.length,
          avgTalkSeconds: Math.round(avgSec),
          converted: isConvertedDisposition(disposition),
        };
      })
      .sort((a, b) => b.count - a.count);
  }, [filteredCalls]);

  const chartColors = useMemo(
    () => ({
      grid: darkMode ? '#1e293b' : '#e2e8f0',
      axis: darkMode ? '#94a3b8' : '#64748b',
      primary: darkMode ? '#60a5fa' : '#2563eb',
      emerald: darkMode ? '#34d399' : '#059669',
      slateBar: darkMode ? '#475569' : '#cbd5e1',
    }),
    [darkMode]
  );

  return (
    <section
      aria-label="Real-Time Call Analytics"
      className="rounded-lg border border-border bg-card"
    >
      {/* Header + Segmented Range Selector */}
      <div className="flex flex-col justify-between gap-4 border-b border-border p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary shrink-0" />
            <h2 className="text-base font-semibold text-foreground">
              Real-Time Call Conversion & Talk Time Analytics
            </h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Live conversion velocity, connect ratio, and average call duration from logged outbound dials
            {summary.includeLive && (
              <>
                {' · '}
                <span className="font-mono text-primary tabular-nums">
                  Active call {formatDurationClock(liveTimerSec)} included
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div
            role="group"
            aria-label="Analytics timeframe"
            className="flex items-center gap-1 rounded-lg bg-muted p-1"
          >
            {(
              [
                { id: 'today', label: 'Today' },
                { id: '7d', label: '7 Days' },
                { id: 'all', label: 'All Calls' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={cn(
                  'rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap',
                  range === opt.id
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setActiveModule('dialer')}
            className="inline-flex h-8 items-center gap-1.5 text-xs font-medium text-primary hover:underline whitespace-nowrap shrink-0"
          >
            <span>Power Dialer</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 4-Metric Hairline Strip */}
      <div className="grid grid-cols-2 divide-y divide-border border-b border-border sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <span className="text-xs text-muted-foreground">Conversion Rate</span>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-foreground tabular-nums">
            {summary.conversionRate}%
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {summary.converted} qualified / {summary.booked} booked
          </p>
        </div>

        <div className="p-5">
          <span className="text-xs text-muted-foreground">Live Connect Rate</span>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-foreground tabular-nums">
            {summary.connectRate}%
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {summary.connected} live conversations of {summary.total}
          </p>
        </div>

        <div className="p-5">
          <span className="text-xs text-muted-foreground">Average Talk Time</span>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-foreground tabular-nums">
            {formatDurationClock(summary.avgTalkSec)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Per outbound call attempt
          </p>
        </div>

        <div className="p-5">
          <span className="text-xs text-muted-foreground">Total Talk Time</span>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-foreground tabular-nums">
            {formatDurationClock(summary.totalTalkSec)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            Across {summary.total} {summary.total === 1 ? 'dial' : 'dials'}
          </p>
        </div>
      </div>

      {/* Recharts Visualizations */}
      {filteredCalls.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <Clock className="h-8 w-8 text-muted-foreground/60" />
          <div>
            <p className="text-sm font-medium text-foreground">
              No outbound calls logged in this timeframe
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Dial prospects in Power Dialer to populate real-time conversion rates and talk-time trends.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('dialer')}
            className="mt-1 inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 whitespace-nowrap"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            <span>Open Power Dialer</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 divide-y divide-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* Chart 1: Conversion Rate % vs Average Talk Time (Minutes) */}
          <div className="p-6 lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Conversion Rate & Talk Time Trend
                </h3>
                <p className="text-xs text-muted-foreground">
                  {range === 'today'
                    ? 'Hourly breakdown of today’s dial sessions'
                    : 'Chronological conversion percentage vs. average talk duration (min)'}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: chartColors.primary }}
                  />
                  Conversion %
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-0.5 w-3.5"
                    style={{ backgroundColor: chartColors.emerald }}
                  />
                  Avg Talk (min)
                </span>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={trendData}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={chartColors.grid}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="bucket"
                    tick={{ fill: chartColors.axis, fontSize: 11 }}
                    axisLine={{ stroke: chartColors.grid }}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: chartColors.axis, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tickFormatter={(v) => `${v}m`}
                    tick={{ fill: chartColors.axis, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0]?.payload as TrendPoint | undefined;
                      if (!pt) return null;
                      return (
                        <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
                          <p className="font-semibold text-foreground">
                            {label} · {pt.calls} {pt.calls === 1 ? 'call' : 'calls'}
                          </p>
                          <div className="mt-1 space-y-0.5 font-mono tabular-nums">
                            <p className="text-primary">
                              Conversion: {pt.conversionRate}%
                            </p>
                            <p className="text-emerald-600 dark:text-emerald-400">
                              Avg Talk: {formatDurationClock(pt.avgTalkSeconds)}
                            </p>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="conversionRate"
                    fill={chartColors.primary}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={36}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="avgTalkMinutes"
                    stroke={chartColors.emerald}
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: chartColors.emerald, strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Outcomes & Avg Talk Duration by Disposition */}
          <div className="p-6 lg:col-span-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Disposition Volume & Talk Duration
                </h3>
                <p className="text-xs text-muted-foreground">
                  Calls by outcome (green = qualified / booked conversion)
                </p>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dispositionData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={chartColors.grid}
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: chartColors.axis, fontSize: 11 }}
                    axisLine={{ stroke: chartColors.grid }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={78}
                    tick={{ fill: chartColors.axis, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0]?.payload as
                        | DispositionPoint
                        | undefined;
                      if (!pt) return null;
                      return (
                        <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
                          <p className="font-semibold text-foreground">
                            {pt.fullName}
                          </p>
                          <div className="mt-1 space-y-0.5 font-mono tabular-nums">
                            <p>Volume: {pt.count} calls</p>
                            <p>
                              Avg Talk: {formatDurationClock(pt.avgTalkSeconds)}
                            </p>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={22}>
                    {dispositionData.map((entry) => (
                      <Cell
                        key={entry.fullName}
                        fill={
                          entry.converted
                            ? chartColors.emerald
                            : chartColors.slateBar
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
