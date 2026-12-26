"use client";

import { useEffect, useMemo, useState, type ComponentType } from "react";
import {
  Phone,
  CheckCircle,
  Wallet,
  Education,
  Recycle,
  Shield,
  TrendingUp,
} from "@boxicons/react";
import Simplecard from "@/components/simplecard";
import { createClient } from "@/utils/supabase/client";

type OutcomeType = "success" | "unsuccessful" | "callback";
type TabId = "education" | "policy" | "sum-assured" | "cross-selling";
type PaymentFrequency = "monthly" | "quaterly" | "semi-annually" | "annually";

interface CallRecord {
  id: string;
  dbId?: number;
  tabId: TabId;
  time: string;
  outcome: OutcomeType;
  amount: number;
  frequency: PaymentFrequency | null;
  ape: number;
  note?: string;
}

interface DailySession {
  id: number;
  session_date: string;
  clock_in_at: string;
  clock_out_at: string | null;
  status: "active" | "completed";
}

interface TabConfig {
  id: TabId;
  label: string;
  Icon?: ComponentType<{ className?: string }>;
}

interface CallDbRow {
  id: number;
  tab_id: TabId | null;
  created_at: string;
  outcome: OutcomeType;
  amount: number | string | null;
  frequency: string | null;
  ape: number | string | null;
  note: string | null;
}

export interface SerializableKpiItem {
  title: string;
  value: string;
  color?: "primary" | "success" | "warning" | "info";
  hint?: string;
  change?: string;
  positive?: boolean;
}

const KPI_ICON_MAP: Record<string, ComponentType<{ className?: string }>> = {
  "Total Calls": Phone,
  "Successful Calls": CheckCircle,
  "Call Backs": Phone,
  "Total Added": Wallet,
  "APE Count": TrendingUp,
  "APE count": TrendingUp,
};

const FallbackIcon = Phone;
const TABS: TabConfig[] = [
  { id: "education", label: "Education Top Up", Icon: Education },
  { id: "policy", label: "Policy Updates", Icon: Recycle },
  { id: "sum-assured", label: "Sum Assured", Icon: Shield },
  { id: "cross-selling", label: "Cross Selling" },
];

const OUTCOME_STYLES: Record<
  OutcomeType,
  { label: string; badge: string; btn: string }
> = {
  success: {
    label: "Success",
    badge: "bg-success/12 text-success border-success/20",
    btn: "btn-success",
  },
  callback: {
    label: "Call Back",
    badge: "bg-warning/15 text-warning border-warning/25",
    btn: "btn-warning",
  },
  unsuccessful: {
    label: "Unsuccessful",
    badge: "bg-error/12 text-error border-error/20",
    btn: "btn-error",
  },
};

const normalizeFrequency = (
  frequency?: string | null,
): PaymentFrequency | null => {
  const normalized = frequency?.trim().toLowerCase();
  if (normalized === "monthly") return "monthly";
  if (normalized === "quaterly") return "quaterly";
  if (normalized === "semi-annually") return "semi-annually";
  if (normalized === "annually") return "annually";
  return null;
};

const getApeMultiplier = (frequency?: string | null): number => {
  const normalized = normalizeFrequency(frequency);
  if (normalized === "monthly") return 12;
  if (normalized === "quaterly") return 4;
  if (normalized === "semi-annually") return 2;
  if (normalized === "annually") return 1;
  return 0;
};

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
  }).format(value);

const formatTime = (date: Date) =>
  date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return fallback;
};

const getTodayDateString = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export default function CallsDashboard({
  initialKpis,
}: {
  initialKpis: SerializableKpiItem[];
}) {
  const [supabase] = useState(createClient);
  const [activeTab, setActiveTab] = useState<TabId>("policy");
  const [records, setRecords] = useState<CallRecord[]>([]);
  const [filter, setFilter] = useState<"all" | OutcomeType>("all");

  // Session state
  const [session, setSession] = useState<DailySession | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal state for recording a new call
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [outcome, setOutcome] = useState<OutcomeType>("success");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState<PaymentFrequency>("monthly");
  const [note, setNote] = useState("");
  const [savingCall, setSavingCall] = useState(false);

  const today = getTodayDateString();

  // Load today's session & calls from Supabase
  useEffect(() => {
    const loadTodayData = async () => {
      setSessionLoading(true);
      setErrorMsg(null);

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          throw new Error("Please sign in before loading session data.");
        }

        const [
          { data: sessionData, error: sessionErr },
          { data: callsData, error: callsErr },
        ] = await Promise.all([
          supabase
            .from("sessions")
            .select("*")
            .eq("session_date", today)
            .maybeSingle(),
          supabase
            .from("calls")
            .select("*")
            .eq("date", today)
            .order("created_at", { ascending: false }),
        ]);

        if (sessionErr) throw sessionErr;
        if (callsErr) throw callsErr;

        if (sessionData) {
          setSession(sessionData as DailySession);
        }

        if (callsData) {
          const mapped: CallRecord[] = (callsData as CallDbRow[]).map(
            (row) => ({
              id: String(row.id),
              dbId: row.id,
              tabId: (row.tab_id as TabId) ?? "policy",
              time: formatTime(new Date(row.created_at)),
              outcome: row.outcome,
              amount: Number(row.amount ?? 0),
              frequency: normalizeFrequency(row.frequency),
              ape: Number(row.ape ?? 0),
              note: row.note ?? undefined,
            }),
          );
          setRecords(mapped);
        }
      } catch (err: unknown) {
        setErrorMsg(getErrorMessage(err, "Failed to load data from Supabase."));
      } finally {
        setSessionLoading(false);
      }
    };

    loadTodayData();
  }, [supabase, today]);

  const isClockedIn = session?.status === "active";
  const isCompleted = session?.status === "completed";

  const handleClockIn = async () => {
    setSessionBusy(true);
    setErrorMsg(null);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Please sign in before clocking in.");
      }

      const { data, error } = await supabase
        .from("sessions")
        .insert({
          session_date: today,
          clock_in_at: new Date().toISOString(),
          status: "active",
        })
        .select()
        .single();

      if (error) throw error;
      setSession(data as DailySession);
    } catch (err: unknown) {
      setErrorMsg(getErrorMessage(err, "Could not start today's session."));
    } finally {
      setSessionBusy(false);
    }
  };

  const handleClockOut = async () => {
    if (!session) return;
    setSessionBusy(true);
    setErrorMsg(null);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Please sign in before clocking out.");
      }

      const { data, error } = await supabase
        .from("sessions")
        .update({
          clock_out_at: new Date().toISOString(),
          status: "completed",
        })
        .eq("id", session.id)
        .select()
        .single();

      if (error) throw error;
      setSession(data as DailySession);
    } catch (err: unknown) {
      setErrorMsg(getErrorMessage(err, "Could not close today's session."));
    } finally {
      setSessionBusy(false);
    }
  };

  const tabRecords = useMemo(
    () => records.filter((r) => r.tabId === activeTab),
    [records, activeTab],
  );

  const filteredRecords = useMemo(() => {
    if (filter === "all") return tabRecords;
    return tabRecords.filter((r) => r.outcome === filter);
  }, [tabRecords, filter]);

  const tabStats = useMemo(() => {
    return tabRecords.reduce(
      (acc, r) => {
        acc.total += 1;
        acc[r.outcome] += 1;
        acc.amount += r.amount;
        acc.ape += r.amount * getApeMultiplier(r.frequency);
        return acc;
      },
      { total: 0, success: 0, callback: 0, unsuccessful: 0, amount: 0, ape: 0 },
    );
  }, [tabRecords]);

  const overallTotals = useMemo(() => {
    return records.reduce(
      (acc, r) => {
        acc.totalCalls += 1;
        if (r.outcome === "success") acc.successCalls += 1;
        if (r.outcome === "callback") acc.callbacks += 1;
        acc.totalAmount += r.amount;
        acc.apeCount += r.amount * getApeMultiplier(r.frequency);
        return acc;
      },
      {
        totalCalls: 0,
        successCalls: 0,
        callbacks: 0,
        totalAmount: 0,
        apeCount: 0,
      },
    );
  }, [records]);

  const liveKpis = useMemo(() => {
    const apeCard = {
      title: "APE Count",
      value: formatCurrency(overallTotals.apeCount),
      color: "primary" as const,
      hint: "Monthly × 12 + Annual × 1",
      Icon: TrendingUp,
    };

    if (!initialKpis.length) return [apeCard];

    let hasApeCard = false;
    const mapped = initialKpis.map((kpi) => {
      const normalizedTitle = kpi.title.toLowerCase();
      let value = kpi.value;

      if (normalizedTitle === "total calls") {
        value = String(overallTotals.totalCalls);
      } else if (
        normalizedTitle === "successful calls" ||
        normalizedTitle === "successes"
      ) {
        value = String(overallTotals.successCalls);
      } else if (normalizedTitle === "call backs") {
        value = String(overallTotals.callbacks);
      } else if (normalizedTitle === "close rate") {
        value = formatCurrency(overallTotals.totalAmount);
      } else if (normalizedTitle === "ape count") {
        hasApeCard = true;
        value = formatCurrency(overallTotals.apeCount);
      }

      return {
        ...kpi,
        Icon: KPI_ICON_MAP[kpi.title] ?? FallbackIcon,
        value,
      };
    });

    return hasApeCard ? mapped : [...mapped, apeCard];
  }, [initialKpis, overallTotals]);

  const handleOpenAddModal = () => {
    if (!isClockedIn) return;
    setOutcome("success");
    setAmount("");
    setFrequency("monthly");
    setNote("");
    setIsModalOpen(true);
  };

  const handleRecordCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isClockedIn) return;

    setSavingCall(true);
    setErrorMsg(null);
    const isSuccess = outcome === "success";
    const numericAmount = isSuccess ? Math.max(0, parseFloat(amount) || 0) : 0;
    const savedFrequency: PaymentFrequency | null = isSuccess
      ? frequency
      : null;

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Please sign in before recording a call.");
      }

      const { data, error } = await supabase
        .from("calls")
        .insert({
          date: today,
          outcome,
          tab_id: activeTab,
          amount: numericAmount,
          frequency: savedFrequency,
          note: note.trim() || null,
          session_id: session?.id ?? null,
        })
        .select()
        .single();

      if (error) throw error;

      const newRecord: CallRecord = {
        id: String(data.id),
        dbId: data.id,
        tabId: activeTab,
        time: formatTime(new Date(data.created_at)),
        outcome,
        amount: numericAmount,
        frequency: normalizeFrequency(data.frequency) ?? savedFrequency,
        ape: numericAmount,
        note: note.trim() || undefined,
      };

      setRecords((prev) => [newRecord, ...prev]);
      setIsModalOpen(false);
    } catch (err: unknown) {
      setErrorMsg(getErrorMessage(err, "Failed to save call to Supabase."));
    } finally {
      setSavingCall(false);
    }
  };

  const handleDeleteRow = async (id: string) => {
    const target = records.find((r) => r.id === id);
    if (!target) return;

    setErrorMsg(null);
    if (target.dbId) {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          throw new Error("Please sign in before deleting a call.");
        }

        const { error } = await supabase
          .from("calls")
          .delete()
          .eq("id", target.dbId);

        if (error) {
          setErrorMsg(error.message);
          return;
        }
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error ? err.message : "Failed to delete the call.",
        );
        return;
      }
    }

    setRecords((prev) => prev.filter((r) => r.id !== id));
  };

  const handleDecrementCall = async () => {
    if (!isClockedIn) return;
    const latestForTab = records.find((r) => r.tabId === activeTab);
    if (!latestForTab) return;
    await handleDeleteRow(latestForTab.id);
  };

  const currentTabConfig = TABS.find((t) => t.id === activeTab)!;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Daily Session Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-base-300 bg-base-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-base-content">
              Daily Session — {today}
            </h1>
            {sessionLoading ? (
              <span className="badge badge-ghost badge-sm">Loading...</span>
            ) : isClockedIn ? (
              <span className="badge badge-success badge-sm">Active</span>
            ) : isCompleted ? (
              <span className="badge badge-neutral badge-sm">Completed</span>
            ) : (
              <span className="badge badge-warning badge-sm">Not Started</span>
            )}
          </div>
          <p className="mt-1 text-xs text-base-content/60">
            {session ? (
              <>
                Clocked in at{" "}
                <span className="font-mono font-medium text-base-content">
                  {formatTime(new Date(session.clock_in_at))}
                </span>
                {session.clock_out_at && (
                  <>
                    {" · "}Clocked out at{" "}
                    <span className="font-mono font-medium text-base-content">
                      {formatTime(new Date(session.clock_out_at))}
                    </span>
                  </>
                )}
              </>
            ) : (
              "Clock in to start recording today's calls."
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!session && !sessionLoading && (
            <button
              type="button"
              onClick={handleClockIn}
              disabled={sessionBusy}
              className="btn btn-primary btn-sm px-4"
            >
              {sessionBusy ? "Clocking In..." : "Clock In"}
            </button>
          )}
          {isClockedIn && (
            <button
              type="button"
              onClick={handleClockOut}
              disabled={sessionBusy}
              className="btn btn-error btn-outline btn-sm px-4"
            >
              {sessionBusy ? "Clocking Out..." : "Clock Out"}
            </button>
          )}
          {isCompleted && (
            <span className="text-xs font-medium text-base-content/55">
              Session locked for today
            </span>
          )}
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="alert alert-error text-sm">
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {liveKpis.map((kpi) => (
          <Simplecard key={kpi.title} {...kpi} />
        ))}
      </div>

      {/* Tabs Section */}
      <div className="w-full">
        <div
          role="tablist"
          className="flex flex-wrap gap-1 border-b border-base-300"
        >
          {TABS.map((tab) => {
            const TabIcon = tab.Icon;
            const isActive = activeTab === tab.id;
            const count = records.filter((r) => r.tabId === tab.id).length;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setActiveTab(tab.id);
                  setFilter("all");
                }}
                className={`flex items-center gap-2 rounded-t-xl border border-b-0 px-4 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "border-base-300 bg-base-100 text-base-content"
                    : "border-transparent bg-transparent text-base-content/55 hover:bg-base-300/40 hover:text-base-content"
                }`}
              >
                {TabIcon && <TabIcon className="size-4" />}
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                    isActive
                      ? "bg-primary/15 text-primary"
                      : "bg-base-300/60 text-base-content/60"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Tab Content */}
        <div className="w-full rounded-b-2xl rounded-tr-2xl border border-t-0 border-base-300 bg-base-100 p-5 sm:p-6">
          <div className="flex flex-col gap-4 border-b border-base-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              {currentTabConfig.Icon && (
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <currentTabConfig.Icon className="size-5" />
                </div>
              )}
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-base-content">
                  {currentTabConfig.label}
                </h2>
                <p className="text-xs text-base-content/55">
                  Total recorded:{" "}
                  <span className="font-semibold text-base-content">
                    {tabStats.total} calls
                  </span>{" "}
                  · Revenue:{" "}
                  <span className="font-semibold text-success">
                    {formatCurrency(tabStats.amount)}
                  </span>{" "}
                  · APE:{" "}
                  <span className="font-semibold text-primary">
                    {formatCurrency(tabStats.ape)}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="mr-1 text-xs font-medium uppercase tracking-wider text-base-content/50">
                Calls
              </span>
              <div className="flex items-center overflow-hidden rounded-lg border border-base-300 bg-base-200/50">
                <button
                  type="button"
                  onClick={handleDecrementCall}
                  disabled={!isClockedIn || tabStats.total === 0}
                  className="px-3 py-1.5 text-base font-bold transition hover:bg-base-300/60 disabled:opacity-40"
                  title="Remove latest recorded call"
                  aria-label="Decrease calls"
                >
                  −
                </button>
                <span className="flex min-w-12 items-center justify-center border-x border-base-300 px-3 py-1.5 text-sm font-semibold tabular-nums">
                  {tabStats.total}
                </span>
                <button
                  type="button"
                  onClick={handleOpenAddModal}
                  disabled={!isClockedIn}
                  className="bg-primary px-3 py-1.5 text-base font-bold text-primary-content transition hover:opacity-90 disabled:opacity-40"
                  title={
                    isClockedIn
                      ? "Add and record a new call"
                      : "Clock in to record calls"
                  }
                  aria-label="Increase calls"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { key: "all", label: `All (${tabStats.total})` },
                  { key: "success", label: `Success (${tabStats.success})` },
                  {
                    key: "callback",
                    label: `Call Back (${tabStats.callback})`,
                  },
                  {
                    key: "unsuccessful",
                    label: `Unsuccessful (${tabStats.unsuccessful})`,
                  },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setFilter(pill.key)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    filter === pill.key
                      ? "border-primary bg-primary text-primary-content"
                      : "border-base-300 bg-base-100 text-base-content/70 hover:bg-base-200"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-base-200">
            <table className="table w-full">
              <thead className="bg-base-200/60 text-xs uppercase tracking-wider text-base-content/60">
                <tr>
                  <th>Time</th>
                  <th>Outcome</th>
                  <th>Amount Added</th>
                  <th>Frequency</th>
                  <th>APE</th>
                  <th>Notes</th>
                  <th className="w-16 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-sm text-base-content/50"
                    >
                      No calls recorded yet for{" "}
                      <span className="font-medium text-base-content">
                        {currentTabConfig.label}
                      </span>
                      {isClockedIn ? (
                        <>
                          . Click{" "}
                          <button
                            type="button"
                            onClick={handleOpenAddModal}
                            className="font-semibold text-primary underline"
                          >
                            +
                          </button>{" "}
                          to record a call.
                        </>
                      ) : (
                        "."
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((record) => {
                    const style = OUTCOME_STYLES[record.outcome];
                    return (
                      <tr key={record.id} className="text-sm">
                        <td className="whitespace-nowrap font-mono text-xs text-base-content/75">
                          {record.time}
                        </td>
                        <td>
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}
                          >
                            {style.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap font-semibold tabular-nums">
                          {record.amount > 0 ? (
                            <span className="text-success">
                              {formatCurrency(record.amount)}
                            </span>
                          ) : (
                            <span className="text-base-content/35">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap text-xs capitalize text-base-content/70">
                          {record.frequency ?? "—"}
                        </td>
                        <td className="whitespace-nowrap font-semibold tabular-nums">
                          {record.amount > 0 ? (
                            <span className="text-success">
                              {formatCurrency(record.ape)}
                            </span>
                          ) : (
                            <span className="text-base-content/35">—</span>
                          )}
                        </td>
                        <td className="max-w-xs truncate text-base-content/65">
                          {record.note || "—"}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(record.id)}
                            disabled={!isClockedIn}
                            className="text-xs font-medium text-error hover:underline disabled:opacity-40"
                            title="Delete record"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Outcome Recording Modal */}
      {isModalOpen && (
        <div className="modal modal-open">
          <div className="modal-box max-w-md rounded-2xl">
            <h3 className="text-lg font-semibold">
              Record Call — {currentTabConfig.label}
            </h3>
            <p className="mt-1 text-xs text-base-content/60">
              Select the outcome of this call before saving it to the log.
            </p>

            <form onSubmit={handleRecordCall} className="mt-5 space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-base-content/60">
                  Call Outcome <span className="text-error">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    ["success", "callback", "unsuccessful"] as OutcomeType[]
                  ).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setOutcome(type)}
                      className={`btn btn-sm h-10 ${
                        outcome === type
                          ? OUTCOME_STYLES[type].btn
                          : "btn-outline border-base-300"
                      }`}
                    >
                      {OUTCOME_STYLES[type].label}
                    </button>
                  ))}
                </div>
              </div>

              {outcome === "success" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="call-amount"
                      className="text-xs font-semibold uppercase tracking-wider text-base-content/60"
                    >
                      Amount Added (GHS)
                    </label>
                    <input
                      id="call-amount"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="input input-bordered w-full tabular-nums"
                      autoFocus
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="call-frequency"
                      className="text-xs font-semibold uppercase tracking-wider text-base-content/60"
                    >
                      Frequency
                    </label>
                    <select
                      id="call-frequency"
                      value={frequency}
                      onChange={(e) =>
                        setFrequency(e.target.value as PaymentFrequency)
                      }
                      className="select select-bordered w-full"
                    >
                      <option value="monthly">Monthly</option>
                      <option value="quaterly">Quaterly</option>
                      <option value="semi-annually">Semi-Annually</option>
                      <option value="annually">Annually</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="call-note"
                  className="text-xs font-semibold uppercase tracking-wider text-base-content/60"
                >
                  Notes / Client Name (Optional)
                </label>
                <textarea
                  id="call-note"
                  rows={2}
                  placeholder={
                    outcome === "callback"
                      ? "e.g., Call back tomorrow at 10 AM"
                      : "e.g., Client details or summary..."
                  }
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="textarea textarea-bordered w-full text-sm"
                />
              </div>

              <div className="modal-action mt-6">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCall}
                  className="btn btn-primary btn-sm px-5"
                >
                  {savingCall ? "Saving..." : "Save Call"}
                </button>
              </div>
            </form>
          </div>
          <div
            className="modal-backdrop bg-black/40"
            onClick={() => setIsModalOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
