import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, CircleDashed, ClipboardCheck, Hourglass, Printer, ShieldCheck } from "lucide-react";

import { PageHeader, Pill, ScoreBadge, StageBadge, StatTile, type Tone } from "@/components/telemetry";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { pageHead } from "@/lib/career/head";
import { auditStatus, type AuditStatus } from "@/lib/career/logic";
import { useCareer } from "@/lib/career/store";
import { GATE_KEYS, GATE_LABELS } from "@/lib/career/types";

export const Route = createFileRoute("/audits")({
  head: () =>
    pageHead(
      "Audits",
      "Every job packet's resume, cover letter and human approval checks in one place, so you can see what still needs your review.",
    ),
  component: Audits,
});

const STATUS_TONE: Record<AuditStatus, Tone> = { Approved: "success", "In review": "warning", "Not started": "muted" };

function Audits() {
  const applications = useCareer((s) => s.applications);
  const resumes = useCareer((s) => s.resumes);
  const coverLetters = useCareer((s) => s.coverLetters);

  const rows = applications.map((app) => ({
    app,
    resume: resumes.find((r) => r.id === app.resumeId),
    cover: coverLetters.find((c) => c.id === app.coverId),
    status: auditStatus(app.gate),
  }));
  const count = (s: AuditStatus) => rows.filter((r) => r.status === s).length;
  const needsTrim = rows.filter((r) => r.resume?.printAudit === "Needs Trim").length;

  return (
    <div>
      <PageHeader
        eyebrow="Documents / Audits"
        title="Audits"
        description="Where each job packet stands: automated document scores next to the three checks only you can tick. Tick the checks from the job itself."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile icon={ShieldCheck} tone="success" label="Approved Packets" value={String(count("Approved"))} caption="All three checks ticked" />
        <StatTile icon={Hourglass} tone="warning" label="In Review" value={String(count("In review"))} caption="Some checks still open" />
        <StatTile icon={CircleDashed} tone="muted" label="Not Started" value={String(count("Not started"))} caption="No checks ticked yet" />
        <StatTile icon={Printer} tone="danger" label="Print Audits to Trim" value={String(needsTrim)} caption="Resumes over one page" />
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg border bg-card shadow-sm">
        <Table className="min-w-[1040px]">
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead>Resume</TableHead>
              <TableHead>Cover letter</TableHead>
              <TableHead>Your checks</TableHead>
              <TableHead className="text-right">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  <ClipboardCheck className="mx-auto mb-2 size-5" />
                  No jobs yet. Add a job to start its audit trail.
                </TableCell>
              </TableRow>
            ) : null}
            {rows.map(({ app, resume, cover, status }) => (
              <TableRow key={app.id} data-testid={`audit-${app.id}`}>
                <TableCell>
                  <Link to="/applications" search={{ app: app.id }} className="font-medium hover:text-primary">
                    {app.company}
                  </Link>
                  <p className="max-w-64 truncate text-xs text-muted-foreground">{app.role}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">{app.id}</p>
                </TableCell>
                <TableCell>
                  <StageBadge stage={app.stage} />
                </TableCell>
                <TableCell>
                  {resume ? (
                    <Link to="/resumes" search={{ open: resume.id }} className="flex flex-wrap items-center gap-1.5">
                      <ScoreBadge score={resume.ats} />
                      <Pill tone={resume.printAudit === "Pass" ? "success" : "warning"}>Print {resume.printAudit}</Pill>
                    </Link>
                  ) : (
                    <span className="text-sm text-muted-foreground">No resume</span>
                  )}
                </TableCell>
                <TableCell>
                  {cover ? (
                    <Link to="/cover-letters" search={{ open: cover.id }} className="flex flex-wrap items-center gap-1.5">
                      <ScoreBadge score={cover.recruiterGate} label="Recruiter" />
                      <ScoreBadge score={cover.managerGate} label="Manager" />
                    </Link>
                  ) : (
                    <span className="text-sm text-muted-foreground">No cover letter</span>
                  )}
                </TableCell>
                <TableCell>
                  <ul className="space-y-1">
                    {GATE_KEYS.map((k) => (
                      <li key={k} className={app.gate[k] ? "flex items-center gap-1.5 whitespace-nowrap text-xs text-success" : "flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground"}>
                        {app.gate[k] ? <Check className="size-3.5" /> : <CircleDashed className="size-3.5" />}
                        {GATE_LABELS[k]}
                        <span className="sr-only">{app.gate[k] ? "done" : "open"}</span>
                      </li>
                    ))}
                  </ul>
                </TableCell>
                <TableCell className="text-right">
                  <Pill tone={STATUS_TONE[status]}>{status}</Pill>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
