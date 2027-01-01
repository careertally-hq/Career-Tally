import { createFileRoute, Link } from "@tanstack/react-router";
import { Copy, LayoutGrid, Printer, Rows3, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

import { PageHeader, Pill, ScoreBadge } from "@/components/telemetry";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api, getToken, type ArtifactItem } from "@/lib/api";
import { pageHead } from "@/lib/career/head";
import { mergeSearch, pickStrings } from "@/lib/career/search";
import { useCareer } from "@/lib/career/store";
import type { Resume } from "@/lib/career/types";

const KEYS = ["q", "audit", "layout", "open"] as const;

export const Route = createFileRoute("/resumes")({
  validateSearch: (search: Record<string, unknown>) => pickStrings(search, KEYS),
  head: () =>
    pageHead(
      "Resumes",
      "Tailored resume versions linked to applications, with ATS scores and Onyx layout print audits.",
    ),
  component: Resumes,
});

function AuditPill({ audit }: { audit: Resume["printAudit"] }) {
  return <Pill tone={audit === "Pass" ? "success" : "danger"}>Print {audit}</Pill>;
}

function mapArtifactToResume(a: ArtifactItem): Resume {
  const audit = String(a.print_audit_status ?? "").toLowerCase() === "pass" ? "Pass" : "Needs Trim";
  return {
    id: a.artifact_id,
    version: `v${a.version_no ?? 1}.0`,
    appId: a.queue_id ?? "",
    role: a.title ?? "Tailored Resume",
    company: a.is_synthetic ? "Synthetic" : "Verified Vault",
    ats: typeof a.ats_score === "number" ? a.ats_score : 0,
    printAudit: audit,
    updatedAt: a.updated_at ?? a.created_at ?? "",
    summary: a.content_sha256 ? `Digest: ${a.content_sha256.slice(0, 16)}…` : "Stored in app.career_artifact.",
    skills: [],
    highlights: [],
  };
}

function Resumes() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const demoResumes = useCareer((s) => s.resumes);
  const duplicateResume = useCareer((s) => s.duplicateResume);
  const isLive = Boolean(getToken());
  const [liveResumes, setLiveResumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(isLive);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadLive = () => {
    if (!isLive) return;
    setLoading(true);
    setLoadError(null);
    api.listArtifacts("RESUME", 100)
      .then((res) => setLiveResumes((res.items ?? []).map(mapArtifactToResume)))
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Failed to load resumes."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (isLive) loadLive();
  }, [isLive]);

  const resumes = isLive ? liveResumes : demoResumes;
  const setSearch = (patch: Partial<Record<(typeof KEYS)[number], string | undefined>>) =>
    void navigate({ to: ".", search: (prev) => mergeSearch(prev, patch), replace: true });

  const q = (search.q ?? "").toLowerCase();
  const filtered = resumes.filter(
    (r) =>
      (!q || `${r.id} ${r.company} ${r.role} ${r.version}`.toLowerCase().includes(q)) &&
      (!search.audit || r.printAudit === search.audit),
  );
  const layout = search.layout === "table" ? "table" : "cards";
  const selected = resumes.find((r) => r.id === search.open) ?? null;

  const duplicate = (id: string) => {
    const newId = duplicateResume(id);
    if (newId) {
      toast.success(`Duplicated as ${newId}`);
      setSearch({ open: newId });
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Documents / Resumes"
        title="Resumes"
        description="Every tailored version, the application it targets, and whether it passes the one-page Onyx print audit."
        actions={
          <div className="flex items-center gap-2">
            <Pill tone={isLive ? "success" : "warning"}>
              {isLive ? "LIVE · career-postgres" : "SAMPLE DATA"}
            </Pill>
            <ToggleGroup type="single" variant="outline" size="sm" value={layout} onValueChange={(v) => v && setSearch({ layout: v === "table" ? "table" : undefined })} aria-label="Layout">
              <ToggleGroupItem value="cards" aria-label="Card grid">
                <LayoutGrid className="size-4" /> Cards
              </ToggleGroupItem>
              <ToggleGroupItem value="table" aria-label="Table">
                <Rows3 className="size-4" /> Table
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        }
      />
      {loadError ? (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <span>{loadError}</span>
          <Button variant="outline" size="sm" onClick={loadLive}>Retry</Button>
        </div>
      ) : null}
      {loading ? (
        <p className="mb-4 text-xs text-muted-foreground">Loading live resume artifacts from career-postgres…</p>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full min-w-0 sm:w-auto sm:max-w-sm sm:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Filter resumes" placeholder="Filter by company, role or version…" value={search.q ?? ""} onChange={(e) => setSearch({ q: e.target.value || undefined })} className="pl-9" />
        </div>
        <div className="w-44">
          <Select value={search.audit ?? "all"} onValueChange={(v) => setSearch({ audit: v === "all" ? undefined : v })}>
            <SelectTrigger aria-label="Print audit filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All print audits</SelectItem>
              <SelectItem value="Pass">Pass</SelectItem>
              <SelectItem value="Needs Trim">Needs Trim</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <span className="ml-auto font-mono text-xs text-muted-foreground">
          {filtered.length}/{resumes.length} resumes
        </span>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">No resumes match this filter.</p>
      ) : layout === "cards" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSearch({ open: r.id })}
              className="flex flex-col rounded-lg border bg-card p-4 text-left shadow-sm transition-colors hover:border-primary/50 hover:bg-secondary"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-muted-foreground">{r.id}</span>
                <Pill tone="primary">{r.version}</Pill>
              </div>
              <p className="mt-3 text-sm font-semibold leading-snug">{r.role}</p>
              <p className="text-sm text-muted-foreground">{r.company}</p>
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                <ScoreBadge score={r.ats} />
                <AuditPill audit={r.printAudit} />
              </div>
              <p className="mt-3 font-mono text-[11px] text-muted-foreground">Updated {r.updatedAt}</p>
            </button>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card shadow-sm">
          <Table className="min-w-[760px] whitespace-nowrap">
            <TableHeader>
              <TableRow>
                {["ID", "Version", "Target Role / Company", "ATS", "Onyx Print Audit", "Last Updated"].map((h) => (
                  <TableHead key={h} className="telemetry-label">
                    {h}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={r.id} className="cursor-pointer" onClick={() => setSearch({ open: r.id })}>
                  <TableCell className="font-mono text-xs">{r.id}</TableCell>
                  <TableCell>
                    <Pill tone="primary">{r.version}</Pill>
                  </TableCell>
                  <TableCell>
                    <span className="block font-medium">{r.role}</span>
                    <span className="block text-xs text-muted-foreground">{r.company}</span>
                  </TableCell>
                  <TableCell>
                    <ScoreBadge score={r.ats} />
                  </TableCell>
                  <TableCell>
                    <AuditPill audit={r.printAudit} />
                  </TableCell>
                  <TableCell className="font-mono text-xs">{r.updatedAt}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={selected !== null} onOpenChange={(o) => !o && setSearch({ open: undefined })}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>Onyx Resume Preview</DialogTitle>
                <DialogDescription>
                  <span className="font-mono">
                    {selected.id} · {selected.version}
                  </span>{" "}
                  — tailored for{" "}
                  <Link to="/applications" search={{ app: selected.appId }} className="text-primary hover:underline">
                    {selected.company}
                  </Link>
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-wrap items-center gap-2">
                <ScoreBadge score={selected.ats} />
                <AuditPill audit={selected.printAudit} />
                <div className="ml-auto flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => duplicate(selected.id)}>
                    <Copy className="size-4" /> Duplicate
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      toast.info("Choose “Save as PDF” in the print dialog to download.");
                      window.print();
                    }}
                  >
                    <Printer className="size-4" /> Download
                  </Button>
                </div>
              </div>
              <div className="rounded-md border border-paper-border shadow-sm">
                <OnyxSheet resume={selected} />
              </div>
              <PrintPortal>
                <OnyxSheet resume={selected} />
              </PrintPortal>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Mounts a copy directly on <body> so the print stylesheet can print it alone. */
function PrintPortal({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(<div className="print-only">{children}</div>, document.body);
}

function SheetSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      <h3 className="border-b border-paper-border pb-1 text-[11px] font-semibold uppercase tracking-[0.14em]">{title}</h3>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function OnyxSheet({ resume }: { resume: Resume }) {
  const atoms = useCareer((s) => s.atoms);
  const credentials = useCareer((s) => s.credentials);
  // Unverified evidence never reaches a resume, even if it was linked.
  const highlights = resume.highlights
    .map((id) => atoms.find((a) => a.id === id))
    .filter((a) => a !== undefined && a.verified);
  const certs = credentials.filter((c) => c.status === "Verified" && c.type !== "Diploma");

  return (
    <article className="rounded-md bg-paper p-8 text-[13px] leading-relaxed text-paper-foreground sm:p-10">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight">Verified Candidate</h2>
        <p className="mt-0.5 text-sm font-medium">{resume.role}</p>
        <p className="mt-1 text-xs text-paper-muted">{resume.company || "Career Tally Vault"}</p>
      </header>
      <SheetSection title="Summary">
        <p>{resume.summary}</p>
      </SheetSection>
      {resume.skills.length > 0 ? (
        <SheetSection title="Core Skills">
          <p>{resume.skills.join(" · ")}</p>
        </SheetSection>
      ) : null}
      <SheetSection title="Selected Results">
        {highlights.length === 0 ? (
          <p className="text-paper-muted">No verified evidence is linked to this version yet.</p>
        ) : (
          <ul className="list-disc space-y-1 pl-5">
            {highlights.map((a) => (a ? <li key={a.id}>{a.text}</li> : null))}
          </ul>
        )}
      </SheetSection>
      <SheetSection title="Education & Certifications">
        {certs.length === 0 ? (
          <p className="text-paper-muted">Connect live credentials to populate this section.</p>
        ) : (
          certs.map((c) => (
            <p key={c.id}>
              {c.title} — {c.issuer}
            </p>
          ))
        )}
      </SheetSection>
    </article>
  );
}


