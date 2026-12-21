import type { ReactNode } from "react";
import {
  Calendar,
  ChevronDown,
  Plus,
  TrendingUp,
  PhoneBook,
  PhoneIncoming,
  PhoneOutgoing,
  Star,
  ArrowDownLeftStrokeSquare,
} from "@boxicons/react";

import Simplecard from "@/components/simplecard";
import BarchartDays from "@/components/barchart";
import Gaugechart from "@/components/gaugechart";
import LinegraphProduct from "@/components/linegraphproduct";
import AiAssistant from "@/components/AiAssistant";

const profitData = [
  { date: "1 Jan", current: 4000, previous: 3800 },
  { date: "4 Jan", current: 3900, previous: 3600 },
  { date: "8 Jan", current: 8500, previous: 5200 },
  { date: "12 Jan", current: 7200, previous: 6100 },
  { date: "15 Jan", current: 12324, previous: 5563 },
  { date: "22 Jan", current: 9800, previous: 7100 },
  { date: "29 Jan", current: 13500, previous: 8900 },
];

const barData = [
  { day: "Sun", value: 3200 },
  { day: "Mon", value: 4500 },
  { day: "Tue", value: 8162, highlight: true },
  { day: "Wed", value: 3100 },
  { day: "Thu", value: 2400 },
  { day: "Fri", value: 5200 },
  { day: "Sat", value: 4100 },
];

const gaugeData = [
  { name: "Progress", value: 68, fill: "var(--color-success)" },
  {
    name: "Remaining",
    value: 32,
    fill: "color-mix(in oklch, var(--color-base-content) 12%, transparent)",
  },
];

export const kpis = [
  {
    title: "Total Calls",
    value: "2,884",
    Icon: PhoneBook,
    color: "primary" as const,
    change: "+8.2%",
    hint: "vs last 30 days",
  },
  {
    title: "Successes",
    value: "1,432",
    Icon: PhoneIncoming,
    color: "success" as const,
    change: "+12.1%",
    hint: "closed on the call",
  },
  {
    title: "Call Backs",
    value: "562",
    Icon: PhoneOutgoing,
    color: "warning" as const,
    change: "−3.4%",
    hint: "still in the queue",
    positive: false,
  },
  {
    title: "Close rate",
    value: "49.7%",
    Icon: Star,
    color: "info" as const,
    change: "+2.6 pts",
    hint: "successes / calls",
  },
];

const segments = [
  { name: "New leads", share: 42, tone: "bg-primary" },
  { name: "Warm follow-ups", share: 31, tone: "bg-info" },
  { name: "Closed won", share: 18, tone: "bg-success" },
  { name: "Lost", share: 9, tone: "bg-base-300" },
];

const recentCalls = [
  {
    id: "CL-1042",
    name: "Ama Mensah",
    product: "Life cover",
    outcome: "Closed",
    ape: "GH₵ 12,400",
    agent: "Kwame",
  },
  {
    id: "CL-1041",
    name: "Kojo Boateng",
    product: "Family plan",
    outcome: "Callback",
    ape: "GH₵ 8,150",
    agent: "Abena",
  },
  {
    id: "CL-1038",
    name: "Efua Darko",
    product: "Education",
    outcome: "Closed",
    ape: "GH₵ 6,900",
    agent: "Kwame",
  },
  {
    id: "CL-1034",
    name: "Yaw Owusu",
    product: "Term life",
    outcome: "No answer",
    ape: "—",
    agent: "Nana",
  },
  {
    id: "CL-1029",
    name: "Akosua Frimpong",
    product: "Life cover",
    outcome: "Callback",
    ape: "GH₵ 4,200",
    agent: "Abena",
  },
];

const outcomeTone: Record<string, string> = {
  Closed: "bg-success/12 text-success",
  Callback: "bg-warning/15 text-warning",
  "No answer": "bg-base-200 text-base-content/55",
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
              Calls, close rate, and annual premium for the last 30 days.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-base-300/70 bg-base-100 px-3 py-2 text-xs text-base-content/70">
              <Calendar className="size-3.5 opacity-60" />
              Jan 1 – Feb 1, 2025
            </div>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full border border-base-300/70 bg-base-100 px-3 py-2 text-xs"
            >
              Last 30 days
              <ChevronDown className="size-3.5 opacity-50" />
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full border border-base-300/70 bg-base-100 px-3 py-2 text-xs"
            >
              <Plus className="size-3.5" />
              Add widget
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-medium text-primary-content"
            >
              <ArrowDownLeftStrokeSquare className="size-3.5" />
              Export
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((kpi) => (
            <Simplecard key={kpi.title} {...kpi} />
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="flex flex-col gap-6 xl:col-span-2">
            <Panel title="Total APE" action="GH₵">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-4xl font-semibold tracking-tight tabular-nums">
                    GH₵ 446.7K
                  </p>
                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2 py-0.5 font-semibold text-success">
                      <TrendingUp className="size-3" />
                      24.4%
                    </span>
                    <span className="text-base-content/45">
                      ahead of the previous period
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs text-base-content/55">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-4 rounded-full bg-primary" />
                    This period
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-4 border-t border-dashed border-base-content/30" />
                    Last period
                  </span>
                </div>
              </div>
              <LinegraphProduct profitData={profitData} />

              <div className="mt-6 border-t border-base-200 pt-5">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-base-content/45">
                    Pipeline mix
                  </p>
                  <p className="text-xs text-base-content/40">1,184 open accounts</p>
                </div>
                <div className="flex h-2.5 overflow-hidden rounded-full bg-base-200">
                  {segments.map((segment) => (
                    <div
                      key={segment.name}
                      className={segment.tone}
                      style={{ width: `${segment.share}%` }}
                    />
                  ))}
                </div>
                <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {segments.map((segment) => (
                    <li key={segment.name} className="text-xs">
                      <span className="flex items-center gap-1.5 text-base-content/50">
                        <span className={`size-2 rounded-full ${segment.tone}`} />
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

            <Panel title="Recent calls" action="Today">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-base-200 text-[11px] uppercase tracking-[0.12em] text-base-content/40">
                      <th className="pb-3 font-medium">Call</th>
                      <th className="pb-3 font-medium">Customer</th>
                      <th className="pb-3 font-medium">Product</th>
                      <th className="pb-3 font-medium">Outcome</th>
                      <th className="pb-3 font-medium">APE</th>
                      <th className="pb-3 font-medium">Agent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentCalls.map((call) => (
                      <tr
                        key={call.id}
                        className="border-b border-base-200/70 last:border-0"
                      >
                        <td className="py-3 font-mono text-xs text-base-content/45">
                          {call.id}
                        </td>
                        <td className="py-3 font-medium">{call.name}</td>
                        <td className="py-3 text-base-content/70">
                          {call.product}
                        </td>
                        <td className="py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${outcomeTone[call.outcome]}`}
                          >
                            {call.outcome}
                          </span>
                        </td>
                        <td className="py-3 tabular-nums">{call.ape}</td>
                        <td className="py-3 text-base-content/70">
                          {call.agent}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>

          <div className="flex flex-col gap-6">
            <Panel title="Busiest day" action="This week">
              <p className="mb-1 text-2xl font-semibold tracking-tight tabular-nums">
                Tuesday
              </p>
              <p className="mb-4 text-xs text-base-content/45">
                8,162 calls, the peak of the week
              </p>
              <BarchartDays barData={barData} />
            </Panel>

            <Panel title="Repeat customer rate" action="Rolling 90 days">
              <Gaugechart gaugeData={gaugeData} />
            </Panel>

            <AiAssistant />
          </div>
        </div>
      </div>
    </div>
  );
}
