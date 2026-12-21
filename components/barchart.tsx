"use client";

import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";

type DayPoint = {
  day: string;
  value: number;
  highlight?: boolean;
};

const DayTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-xl border border-base-300/60 bg-base-100 px-3 py-2 text-xs shadow-lg">
      <p className="font-medium text-base-content/55">{label}</p>
      <p className="mt-0.5 font-semibold tabular-nums">
        {payload[0].value.toLocaleString()} calls
      </p>
    </div>
  );
};

const BarchartDays = ({ barData }: { barData: DayPoint[] }) => {
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={barData}
          margin={{ top: 12, right: 0, left: 0, bottom: 0 }}
          barCategoryGap="28%"
        >
          <XAxis
            dataKey="day"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--color-base-content)" }}
          />
          <Tooltip
            cursor={{ fill: "rgba(37, 99, 235, 0.06)" }}
            content={<DayTooltip />}
          />
          <Bar dataKey="value" radius={[8, 8, 8, 8]}>
            {barData.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={
                  entry.highlight
                    ? "var(--color-primary)"
                    : "color-mix(in oklch, var(--color-base-content) 14%, transparent)"
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default BarchartDays;
