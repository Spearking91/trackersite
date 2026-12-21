"use client";

import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";

type GaugeSlice = {
  name: string;
  value: number;
  fill: string;
};

const Gaugechart = ({ gaugeData }: { gaugeData: GaugeSlice[] }) => {
  const progress = gaugeData[0]?.value ?? 0;

  return (
    <div>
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
            Target 80%
          </span>
        </div>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2 text-center text-xs">
        <div className="rounded-xl bg-success/10 px-3 py-2">
          <p className="text-base-content/45">Repeat buyers</p>
          <p className="mt-0.5 font-semibold text-success">{progress}%</p>
        </div>
        <div className="rounded-xl bg-base-200/70 px-3 py-2">
          <p className="text-base-content/45">Still open</p>
          <p className="mt-0.5 font-semibold">{100 - progress}%</p>
        </div>
      </div>
    </div>
  );
};

export default Gaugechart;
