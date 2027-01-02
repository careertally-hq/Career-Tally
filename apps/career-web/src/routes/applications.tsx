import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, ArrowUpDown, ExternalLink, FileText, KanbanSquare, Lock, Mail, ShieldCheck, Table as TableIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PageHeader, Pill, ScoreBadge, StageBadge } from "@/components/telemetry";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api, getToken } from "@/lib/api";
import { pageHead } from "@/lib/career/head";
import { fmtDate, fmtK, gateComplete, missingGates, requiresGate, stageIndex } from "@/lib/career/logic";
import { mergeSearch, pickStrings } from "@/lib/career/search";
import { useCareer } from "@/lib/career/store";
import { GATE_KEYS, GATE_LABELS, STAGES, WORK_MODES, type Application, type Stage } from "@/lib/career/types";
import { cn } from "@/lib/utils";

const KEYS = ["view", "mode", "status", "floor", "since", "sort", "app"] as const;

export const Route = createFileRoute("/applications")({
  validateSearch: (search: Record<string, unknown>) => pickStrings(search, KEYS),
  head: () =>
    pageHead(
      "Jobs",
      "Track every application from ingest to offer on a board or table, with a human approval gate before submit.",
    ),
  component: Applications,
});

type SortKey = "company" | "stage" | "mode" | "salary" | "ats" | "date";
const SORTERS: Record<SortKey, (a: Application, b: Application) => number> = {
  company: (a, b) => a.company.localeCompare(b.company),
  stage: (a, b) => stageIndex(a.stage) - stageIndex(b.stage),
  mode: (a, b) => a.mode.localeCompare(b.mode),
  salary: (a, b) => a.salaryMax - b.salaryMax,
  ats: (a, b) => a.ats - b.ats,
  date: (a, b) => a.dateIngested.localeCompare(b.dateIngested),
};
const FLOORS = ["120000", "140000", "150000", "160000"];

function isStage(v: string | undefined): v is Stage {
  return STAGES.some((s) => s === v);
}

const STATE_TO_STAGE: Record<string, Stage> = {
  audited: "Tailoring",
  queued_for_apply: "Human Review",
  apply_prepped: "Human Review",
  target_company_learning: "Tailoring",
  submitted: "Submitted",
  interview: "Interview",
  skipped: "Archived",
};

const STAGE_TO_STATE: Record<Stage, string> = {
  Tailoring: "audited",
  "Human Review": "queued_for_apply",
  Submitted: "submitted",
  Interview: "interview",
  Offer: "interview",
  Archived: "skipped",
};

function mapQueueRow(raw: Record<string, unknown>): Application {
  const id = String(raw.queue_id ?? raw.id ?? "");
  const qState = String(raw.queue_state ?? "audited").toLowerCase();
  const stage = STATE_TO_STAGE[qState] ?? "Tailoring";
  const wmRaw = String(raw.work_mode ?? "Remote").toLowerCase();
  const mode = wmRaw === "hybrid" ? "Hybrid" : wmRaw === "onsite" ? "Onsite" : "Remote";
  const dateStr = String(raw.created_at ?? raw.updated_at ?? "").slice(0, 10) || "—";
  return {
    id,
    company: String(raw.company_name ?? raw.employer_name ?? "Unknown Company"),
    role: String(raw.role_title ?? raw.advertised_title ?? "Opportunity"),
    mode,
    location: String(raw.location_text ?? (mode === "Remote" ? "Remote" : "—")),
    travel: 0,
    salaryMin: 0,
    salaryMax: 0,
    stage,
    peakStage: stage,
    ats: typeof raw.fit_score === "number" ? Math.round(raw.fit_score) : Number(raw.fit_score) || 0,
    dateIngested: dateStr,
    url: String(raw.posting_url ?? ""),
    jdNotes: raw.is_synthetic ? "Synthetic test record" : "",
    skills: [],
    gate: { resume: false, cover: false, metrics: false },
    resumeId: "",
    coverId: "",
    followUpDue: null,
    timeline: [],
  };
}

function Applications() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const demoApps = useCareer((s) => s.applications);
  const move = useCareer((s) => s.move);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const isLive = Boolean(getToken());
  const [liveApps, setLiveApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(isLive);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadLiveQueue = () => {
    if (!isLive) return;
    setLoading(true);
    setLoadError(null);
    api.listQueue({ limit: 100 })
      .then((res) => {
        const rows = (res.items ?? res.queue ?? []) as Record<string, unknown>[];
        setLiveApps(rows.map(mapQueueRow));
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Failed to load queue."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (isLive) loadLiveQueue();
  }, [isLive]);

  const applications = isLive ? liveApps : demoApps;

  const setSearch = (patch: Partial<Record<(typeof KEYS)[number], string | undefined>>) =>
    void navigate({ to: ".", search: (prev) => mergeSearch(prev, patch), replace: true });

  const view = search.view === "table" ? "table" : "board";
  const floor = Number(search.floor) || 0;
  const [sortKeyRaw, sortDir] = (search.sort ?? "date-desc").split("-");
  const sortKey: SortKey = sortKeyRaw && sortKeyRaw in SORTERS ? (sortKeyRaw as SortKey) : "date";

  const filtered = applications.filter(
    (a) =>
      (!search.mode || a.mode === search.mode) &&
      (!search.status || a.stage === search.status) &&
      a.salaryMax >= floor &&
      (!search.since || a.dateIngested >= search.since),
  );
  const sorted = [...filtered].sort((a, b) => SORTERS[sortKey](a, b) * (sortDir === "asc" ? 1 : -1));
  const selected = applications.find((a) => a.id === search.app) ?? null;
  const hasFilters = Boolean(search.mode || search.status || search.floor || search.since);

  /** Every stage change goes through here so the approval gate is enforced on all paths. */
  const attemptMove = (id: string, to: Stage) => {
    const app = applications.find((a) => a.id === id);
    if (!app || app.stage === to) return;
    if (isLive) {
      const toState = STAGE_TO_STATE[to] ?? "audited";
      api.transitionQueue(id, {
        to_state: toState,
        actor: "human_ui",
        human_confirmed: false,
        human_submit_required: true,
      })
        .then(() => {
          toast.success(`${app.company} moved to ${to}`);
          loadLiveQueue();
        })
        .catch((err) => {
          toast.warning("Human approval gate (GR-04)", {
            description: err instanceof Error ? err.message : `Transition to ${to} blocked.`,
          });
          setSearch({ app: id });
        });
      return;
    }
    const result = move(id, to);
    if (result.ok) {
      toast.success(`${app.company} moved to ${to}`);
      return;
    }
    toast.warning("Human approval gate", {
      description: `${result.missing.map((k) => GATE_LABELS[k]).join(", ")} still required before ${to}.`,
    });
    setSearch({ app: id });
  };

  const onDragEnd = (e: DragEndEvent) => {
    const to = e.over ? String(e.over.id) : undefined;
    if (isStage(to)) attemptMove(String(e.active.id), to);
  };

  const toggleSort = (key: SortKey) =>
    setSearch({ sort: `${key}-${sortKey === key && sortDir === "asc" ? "desc" : "asc"}` });

  return (
    <div>
      <PageHeader
        eyebrow="Jobs / Pipeline"
        title="Jobs"
        description="Drag a card between stages or open it for details. Entering Submitted requires all three approval checks."
        actions={
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={view}
            onValueChange={(v) => v && setSearch({ view: v === "table" ? "table" : undefined })}
            aria-label="View"
          >
            <ToggleGroupItem value="board" aria-label="Kanban board">
              <KanbanSquare className="size-4" /> Board
            </ToggleGroupItem>
            <ToggleGroupItem value="table" aria-label="Data table">
              <TableIcon className="size-4" /> Table
            </ToggleGroupItem>
          </ToggleGroup>
        }
      />

      <div className="mb-4 grid grid-cols-2 items-end gap-3 rounded-lg border bg-card p-3 shadow-sm sm:flex sm:flex-wrap">
        <div className="flex min-w-0 flex-col gap-1 sm:w-36">
          <span className="telemetry-label">Work Mode</span>
          <Select value={search.mode ?? "all"} onValueChange={(v) => setSearch({ mode: v === "all" ? undefined : v })}>
            <SelectTrigger aria-label="Work Mode filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All modes</SelectItem>
              {WORK_MODES.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex min-w-0 flex-col gap-1 sm:w-40">
          <span className="telemetry-label">Status</span>
          <Select value={search.status ?? "all"} onValueChange={(v) => setSearch({ status: v === "all" ? undefined : v })}>
            <SelectTrigger aria-label="Status filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stages</SelectItem>
              {STAGES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex min-w-0 flex-col gap-1 sm:w-36">
          <span className="telemetry-label">Salary Floor</span>
          <Select value={search.floor ?? "all"} onValueChange={(v) => setSearch({ floor: v === "all" ? undefined : v })}>
            <SelectTrigger aria-label="Salary Floor filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any</SelectItem>
              {FLOORS.map((f) => (
                <SelectItem key={f} value={f}>
                  {fmtK(Number(f))}+
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex min-w-0 flex-col gap-1 sm:w-44">
          <label htmlFor="since" className="telemetry-label">
            Ingested since
          </label>
          <Input id="since" type="date" value={search.since ?? ""} onChange={(e) => setSearch({ since: e.target.value || undefined })} className="font-mono text-xs" />
        </div>
        {hasFilters ? (
          <Button variant="ghost" size="sm" onClick={() => setSearch({ mode: undefined, status: undefined, floor: undefined, since: undefined })}>
            Clear filters
          </Button>
        ) : null}
        <span className="col-span-2 font-mono text-xs text-muted-foreground sm:ml-auto">
          {filtered.length}/{applications.length} applications
        </span>
      </div>

      {view === "board" ? (
        <DndContext id="pipeline-board" sensors={sensors} onDragEnd={onDragEnd}>
          <div className="flex gap-3 overflow-x-auto pb-3">
            {STAGES.map((stage) => (
              <Column key={stage} stage={stage} apps={filtered.filter((a) => a.stage === stage)} onOpen={(id) => setSearch({ app: id })} />
            ))}
          </div>
        </DndContext>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card shadow-sm">
          <Table className="min-w-[960px]">
            <TableHeader>
              <TableRow>
                <SortHead label="Company / Role" k="company" active={sortKey} dir={sortDir} onSort={toggleSort} />
                <SortHead label="Stage" k="stage" active={sortKey} dir={sortDir} onSort={toggleSort} />
                <SortHead label="Mode" k="mode" active={sortKey} dir={sortDir} onSort={toggleSort} />
                <SortHead label="Salary" k="salary" active={sortKey} dir={sortDir} onSort={toggleSort} />
                <SortHead label="ATS" k="ats" active={sortKey} dir={sortDir} onSort={toggleSort} />
                <SortHead label="Ingested" k="date" active={sortKey} dir={sortDir} onSort={toggleSort} />
                <TableHead>Gate</TableHead>
                <TableHead className="w-44">Move to</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                    No applications match these filters.
                  </TableCell>
                </TableRow>
              ) : null}
              {sorted.map((a) => (
                <TableRow key={a.id}>
                  <TableCell>
                    <button type="button" onClick={() => setSearch({ app: a.id })} className="text-left hover:text-primary">
                      <span className="block font-medium">{a.company}</span>
                      <span className="block text-xs text-muted-foreground">{a.role}</span>
                    </button>
                  </TableCell>
                  <TableCell>
                    <StageBadge stage={a.stage} />
                  </TableCell>
                  <TableCell className="text-sm">{a.mode}</TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">
                    {fmtK(a.salaryMin)}–{fmtK(a.salaryMax)}
                  </TableCell>
                  <TableCell>
                    <ScoreBadge score={a.ats} />
                  </TableCell>
                  <TableCell className="font-mono text-xs">{a.dateIngested}</TableCell>
                  <TableCell>
                    <GatePill app={a} />
                  </TableCell>
                  <TableCell>
                    <StageSelect app={a} onMove={attemptMove} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Sheet open={selected !== null} onOpenChange={(o) => !o && setSearch({ app: undefined })}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {selected ? <Detail app={selected} onMove={attemptMove} /> : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function SortHead({ label, k, active, dir, onSort }: { label: string; k: SortKey; active: SortKey; dir: string | undefined; onSort: (k: SortKey) => void }) {
  const Icon = active !== k ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead aria-sort={active !== k ? "none" : dir === "asc" ? "ascending" : "descending"}>
      <button type="button" onClick={() => onSort(k)} className="telemetry-label inline-flex items-center gap-1 hover:text-foreground">
        {label}
        <Icon className={cn("size-3", active === k && "text-primary")} />
      </button>
    </TableHead>
  );
}

function GatePill({ app }: { app: Application }) {
  const done = 3 - missingGates(app.gate).length;
  return (
    <Pill tone={done === 3 ? "success" : done === 0 ? "muted" : "warning"}>
      <ShieldCheck className="size-3" /> {done}/3
    </Pill>
  );
}

function StageSelect({ app, onMove }: { app: Application; onMove: (id: string, to: Stage) => void }) {
  return (
    <Select value={app.stage} onValueChange={(v) => isStage(v) && onMove(app.id, v)}>
      <SelectTrigger aria-label={`Move ${app.company} to stage`} className="h-8">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STAGES.map((s) => (
          <SelectItem key={s} value={s}>
            {s}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Column({ stage, apps, onOpen }: { stage: Stage; apps: Application[]; onOpen: (id: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  return (
    <section
      ref={setNodeRef}
      data-testid={`column-${stage}`}
      aria-label={`${stage} column`}
      className={cn("flex w-64 shrink-0 flex-col rounded-lg border bg-card/60 transition-colors", isOver && "border-primary bg-secondary")}
    >
      <header className="flex items-center justify-between gap-2 border-b px-3 py-2.5">
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          {requiresGate(stage) && stage === "Submitted" ? <Lock className="size-3.5 text-warning" aria-label="Approval gate" /> : null}
          {stage}
        </span>
        <span className="font-mono text-xs text-muted-foreground">{apps.length}</span>
      </header>
      <div className="flex min-h-40 flex-1 flex-col gap-2 p-2">
        {apps.map((a) => (
          <Card key={a.id} app={a} onOpen={onOpen} />
        ))}
        {apps.length === 0 ? <p className="px-1 py-6 text-center text-xs text-muted-foreground">Drop here</p> : null}
      </div>
    </section>
  );
}

function Card({ app, onOpen }: { app: Application; onOpen: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: app.id });
  return (
    <article
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={() => onOpen(app.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen(app.id);
      }}
      data-testid={`card-${app.id}`}
      aria-label={`${app.company}, ${app.role}`}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      className={cn(
        "cursor-grab touch-none rounded-md border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-secondary",
        isDragging && "relative z-30 cursor-grabbing border-primary shadow-lg",
      )}
    >
      <p className="font-mono text-[10px] text-muted-foreground">{app.id}</p>
      <p className="mt-0.5 text-sm font-semibold leading-snug">{app.company}</p>
      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{app.role}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <ScoreBadge score={app.ats} />
        <GatePill app={app} />
        <Pill>{app.mode}</Pill>
      </div>
      <p className="mt-2 font-mono text-[11px] text-muted-foreground">
        {fmtK(app.salaryMin)}–{fmtK(app.salaryMax)}
      </p>
    </article>
  );
}

function Detail({ app, onMove }: { app: Application; onMove: (id: string, to: Stage) => void }) {
  const resume = useCareer((s) => s.resumes.find((r) => r.id === app.resumeId) ?? null);
  const cover = useCareer((s) => s.coverLetters.find((c) => c.id === app.coverId) ?? null);
  const setGate = useCareer((s) => s.setGate);
  const locked = requiresGate(app.stage);
  const ready = gateComplete(app.gate);
  const preSubmit = stageIndex(app.stage) < stageIndex("Submitted");

  return (
    <>
      <SheetHeader className="text-left">
        <p className="font-mono text-xs text-muted-foreground">{app.id}</p>
        <SheetTitle className="text-xl">{app.company}</SheetTitle>
        <SheetDescription>{app.role}</SheetDescription>
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <StageBadge stage={app.stage} />
          <ScoreBadge score={app.ats} />
          <Pill>{app.mode}</Pill>
        </div>
      </SheetHeader>

      <div className="mt-6 space-y-6">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-md border p-3 text-sm">
          {[
            ["Compensation", `${fmtK(app.salaryMin)}–${fmtK(app.salaryMax)}`],
            ["Location", app.location],
            ["Travel", `${app.travel}%`],
            ["Ingested", fmtDate(app.dateIngested)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="telemetry-label">{label}</dt>
              <dd className="mt-0.5 font-mono text-xs">{value}</dd>
            </div>
          ))}
        </dl>

        <section className={cn("rounded-md border p-3", ready ? "border-success/40" : "border-warning/40")}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className={cn("size-4", ready ? "text-success" : "text-warning")} />
              Human Approval Gate
            </h3>
            <Pill tone={ready ? "success" : "warning"}>{ready ? "Gate passed" : "Review required"}</Pill>
          </div>
          <ul className="mt-3 space-y-2.5">
            {GATE_KEYS.map((key) => (
              <li key={key} className="flex items-center gap-2.5">
                <Checkbox
                  id={`gate-${key}`}
                  checked={app.gate[key]}
                  disabled={locked}
                  onCheckedChange={(v) => setGate(app.id, key, v === true)}
                />
                <Label htmlFor={`gate-${key}`} className="text-sm font-normal">
                  {GATE_LABELS[key]}
                </Label>
              </li>
            ))}
          </ul>
          {locked ? (
            <p className="mt-3 text-xs text-muted-foreground">Checks are locked once an application has been submitted.</p>
          ) : null}
          {preSubmit ? (
            <Button className="mt-3 w-full" disabled={!ready} onClick={() => onMove(app.id, "Submitted")}>
              {ready ? "Approve & mark Submitted" : `Complete ${missingGates(app.gate).length} check(s) to submit`}
            </Button>
          ) : null}
        </section>

        <div className="space-y-1.5">
          <p className="telemetry-label">Move to stage</p>
          <StageSelect app={app} onMove={onMove} />
        </div>

        <section>
          <h3 className="telemetry-label mb-2">Linked documents</h3>
          <div className="space-y-2">
            {resume ? (
              <Link to="/resumes" search={{ open: resume.id }} className="flex items-center gap-3 rounded-md border p-2.5 text-sm hover:bg-secondary">
                <FileText className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate">
                  Resume {resume.id} · {resume.version}
                </span>
                <ScoreBadge score={resume.ats} />
              </Link>
            ) : (
              <p className="rounded-md border border-dashed p-2.5 text-sm text-muted-foreground">No resume linked yet.</p>
            )}
            {cover ? (
              <Link to="/cover-letters" search={{ open: cover.id }} className="flex items-center gap-3 rounded-md border p-2.5 text-sm hover:bg-secondary">
                <Mail className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate">Cover letter {cover.id}</span>
                <ScoreBadge score={cover.recruiterGate} label="REC" />
              </Link>
            ) : (
              <p className="rounded-md border border-dashed p-2.5 text-sm text-muted-foreground">No cover letter linked yet.</p>
            )}
          </div>
        </section>

        <section>
          <h3 className="telemetry-label mb-2">JD notes</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">{app.jdNotes}</p>
          {app.skills.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {app.skills.map((s) => (
                <Pill key={s}>{s}</Pill>
              ))}
            </div>
          ) : null}
          {app.url ? (
            <a href={app.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline">
              Original posting <ExternalLink className="size-3" />
            </a>
          ) : null}
        </section>

        <section>
          <h3 className="telemetry-label mb-2">Timeline</h3>
          <ol className="space-y-3 border-l pl-4">
            {[...app.timeline].reverse().map((t, i) => (
              <li key={`${t.at}-${i}`} className="relative">
                <span className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-primary" />
                <p className="text-sm">{t.text}</p>
                <p className="font-mono text-[11px] text-muted-foreground">{t.at}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
