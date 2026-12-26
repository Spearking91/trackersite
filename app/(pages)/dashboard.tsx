"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Calendar,
  ChevronDown,
  Plus,
  TrendingUp,
  ArrowDownLeftStrokeSquare,
} from "@boxicons/react";

import Simplecard from "@/components/simplecard";
import BarchartDays from "@/components/barchart";
import Gaugechart from "@/components/gaugechart";
import LinegraphProduct from "@/components/linegraphproduct";
import AiAssistant from "@/components/AiAssistant";
import { kpis as fallbackKpis } from "../api/sales-ai/data";
import { createClient } from "@/utils/supabase/client";
import Link from "next/link";

type PaymentFrequency = "monthly" | "annually";
type OutcomeDb = "success" | "callback" | "unsuccessful";
type TabIdDb = "education" | "policy" | "sum-assured" | "cross-selling";

interface CallRow {
  id: number;
  created_at: string;
  date: string;
  outcome: OutcomeDb;
  tab_id?: TabIdDb | null;
  frequency?: PaymentFrequency | string | null;
  amount?: number | string | null;
  note?: string | null;
  session_id?: number | null;
}

interface SessionRow {
  id: number;
  created_at: string;
  session_date: string;
  clock_in_at: string;
  clock_out_at: string | null;
  status: "active" | "completed";
}

const PRODUCT_LABELS: Record<TabIdDb, string> = {
  education: "Education Top Up",
  policy: "Policy Updates",
  "sum-assured": "Sum Assured",
  "cross-selling": "Cross Selling",
};

const OUTCOME_BADGE: Record<OutcomeDb, { label: string; tone: string }> = {
  success: { label: "Closed", tone: "bg-success/12 text-success" },
  callback: { label: "Callback", tone: "bg-warning/15 text-warning" },
  unsuccessful: {
    label: "No answer",
    tone: "bg-base-200 text-base-content/55",
  },
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const formatGhs = (value: number) =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    maximumFractionDigits: 0,
  }).format(value);

const formatCompactGhs = (value: number) => {
  if (value >= 1_000_000) return `GH₵ ${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `GH₵ ${(value / 1_000).toFixed(1)}K`;
  return formatGhs(value);
};

function Panel({
  title,
  action,
  children,
  className = "",
}: {
  title: string;
  action?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-3xl border border-base-300/50 bg-base-100 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6 ${className}`}
    >
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
        {action && (
          <span className="text-xs font-medium text-base-content/40">
            {action}
          </span>
        )}
      </header>
      {children}
    </section>
  );
}

export default function Dashboard() {
  const [supabase] = useState(createClient);
  const [calls, setCalls] = useState<CallRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [daysWindow, setDaysWindow] = useState<30 | 7 | 90>(30);

  useEffect(() => {
    let active = true;

    const loadDashboardData = async () => {
      setLoading(true);
      setErrorMsg(null);

      const since = new Date();
      since.setDate(since.getDate() - daysWindow);
      const sinceDate = since.toISOString().slice(0, 10);

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          throw new Error("Please sign in before loading dashboard data.");
        }

        const [
          { data: callsData, error: callsError },
          { data: sessionsData, error: sessionsError },
        ] = await Promise.all([
          supabase
            .from("calls")
            .select("*")
            .gte("date", sinceDate)
            .order("created_at", { ascending: false }),
          supabase
            .from("sessions")
            .select("*")
            .gte("session_date", sinceDate)
            .order("session_date", { ascending: false }),
        ]);

        if (callsError) throw callsError;
        if (sessionsError) throw sessionsError;

        if (!active) return;
        setCalls((callsData ?? []) as CallRow[]);
        setSessions((sessionsData ?? []) as SessionRow[]);
      } catch (err: unknown) {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Failed to load dashboard metrics from Supabase.",
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDashboardData();

    // Optional: live updates when CallsDashboard inserts/deletes rows
    const channel = supabase
      .channel("dashboard-calls-sessions")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "calls" },
        () => loadDashboardData(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sessions" },
        () => loadDashboardData(),
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [daysWindow, supabase]);

  const metrics = useMemo(() => {
    const totalCalls = calls.length;
    const successCalls = calls.filter((c) => c.outcome === "success");
    const callbackCalls = calls.filter((c) => c.outcome === "callback");
    const unsuccessfulCalls = calls.filter((c) => c.outcome === "unsuccessful");

    const totalAmount = calls.reduce(
      (sum, c) => sum + (Number(c.amount) || 0),
      0,
    );

    const getApeMultiplier = (frequency?: string | null) => {
      const normalized = frequency?.trim().toLowerCase();
      if (normalized === "annually" || normalized === "annual") return 1;
      if (normalized === "monthly") return 12;
      return 0; // or 1 if you want untagged rows to default to annual
    };

    const apeTotal = calls.reduce((sum, c) => {
      const amount = Number(c.amount) || 0;
      return sum + amount * getApeMultiplier(c.frequency);
    }, 0);

    // Group APE by date for LinegraphProduct
    const byDate = new Map<string, number>();
    for (const c of calls) {
      const prev = byDate.get(c.date) ?? 0;
      byDate.set(c.date, prev + (Number(c.amount) || 0));
    }
    const sortedDates = Array.from(byDate.keys()).sort();
    const profitData = sortedDates.map((date, idx) => {
      const current = byDate.get(date) ?? 0;
      const previous =
        idx > 0 ? (byDate.get(sortedDates[idx - 1]) ?? 0) : current * 0.8;
      return {
        date: date.slice(5), // MM-DD
        current,
        previous,
      };
    });

    // Busiest day of week from calls.date
    const dayCounts = [0, 0, 0, 0, 0, 0, 0];
    for (const c of calls) {
      const d = new Date(`${c.date}T00:00:00`);
      if (!Number.isNaN(d.getTime())) {
        dayCounts[d.getDay()] += 1;
      }
    }
    const maxDayVal = Math.max(...dayCounts, 0);
    const busiestIdx = dayCounts.indexOf(maxDayVal);
    const barData = DAY_NAMES.map((day, idx) => ({
      day,
      value: dayCounts[idx],
      highlight: maxDayVal > 0 && idx === busiestIdx,
    }));

    // Pipeline mix percentages from outcomes
    const pct = (n: number) =>
      totalCalls > 0 ? Math.round((n / totalCalls) * 100) : 0;
    const segments = [
      {
        name: "Callbacks",
        share: pct(callbackCalls.length),
        tone: "bg-info",
      },
      {
        name: "Closed won",
        share: pct(successCalls.length),
        tone: "bg-success",
      },
      {
        name: "No answer",
        share: pct(unsuccessfulCalls.length),
        tone: "bg-base-300",
      },
      {
        name: "Sessions",
        share: Math.min(100, sessions.length * 10),
        tone: "bg-primary",
      },
    ];

    // Close rate gauge (completed sessions ratio or success/total calls)
    const closeRate =
      totalCalls > 0 ? Math.round((successCalls.length / totalCalls) * 100) : 0;
    const gaugeData = [
      { name: "Closed", value: closeRate, fill: "var(--color-success)" },
      {
        name: "Remaining",
        value: Math.max(0, 100 - closeRate),
        fill: "color-mix(in oklch, var(--color-base-content) 12%, transparent)",
      },
    ];

    const completedSessions = sessions.filter(
      (s) => s.status === "completed",
    ).length;

    const kpis = fallbackKpis.map((kpi) => {
      if (kpi.title === "Total Calls")
        return { ...kpi, value: String(totalCalls) };
      if (kpi.title === "Successes")
        return { ...kpi, value: String(successCalls.length) };
      if (kpi.title === "Call Backs")
        return { ...kpi, value: String(callbackCalls.length) };
      if (kpi.title === "Close rate")
        return { ...kpi, value: formatCompactGhs(totalAmount) };
      if (kpi.title === "APE count")
        return { ...kpi, value: formatCompactGhs(apeTotal) };
      return kpi;
    });

    return {
      totalCalls,
      totalAmount,
      completedSessions,
      sessionCount: sessions.length,
      busiestDay: maxDayVal > 0 ? DAY_NAMES[busiestIdx] : "—",
      maxDayVal,
      closeRate,
      kpis,
      profitData,
      barData,
      segments,
      gaugeData,
    };
  }, [calls, sessions]);

  const cycleWindow = () => {
    setDaysWindow((prev) => (prev === 7 ? 30 : prev === 30 ? 90 : 7));
  };

  return (
    <div className="min-h-screen bg-base-200 px-4 py-6 text-base-content sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              Sales floor
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              Dashboard
            </h1>
            <p className="mt-1 max-w-xl text-sm text-base-content/55">
              {loading
                ? "Syncing with Supabase..."
                : `${metrics.sessionCount} sessions (${metrics.completedSessions} completed) and ${metrics.totalCalls} calls in the last ${daysWindow} days.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-base-300/70 bg-base-100 px-3 py-2 text-xs text-base-content/70">
              <Calendar className="size-3.5 opacity-60" />
              Last {daysWindow} days
            </div>
            <button
              type="button"
              onClick={cycleWindow}
              className="inline-flex items-center gap-1.5 rounded-full border border-base-300/70 bg-base-100 px-3 py-2 text-xs"
            >
              Switch window
              <ChevronDown className="size-3.5 opacity-50" />
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full border border-base-300/70 bg-base-100 px-3 py-2 text-xs"
            >
              <Plus className="size-3.5" />
              Add widget
            </button>
            <Link
              href={"/api/export"}
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-medium text-primary-content"
            >
              <ArrowDownLeftStrokeSquare className="size-3.5" />
              Export
            </Link>
          </div>
        </header>

        {errorMsg && (
          <div role="alert" className="alert alert-error text-sm">
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.kpis.map((kpi) => (
            <Simplecard key={kpi.title} {...kpi} />
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="flex flex-col gap-6 xl:col-span-2">
            <Panel title="Total APE" action="GH₵">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-4xl font-semibold tracking-tight tabular-nums">
                    {formatCompactGhs(metrics.totalAmount)}
                  </p>
                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2 py-0.5 font-semibold text-success">
                      <TrendingUp className="size-3" />
                      {metrics.closeRate}% close
                    </span>
                    <span className="text-base-content/45">
                      across {metrics.sessionCount} daily sessions
                    </span>
                  </div>
                </div>
              </div>

              <LinegraphProduct profitData={metrics.profitData} />

              <div className="mt-6 border-t border-base-200 pt-5">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-base-content/45">
                    Outcome mix
                  </p>
                  <p className="text-xs text-base-content/40">
                    {metrics.totalCalls} logged calls
                  </p>
                </div>
                <div className="flex h-2.5 overflow-hidden rounded-full bg-base-200">
                  {metrics.segments.map((segment) => (
                    <div
                      key={segment.name}
                      className={segment.tone}
                      style={{ width: `${segment.share}%` }}
                    />
                  ))}
                </div>
                <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {metrics.segments.map((segment) => (
                    <li key={segment.name} className="text-xs">
                      <span className="flex items-center gap-1.5 text-base-content/50">
                        <span
                          className={`size-2 rounded-full ${segment.tone}`}
                        />
                        {segment.name}
                      </span>
                      <span className="mt-0.5 block font-semibold tabular-nums">
                        {segment.share}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Panel>

            <Panel title="Recent calls" action={`Last ${daysWindow}d`}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-base-200 text-[11px] uppercase tracking-[0.12em] text-base-content/40">
                      <th className="pb-3 font-medium">Call</th>
                      <th className="pb-3 font-medium">Notes</th>
                      <th className="pb-3 font-medium">Product</th>
                      <th className="pb-3 font-medium">Outcome</th>
                      <th className="pb-3 font-medium">Amount</th>
                      <th className="pb-3 font-medium">Session</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calls.slice(0, 10).map((call) => {
                      const badge = OUTCOME_BADGE[call.outcome] ?? {
                        label: call.outcome,
                        tone: "bg-base-200 text-base-content/60",
                      };
                      const product = call.tab_id
                        ? (PRODUCT_LABELS[call.tab_id] ?? call.tab_id)
                        : "Policy Updates";
                      const amount = Number(call.amount) || 0;

                      return (
                        <tr
                          key={call.id}
                          className="border-b border-base-200/70 last:border-0"
                        >
                          <td className="py-3 font-mono text-xs text-base-content/45">
                            CL-{call.id}
                          </td>
                          <td className="py-3 font-medium">
                            {call.note || "—"}
                          </td>
                          <td className="py-3 text-base-content/70">
                            {product}
                          </td>
                          <td className="py-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge.tone}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-3 tabular-nums">
                            {amount > 0 ? formatGhs(amount) : "—"}
                          </td>
                          <td className="py-3 font-mono text-xs text-base-content/60">
                            {call.session_id
                              ? `#${call.session_id}`
                              : call.date}
                          </td>
                        </tr>
                      );
                    })}
                    {!loading && calls.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center text-sm text-base-content/50"
                        >
                          No calls found in `public.calls` for this window.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>

          <div className="flex flex-col gap-6">
            <Panel title="Busiest day" action="This window">
              <p className="mb-1 text-2xl font-semibold tracking-tight tabular-nums">
                {metrics.busiestDay}
              </p>
              <p className="mb-4 text-xs text-base-content/45">
                {metrics.maxDayVal} calls, peak day
              </p>
              <BarchartDays barData={metrics.barData} />
            </Panel>

            <Panel title="Close rate" action={`${daysWindow} days`}>
              <Gaugechart gaugeData={metrics.gaugeData} />
            </Panel>

            <AiAssistant />
          </div>
        </div>
      </div>
    </div>
  );
}
