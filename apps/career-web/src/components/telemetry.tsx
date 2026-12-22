import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import type { Stage } from "@/lib/career/types";

export type Tone = "primary" | "success" | "warning" | "danger" | "muted";

const TONES: Record<Tone, string> = {
  primary: "border-primary/30 bg-primary/10 text-primary",
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-destructive/30 bg-destructive/10 text-destructive",
  muted: "border-border bg-muted text-muted-foreground",
};

/** Monospace status badge. */
export function Pill({ tone = "muted", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-sm border px-1.5 py-0.5 font-mono text-[11px] font-medium uppercase leading-4 tracking-wide",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export const STAGE_TONE: Record<Stage, Tone> = {
  Ingested: "muted",
  Tailoring: "primary",
  "Human Review": "warning",
  Submitted: "success",
  Interviewing: "success",
  Offer: "success",
  Archived: "muted",
};

export function StageBadge({ stage }: { stage: Stage }) {
  return <Pill tone={STAGE_TONE[stage]}>{stage}</Pill>;
}

export function scoreTone(score: number): Tone {
  return score >= 85 ? "success" : score >= 75 ? "warning" : "danger";
}

export function ScoreBadge({ score, label = "ATS" }: { score: number; label?: string }) {
  if (score === 0) return <Pill tone="muted">{label} —</Pill>;
  return (
    <Pill tone={scoreTone(score)}>
      {label} {score}
    </Pill>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="telemetry-label text-primary">{eyebrow}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({
  title,
  meta,
  action,
  className,
  bodyClassName,
  children,
}: {
  title: string;
  meta?: ReactNode;
  action?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("rounded-lg border bg-card text-card-foreground shadow-sm", className)}>
      <header className="flex min-h-12 items-center justify-between gap-3 border-b px-4 py-2">
        <div className="flex min-w-0 items-center gap-3">
          <h2 className="truncate text-sm font-semibold">{title}</h2>
          {meta}
        </div>
        {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
      </header>
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Thin telemetry bar: value out of max. */
export function Meter({ value, max, tone = "primary", className }: { value: number; max: number; tone?: Tone; className?: string }) {
  const pct = max <= 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  const fill = { primary: "bg-primary", success: "bg-success", warning: "bg-warning", danger: "bg-destructive", muted: "bg-muted-foreground" }[tone];
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)} role="img" aria-label={`${pct}%`}>
      <div className={cn("h-full rounded-full transition-all", fill)} style={{ width: `${pct}%` }} />
    </div>
  );
}

const ICON_TONES: Record<Tone, string> = {
  primary: "border-primary/30 bg-primary/10 text-primary",
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-destructive/30 bg-destructive/10 text-destructive",
  muted: "border-border bg-muted text-muted-foreground",
};

/** KPI block: label, icon chip, large mono value, caption and an optional footer such as a Meter. */
export function StatTile({
  label,
  value,
  unit,
  caption,
  icon: Icon,
  tone = "primary",
  children,
}: {
  label: string;
  value: string;
  unit?: string;
  caption: string;
  icon: LucideIcon;
  tone?: Tone;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-card p-4 shadow-sm">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <p className="telemetry-label min-w-0">{label}</p>
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md border", ICON_TONES[tone])}>
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-2 font-mono text-3xl font-semibold tracking-tight">
        {value}
        {unit ? <span className="ml-0.5 text-lg text-muted-foreground">{unit}</span> : null}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{caption}</p>
      {children ? <div className="mt-3">{children}</div> : null}
    </div>
  );
}
