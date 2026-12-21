import type { ComponentType } from "react";

type Tone = "primary" | "success" | "warning" | "info";

interface SimplecardProps {
  title: string;
  Icon: ComponentType<{ className?: string }>;
  value: string;
  color?: Tone;
  hint?: string;
  change?: string;
  positive?: boolean;
}

const tones: Record<Tone, { well: string; icon: string; bar: string }> = {
  primary: {
    well: "bg-primary/10",
    icon: "text-primary",
    bar: "bg-primary",
  },
  success: {
    well: "bg-success/12",
    icon: "text-success",
    bar: "bg-success",
  },
  warning: {
    well: "bg-warning/15",
    icon: "text-warning",
    bar: "bg-warning",
  },
  info: {
    well: "bg-info/12",
    icon: "text-info",
    bar: "bg-info",
  },
};

const Simplecard = ({
  title,
  Icon,
  value,
  color = "primary",
  hint,
  change,
  positive = true,
}: SimplecardProps) => {
  const tone = tones[color];

  return (
    <article className="relative overflow-hidden rounded-2xl border border-base-300/50 bg-base-100 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <span className={`absolute inset-y-0 left-0 w-1 ${tone.bar}`} />
      <div className="flex items-start justify-between gap-3 pl-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-base-content/45">
            {title}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">
            {value}
          </p>
        </div>
        <div className={`rounded-xl p-2 ${tone.well}`}>
          <Icon className={`size-4 ${tone.icon}`} />
        </div>
      </div>
      {(change || hint) && (
        <div className="mt-3 flex items-center gap-2 pl-2 text-xs">
          {change && (
            <span
              className={`rounded-full px-2 py-0.5 font-semibold ${
                positive
                  ? "bg-success/12 text-success"
                  : "bg-error/12 text-error"
              }`}
            >
              {change}
            </span>
          )}
          {hint && <span className="text-base-content/45">{hint}</span>}
        </div>
      )}
    </article>
  );
};

export default Simplecard;
