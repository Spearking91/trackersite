"use client";

import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";

export type GaugePeriod = "daily" | "weekly" | "monthly" | "yearly";

type GaugechartProps = {
  actualByPeriod: Record<GaugePeriod, number>;
  targetsByPeriod: Record<GaugePeriod, number>;
  defaultPeriod?: GaugePeriod;
};

const PERIOD_LABELS: Record<GaugePeriod, string> = {
  daily: "Daily",
  weekly: "Weekly (5d)",
  monthly: "Monthly",
  yearly: "Yearly",
};

const PERIODS: GaugePeriod[] = ["daily", "weekly", "monthly", "yearly"];

const Gaugechart = ({
  actualByPeriod,
  targetsByPeriod,
  defaultPeriod = "monthly",
}: GaugechartProps) => {
  const [period, setPeriod] = useState<GaugePeriod>(defaultPeriod);

  const actualApe = actualByPeriod[period] ?? 0;
  const targetApe = targetsByPeriod[period] ?? 0;

  const rawPct = targetApe > 0 ? (actualApe / targetApe) * 100 : 0;
  const progress = Math.round(rawPct);
  const clampedSlice = Math.min(Math.max(rawPct, 0), 100);
  const remainingSlice = Math.max(100 - clampedSlice, 0);
  const remainingApe = Math.max(targetApe - actualApe, 0);

  const gaugeData = [
    { name: "Achieved", value: clampedSlice, fill: "#22c55e" },
    { name: "Remaining", value: remainingSlice, fill: "#e5e7eb" },
  ];

  return (
    <div>
      <div
        role="tablist"
        aria-label="APE target period"
        className="mb-3 grid grid-cols-4 gap-1 rounded-2xl bg-base-200/80 p-1 text-[11px] font-medium"
      >
        {PERIODS.map((key) => {
          const active = key === period;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setPeriod(key)}
              className={`rounded-xl py-1.5 transition ${
                active
                  ? "bg-base-100 text-base-content shadow-xs"
                  : "text-base-content/55 hover:text-base-content"
              }`}
            >
              {key[0].toUpperCase() + key.slice(1)}
            </button>
          );
        })}
      </div>

      <div className="relative mx-auto h-40 w-full max-w-xs">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={gaugeData}
              cx="50%"
              cy="78%"
              startAngle={180}
              endAngle={0}
              innerRadius={72}
              outerRadius={92}
              dataKey="value"
              stroke="none"
              cornerRadius={8}
            >
              {gaugeData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>

        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
          <span className="text-4xl font-semibold tracking-tight tabular-nums">
            {progress}%
          </span>
          <span className="mt-1 text-xs text-base-content/45">
            {PERIOD_LABELS[period]} target: {targetApe.toLocaleString()} APE
          </span>
        </div>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2 text-center text-xs">
        <div className="rounded-xl bg-success/10 px-3 py-2">
          <p className="text-base-content/45">Actual APE</p>
          <p className="mt-0.5 font-semibold text-success tabular-nums">
            {actualApe.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl bg-base-200/70 px-3 py-2">
          <p className="text-base-content/45">Remaining APE</p>
          <p className="mt-0.5 font-semibold tabular-nums">
            {remainingApe.toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
};

export default Gaugechart;