"use client";

import { Phone, CheckCircle, Wallet } from "@boxicons/react"; // or your preferred icons
import { useMemo, useState, type ComponentType } from "react";
import Simplecard from "@/components/simplecard";
import { Education, Recycle, Shield } from "@boxicons/react";

type OutcomeType = "success" | "unsuccessful" | "callback";

type TabId = "education" | "policy" | "sum-assured" | "cross-selling";

interface CallRecord {
  id: string;
  tabId: TabId;
  time: string;
  outcome: OutcomeType;
  amount: number;
  note?: string;
}

interface TabConfig {
  id: TabId;
  label: string;
  Icon?: ComponentType<{ className?: string }>;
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

const INITIAL_RECORDS: CallRecord[] = [
  {
    id: "seed-1",
    tabId: "policy",
    time: "09:14:22 AM",
    outcome: "success",
    amount: 450,
    note: "Updated beneficiary & topped up premium",
  },
  {
    id: "seed-2",
    tabId: "policy",
    time: "09:42:10 AM",
    outcome: "callback",
    amount: 0,
    note: "Client asked to call back at 3 PM",
  },
  {
    id: "seed-3",
    tabId: "education",
    time: "10:05:44 AM",
    outcome: "unsuccessful",
    amount: 0,
    note: "No answer",
  },
];

export default function CallsDashboard({
  initialKpis,
}: {
  initialKpis: SerializableKpiItem[];
}) {
  const [activeTab, setActiveTab] = useState<TabId>("policy");
  const [records, setRecords] = useState<CallRecord[]>(INITIAL_RECORDS);
  const [filter, setFilter] = useState<"all" | OutcomeType>("all");

  // Modal state for recording a new call
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [outcome, setOutcome] = useState<OutcomeType>("success");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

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
        return acc;
      },
      { total: 0, success: 0, callback: 0, unsuccessful: 0, amount: 0 },
    );
  }, [tabRecords]);

  // Overall totals to optionally reflect in the top KPI cards
  const overallTotals = useMemo(() => {
    return records.reduce(
      (acc, r) => {
        acc.totalCalls += 1;
        if (r.outcome === "success") acc.successCalls += 1;
        if (r.outcome === "callback") acc.callbacks += 1;
        acc.totalAmount += r.amount;
        return acc;
      },
      { totalCalls: 0, successCalls: 0, callbacks: 0, totalAmount: 0 },
    );
  }, [records]);

  const liveKpis = useMemo(() => {
    if (!initialKpis.length) return [];
    const dynamicValues = [
      String(overallTotals.totalCalls),
      String(overallTotals.successCalls),
      String(overallTotals.callbacks),
      formatCurrency(overallTotals.totalAmount),
    ];

    return initialKpis.map((kpi, idx) => ({
      ...kpi,
      Icon: KPI_ICON_MAP[kpi.title] ?? FallbackIcon,
      value: dynamicValues[idx] ?? kpi.value,
    }));
  }, [initialKpis, overallTotals]);

  const handleOpenAddModal = () => {
    setOutcome("success");
    setAmount("");
    setNote("");
    setIsModalOpen(true);
  };

  const handleRecordCall = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount =
      outcome === "success" ? Math.max(0, parseFloat(amount) || 0) : 0;

    const newRecord: CallRecord = {
      id: crypto.randomUUID(),
      tabId: activeTab,
      time: formatTime(new Date()),
      outcome,
      amount: numericAmount,
      note: note.trim() || undefined,
    };

    setRecords((prev) => [newRecord, ...prev]);
    setIsModalOpen(false);
  };

  const handleDecrementCall = () => {
    const latestForTab = records.find((r) => r.tabId === activeTab);
    if (!latestForTab) return;
    setRecords((prev) => prev.filter((r) => r.id !== latestForTab.id));
  };

  const handleDeleteRow = (id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
  };

  const currentTabConfig = TABS.find((t) => t.id === activeTab)!;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {liveKpis.map((kpi) => (
          <Simplecard key={kpi.title} {...kpi} />
        ))}
      </div>

      {/* Tabs Section */}
      {/* Tabs Section */}
      <div className="w-full">
        {/* Tab Headers */}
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
          {/* Tab Header: Title + Call Counter (+ / -) */}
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
                  </span>
                </p>
              </div>
            </div>

            {/* + and - Controls */}
            <div className="flex items-center gap-2">
              <span className="mr-1 text-xs font-medium uppercase tracking-wider text-base-content/50">
                Calls
              </span>
              <div className="flex items-center overflow-hidden rounded-lg border border-base-300 bg-base-200/50">
                <button
                  type="button"
                  onClick={handleDecrementCall}
                  disabled={tabStats.total === 0}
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
                  className="bg-primary px-3 py-1.5 text-base font-bold text-primary-content transition hover:opacity-90"
                  title="Add and record a new call"
                  aria-label="Increase calls"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Mini Outcome Summary & Filter Pills */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { key: "all", label: `All (${tabStats.total})` },
                  {
                    key: "success",
                    label: `Success (${tabStats.success})`,
                  },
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

          {/* Recorded Calls Table */}
          <div className="mt-4 overflow-x-auto rounded-xl border border-base-200">
            <table className="table w-full">
              <thead className="bg-base-200/60 text-xs uppercase tracking-wider text-base-content/60">
                <tr>
                  <th>Time</th>
                  <th>Outcome</th>
                  <th>Amount Added</th>
                  <th>Notes</th>
                  <th className="w-16 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 text-center text-sm text-base-content/50"
                    >
                      No calls recorded yet for{" "}
                      <span className="font-medium text-base-content">
                        {currentTabConfig.label}
                      </span>
                      . Click{" "}
                      <button
                        type="button"
                        onClick={handleOpenAddModal}
                        className="font-semibold text-primary underline"
                      >
                        +
                      </button>{" "}
                      to record a call.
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
                        <td className="max-w-xs truncate text-base-content/65">
                          {record.note || "—"}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(record.id)}
                            className="text-xs font-medium text-error hover:underline"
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
              {/* Outcome Selection */}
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

              {/* Amount Added (Required/Active for Success) */}
              {outcome === "success" && (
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
              )}

              {/* Optional Note */}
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
                <button type="submit" className="btn btn-primary btn-sm px-5">
                  Save Call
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
