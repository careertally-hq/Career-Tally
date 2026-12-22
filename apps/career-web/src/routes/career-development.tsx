import { createFileRoute } from "@tanstack/react-router";
import { CalendarClock, Target } from "lucide-react";
import { useEffect, useState } from "react";

import { Meter, PageHeader, Panel, Pill, type Tone } from "@/components/telemetry";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { pageHead } from "@/lib/career/head";
import { daysUntil, fmtDate, skillDemand } from "@/lib/career/logic";
import { useCareer } from "@/lib/career/store";
import type { RoadmapStatus } from "@/lib/career/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/career-development")({
  head: () =>
    pageHead(
      "Career Development",
      "Skill gaps drawn from ingested job descriptions, a certification study tracker and a quarterly growth roadmap.",
    ),
  component: CareerDevelopment,
});

const ROADMAP_TONE: Record<RoadmapStatus, Tone> = { Planned: "muted", "In Progress": "warning", Done: "success" };

function gapTone(share: number, proficiency: number): { tone: Tone; label: string } {
  if (share >= 0.3 && proficiency <= 2) return { tone: "danger", label: "Priority gap" };
  if (proficiency <= 3) return { tone: "warning", label: "Build depth" };
  return { tone: "success", label: "Strength" };
}

function CareerDevelopment() {
  const applications = useCareer((s) => s.applications);
  const skills = useCareer((s) => s.skills);
  const study = useCareer((s) => s.study);
  const roadmap = useCareer((s) => s.roadmap);
  const toggleMilestone = useCareer((s) => s.toggleMilestone);
  const cycleRoadmap = useCareer((s) => s.cycleRoadmap);

  // The countdown depends on today's date, so it is filled in after the page loads.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);

  const demand = skillDemand(applications, skills);
  const exam = study.find((s) => s.examDate);
  const examDone = exam ? exam.milestones.filter((m) => m.done).length : 0;
  const quarters = [...new Set(roadmap.map((r) => r.quarter))];

  return (
    <div>
      <PageHeader
        eyebrow="Toolkit / Career Development"
        title="Career Development"
        description="What the market keeps asking for, how you measure up today, and the plan to close the difference."
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Skill Gap Matrix" meta={<span className="telemetry-label">From {applications.length} ingested JDs</span>} bodyClassName="p-0">
          <div className="hidden items-center gap-x-4 border-b px-4 py-2 sm:grid sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <span className="telemetry-label">Skill</span>
            <span className="telemetry-label">Requested</span>
            <span className="telemetry-label">Proficiency</span>
            <span className="telemetry-label w-24 text-center">Status</span>
          </div>
          <ul className="divide-y">
            {demand.map((s) => {
              const g = gapTone(s.share, s.proficiency);
              return (
                <li key={s.name} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                  <span className="order-1 truncate text-sm font-medium">{s.name}</span>
                  <div className="order-3 sm:order-2">
                    <Meter value={s.requested} max={applications.length} tone="primary" />
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      {s.requested}/{applications.length} JDs<span className="sm:hidden"> ask for it</span>
                    </p>
                  </div>
                  <div className="order-4 sm:order-3">
                    <Meter value={s.proficiency} max={5} tone={g.tone} />
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">{s.proficiency}/5<span className="sm:hidden"> proficiency</span></p>
                  </div>
                  <Pill tone={g.tone} className="order-2 w-24 justify-center justify-self-end sm:order-4">
                    {g.label}
                  </Pill>
                </li>
              );
            })}
          </ul>
        </Panel>

        <div className="space-y-4">
          {exam?.examDate ? (
            <section className="rounded-lg border border-primary/40 bg-card p-4 shadow-sm">
              <div className="flex items-center gap-2">
                <CalendarClock className="size-4 text-primary" />
                <h2 className="text-sm font-semibold">Target Exam Countdown</h2>
              </div>
              <p className="mt-3 font-mono text-5xl font-semibold tracking-tight" data-testid="exam-countdown">
                {now ? Math.max(0, daysUntil(exam.examDate, now)) : "—"}
                <span className="ml-1 text-lg text-muted-foreground">days</span>
              </p>
              <p className="mt-1 text-sm">{exam.title}</p>
              <p className="font-mono text-xs text-muted-foreground">
                {exam.issuer} · {fmtDate(exam.examDate)}
              </p>
              <Meter value={examDone} max={exam.milestones.length} tone="primary" className="mt-3" />
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                {examDone}/{exam.milestones.length} milestones complete
              </p>
            </section>
          ) : null}

          <Panel title="Quarterly Growth Roadmap" bodyClassName="p-0">
            {quarters.map((q) => (
              <div key={q}>
                <p className="telemetry-label border-b bg-muted/40 px-4 py-1.5">{q}</p>
                <ul className="divide-y border-b last:border-b-0">
                  {roadmap
                    .filter((r) => r.quarter === q)
                    .map((r) => (
                      <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5">
                        <div className="min-w-0">
                          <p className={cn("text-sm", r.status === "Done" && "text-muted-foreground line-through")}>{r.title}</p>
                          {r.source ? <p className="font-mono text-[11px] text-muted-foreground">From feedback {r.source}</p> : null}
                        </div>
                        <Button variant="ghost" size="sm" className="h-auto p-0" onClick={() => cycleRoadmap(r.id)} aria-label={`${r.title}: ${r.status}. Change status`}>
                          <Pill tone={ROADMAP_TONE[r.status]}>{r.status}</Pill>
                        </Button>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </Panel>
        </div>
      </div>

      <Panel title="Certification & Study Tracker" meta={<Pill tone="primary">{study.length} tracks</Pill>} className="mt-4">
        <div className="grid gap-4 lg:grid-cols-3">
          {study.map((item) => {
            const done = item.milestones.filter((m) => m.done).length;
            const pct = Math.round((done / item.milestones.length) * 100);
            return (
              <article key={item.id} className="rounded-md border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold leading-snug">{item.title}</h3>
                    <p className="text-xs text-muted-foreground">{item.issuer}</p>
                  </div>
                  <span className="font-mono text-sm font-semibold">{pct}%</span>
                </div>
                <Meter value={done} max={item.milestones.length} tone={pct === 100 ? "success" : "primary"} className="mt-3" />
                <p className="telemetry-label mt-4 flex items-center gap-1.5">
                  <Target className="size-3" /> Active-recall milestones
                </p>
                <ul className="mt-2 space-y-2">
                  {item.milestones.map((m, i) => (
                    <li key={m.label} className="flex items-start gap-2.5">
                      <Checkbox id={`${item.id}-${i}`} checked={m.done} onCheckedChange={() => toggleMilestone(item.id, i)} className="mt-0.5" />
                      <Label htmlFor={`${item.id}-${i}`} className={cn("text-sm font-normal leading-snug", m.done && "text-muted-foreground line-through")}>
                        {m.label}
                      </Label>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
