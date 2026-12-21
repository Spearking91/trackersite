"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type ProfitPoint = {
  date: string;
  current: number;
  previous: number;
};

const CustomProfitTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;

  const format = (value?: number) =>
    value == null ? "—" : `GH₵ ${value.toLocaleString()}`;

  return (
    <div className="rounded-xl border border-base-300/60 bg-base-100 px-3 py-2.5 text-xs shadow-lg">
      <p className="mb-1.5 font-medium text-base-content/55">{label}</p>
      <p className="flex items-center gap-2 font-semibold text-primary">
        <span className="size-2 rounded-full bg-primary" />
        {format(payload[0]?.value)}
        <span className="font-normal text-base-content/40">this period</span>
      </p>
      <p className="mt-1 flex items-center gap-2 text-base-content/70">
        <span className="size-2 rounded-full bg-base-300" />
        {format(payload[1]?.value)}
        <span className="font-normal text-base-content/40">last period</span>
      </p>
    </div>
  );
};

const LinegraphProduct = ({ profitData }: { profitData: ProfitPoint[] }) => {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={profitData}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="colorCurrent" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="4 6"
            vertical={false}
            stroke="color-mix(in oklch, var(--color-base-content) 12%, transparent)"
          />
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--color-base-content)" }}
            dy={6}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--color-base-content)" }}
            tickFormatter={(val) =>
              val >= 1000 ? `${Math.round(val / 100) / 10}K` : val
            }
            width={44}
          />
          <Tooltip content={<CustomProfitTooltip />} />
          <Line
            type="monotone"
            dataKey="previous"
            stroke="color-mix(in oklch, var(--color-base-content) 35%, transparent)"
            strokeWidth={1.75}
            strokeDasharray="4 4"
            dot={false}
          />
          <Area
            type="monotone"
            dataKey="current"
            stroke="var(--color-primary)"
            strokeWidth={2.5}
            fill="url(#colorCurrent)"
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export default LinegraphProduct;
