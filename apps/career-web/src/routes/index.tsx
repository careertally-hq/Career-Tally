import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, ArrowRight, BriefcaseBusiness, CheckCircle2, FileCheck2, Gauge, Inbox, MessageSquare, MoveRight, PencilLine, ShieldCheck, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { Meter, PageHeader, Panel, Pill, StatTile, type Tone } from "@/components/telemetry";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { pageHead } from "@/lib/career/head";
import { fmtDate, funnel, gateComplete, kpis, missingGates } from "@/lib/career/logic";
import { useCareer } from "@/lib/career/store";
import type { ActivityKind } from "@/lib/career/types";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Home",
      "Pipeline telemetry, items awaiting your approval and recent activity across your job search.",
    ),
  component: Dashboard,
});

const funnelConfig = { count: { label: "Applications", color: "var(--chart-1)" } } satisfies ChartConfig;
const weeklyConfig = {
  applications: { label: "Applications", color: "var(--chart-1)" },
  documents: { label: "Documents", color: "var(--chart-2)" },
  feedback: { label: "Feedback", color: "var(--chart-3)" },
} satisfies ChartConfig;

const KIND_ICON: Record<ActivityKind, typeof Activity> = {
  compile: FileCheck2,
  gate: CheckCircle2,
  feedback: MessageSquare,
  ingest: Inbox,
  move: MoveRight,
  edit: PencilLine,
};
const KIND_TONE: Record<ActivityKind, string> = {
  compile: "text-primary",
  gate: "text-success",
  feedback: "text-warning",
  ingest: "text-primary",
  move: "text-muted-foreground",
  edit: "text-muted-foreground",
};

type QueueItem = { key: string; tone: Tone; label: string; title: string; detail: string; actions: ReactNode };

function Dashboard() {
  const applications = useCareer((s) => s.applications);
  const atoms = useCareer((s) => s.atoms);
  const resumes = useCareer((s) => s.resumes);
  const activity = useCareer((s) => s.activity);
  const weekly = useCareer((s) => s.weekly);
  const move = useCareer((s) => s.move);
  const markFollowUpSent = useCareer((s) => s.markFollowUpSent);

  const k = kpis(applications, atoms);
  const funnelData = funnel(applications);

  const queue: QueueItem[] = [];
  for (const a of applications) {
    if (a.stage === "Human Review") {
      const ready = gateComplete(a.gate);
      queue.push({
        key: `review-${a.id}`,
        tone: "warning",
        label: ready ? "Ready for Final Submit Review" : `Audit checks outstanding (${3 - missingGates(a.gate).length}/3)`,
        title: `${a.company} — ${a.role}`,
        detail: ready ? "All three audits passed. Submitting is your call." : "Complete the approval checklist before this can be submitted.",
        actions: (
          <>
            <Button asChild size="sm" variant="outline">
              <Link to="/applications" search={{ app: a.id }}>
                Review
              </Link>
            </Button>
            {ready ? (
              <Button
                size="sm"
                onClick={() => {
                  const r = move(a.id, "Submitted");
                  if (r.ok) toast.success(`${a.company} marked Submitted`);
                }}
              >
                Approve & Submit
              </Button>
            ) : null}
          </>
        ),
      });
    }
    if (a.followUpDue) {
      queue.push({
        key: `follow-${a.id}`,
        tone: "primary",
        label: "Follow-up Due",
        title: `${a.company} — ${a.role}`,
        detail: `Due ${fmtDate(a.followUpDue)} · currently ${a.stage}`,
        actions: (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              markFollowUpSent(a.id);
              toast.success(`Follow-up logged for ${a.company}`);
            }}
          >
            Mark sent
          </Button>
        ),
      });
    }
  }
  for (const r of resumes) {
    if (r.printAudit === "Needs Trim") {
      queue.push({
        key: `trim-${r.id}`,
        tone: "danger",
        label: "Print audit: Needs Trim",
        title: `${r.id} ${r.version} — ${r.company}`,
        detail: "Resume runs past one page in the Onyx layout.",
        actions: (
          <Button asChild size="sm" variant="outline">
            <Link to="/resumes" search={{ open: r.id }}>
              Open resume
            </Link>
          </Button>
        ),
      });
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Home"
        title="Dashboard"
        description="Live telemetry for your search. Nothing is submitted without your approval."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile icon={BriefcaseBusiness} label="Active Jobs" value={String(k.active)} caption={`${applications.length - k.active} archived`} />
        <StatTile
          icon={TrendingUp}
          tone="success"
          label="Interview Conversion Rate"
          value={String(k.conversion)}
          unit="%"
          caption={`${k.interviewed} of ${k.submitted} submitted reached interview`}
        />
        <StatTile icon={Gauge} label="Avg. ATS Match Score" value={String(k.avgAts)} caption="Across active applications">
          <Meter value={k.avgAts} max={100} tone="primary" />
        </StatTile>
        <StatTile icon={ShieldCheck} tone="success" label="Verified Evidence Atoms" value={String(k.verifiedAtoms)} unit={`/${k.totalAtoms}`} caption={`${k.totalAtoms - k.verifiedAtoms} awaiting a source`}>
          <Meter value={k.verifiedAtoms} max={k.totalAtoms} tone="success" />
        </StatTile>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel title="Application Pipeline Funnel" meta={<span className="telemetry-label">Reached stage</span>}>
          <ChartContainer config={funnelConfig} className="aspect-auto h-64 w-full">
            <BarChart data={funnelData} layout="vertical" margin={{ left: 12, right: 16 }}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="stage" width={96} tickLine={false} axisLine={false} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
              <Bar dataKey="count" fill="var(--color-count)" radius={3} barSize={18} />
            </BarChart>
          </ChartContainer>
        </Panel>
        <Panel title="Weekly Activity Velocity" meta={<span className="telemetry-label">Last 8 weeks</span>}>
          <ChartContainer config={weeklyConfig} className="aspect-auto h-64 w-full">
            <AreaChart data={weekly} margin={{ left: 0, right: 12, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Area type="monotone" dataKey="documents" stackId="a" stroke="var(--color-documents)" fill="var(--color-documents)" fillOpacity={0.18} />
              <Area type="monotone" dataKey="applications" stackId="a" stroke="var(--color-applications)" fill="var(--color-applications)" fillOpacity={0.25} />
              <Area type="monotone" dataKey="feedback" stackId="a" stroke="var(--color-feedback)" fill="var(--color-feedback)" fillOpacity={0.18} />
            </AreaChart>
          </ChartContainer>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel title="Action Queue" meta={<Pill tone="warning">{queue.length} awaiting you</Pill>} bodyClassName="p-0">
          {queue.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">Nothing is waiting on you right now.</p>
          ) : (
            <ul className="divide-y">
              {queue.map((q) => (
                <li key={q.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <Pill tone={q.tone}>{q.label}</Pill>
                    <p className="mt-1.5 text-sm font-medium sm:truncate">{q.title}</p>
                    <p className="text-xs text-muted-foreground sm:truncate">{q.detail}</p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-2 sm:flex-row">{q.actions}</div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel
          title="Recent Telemetry Feed"
          action={
            <Button asChild size="sm" variant="ghost">
              <Link to="/applications">
                Pipeline <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          }
          bodyClassName="p-0"
        >
          <ul className="max-h-[26rem] divide-y overflow-y-auto">
            {activity.slice(0, 14).map((a) => {
              const Icon = KIND_ICON[a.kind];
              return (
                <li key={a.id} className="flex items-start gap-3 px-4 py-2.5">
                  <Icon className={`mt-0.5 size-4 shrink-0 ${KIND_TONE[a.kind]}`} />
                  <div className="min-w-0">
                    <p className="text-sm">{a.text}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {a.at} · {a.kind}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
