import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, CircleDashed, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Meter, PageHeader, Panel, Pill, scoreTone } from "@/components/telemetry";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, getToken } from "@/lib/api";
import { pageHead } from "@/lib/career/head";
import { analyzeJD, type RequirementStatus } from "@/lib/career/logic";
import { useCareer } from "@/lib/career/store";
import { WORK_MODES, type EvidenceAtom, type WorkMode } from "@/lib/career/types";

export const Route = createFileRoute("/ingest")({
  head: () =>
    pageHead(
      "Add Job",
      "Paste a job description and preview how your verified career evidence aligns before generating a packet.",
    ),
  component: Ingest,
});

const STATUS_META: Record<RequirementStatus, { tone: "success" | "warning" | "danger"; label: string; icon: typeof CheckCircle2 }> = {
  verified: { tone: "success", label: "Verified", icon: CheckCircle2 },
  unverified: { tone: "warning", label: "Unverified evidence", icon: CircleDashed },
  gap: { tone: "danger", label: "Gap", icon: AlertTriangle },
};

function Ingest() {
  const navigate = useNavigate();
  const skills = useCareer((s) => s.skills);
  const demoAtoms = useCareer((s) => s.atoms);
  const ingest = useCareer((s) => s.ingest);
  const isLive = Boolean(getToken());
  const [liveAtoms, setLiveAtoms] = useState<EvidenceAtom[]>([]);

  useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    api.listClaims(100)
      .then((res) => {
        if (cancelled) return;
        const mapped: EvidenceAtom[] = (res.items ?? []).map((c) => ({
          id: c.claim_id,
          category: c.domain ?? "general",
          text: c.canonical_text,
          metric: "",
          verified: true,
        }));
        setLiveAtoms(mapped);
      })
      .catch(() => {
        if (!cancelled) setLiveAtoms([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isLive]);

  const atoms = isLive ? liveAtoms : demoAtoms;

  const [url, setUrl] = useState("");
  const [jd, setJd] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");
  const [mode, setMode] = useState<WorkMode>("Remote");
  const [location, setLocation] = useState("");
  const [travel, setTravel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);
  const [jdExpanded, setJdExpanded] = useState(false);

  const previewFromUrl = async () => {
    if (!url.trim() && !jd.trim()) {
      setError("Paste a Job URL or Job Description first.");
      return;
    }
    setError(null);
    setPreviewNotice(null);
    setExtracting(true);
    try {
      const res = await api.previewJobUrl({ url: url.trim() || undefined, jd_text: jd.trim() || undefined });
      if (res.status === "blocked" || res.status === "expired") {
        setJdExpanded(true);
        setPreviewNotice(
          res.message ||
            (res.status === "expired"
              ? "This posting appears closed or expired. Paste a fallback JD if you have one."
              : "Posting is gated by CAPTCHA or 2FA. Refresh manually or paste JD text."),
        );
        toast.warning(res.status === "expired" ? "Posting closed or expired" : "Manual session refresh required");
        return;
      }
      const ex = res.extracted;
      if (ex) {
        if (ex.company) setCompany(ex.company);
        if (ex.role_title) setRole(ex.role_title);
        if (ex.location) setLocation(ex.location);
        if (ex.work_mode) setMode(ex.work_mode);
        if (ex.salary_min) setSalaryMin(String(ex.salary_min));
        if (ex.salary_max) setSalaryMax(String(ex.salary_max));
        if (Number.isFinite(ex.travel_pct)) setTravel(String(ex.travel_pct));
        if (ex.jd_text && !jd.trim()) setJd(ex.jd_text);
        if (res.normalized_url) setUrl(res.normalized_url);
        toast.success("Job metadata extracted", { description: `Source: ${res.source ?? "preview-url"}` });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to extract job metadata.");
    } finally {
      setExtracting(false);
    }
  };

  const alignment = useMemo(() => analyzeJD(jd, skills, atoms), [jd, skills, atoms]);
  const counts = {
    verified: alignment.requirements.filter((r) => r.status === "verified").length,
    unverified: alignment.requirements.filter((r) => r.status === "unverified").length,
    gap: alignment.requirements.filter((r) => r.status === "gap").length,
  };

  const loadSample = async () => {
    if (isLive) return;
    const mod = await import("@/data/mockData");
    const sp = mod.SAMPLE_POSTING;
    setUrl(sp.url);
    setJd(sp.jd);
    setCompany(sp.company);
    setRole(sp.role);
    setSalaryMin(sp.salaryMin);
    setSalaryMax(sp.salaryMax);
    setMode(sp.mode);
    setLocation(sp.location);
    setTravel(sp.travel);
    setError(null);
  };

  const generate = async () => {
    const min = Number(salaryMin) || 0;
    const max = Number(salaryMax) || min;
    if (!company.trim() || !role.trim()) return setError("Company and Role Title are required.");
    if (jd.trim().length < 40) return setError("Paste the job description so requirements can be extracted.");
    if (max < min) return setError("Compensation maximum is lower than the minimum.");
    setError(null);
    if (isLive) {
      try {
        const res = await api.importQueue({
          url: url.trim() || undefined,
          raw_text: `${role.trim()} @ ${company.trim()}\n${jd.trim()}`,
          human_submit_required: true,
        }) as { imported?: Array<{ queue_id?: string }>; items?: Array<{ queue_id?: string }> };
        const realId = res?.imported?.[0]?.queue_id ?? res?.items?.[0]?.queue_id ?? "";
        toast.success("Job saved to career-postgres", { description: "Awaiting human review (GR-04)." });
        void navigate({ to: "/applications", search: realId ? { app: realId } : {} });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save job to career-api.");
      }
      return;
    }
    const id = ingest(
      {
        company: company.trim(),
        role: role.trim(),
        url: url.trim(),
        jd,
        mode,
        location: location.trim() || (mode === "Remote" ? "Remote" : "—"),
        travel: Math.min(100, Math.max(0, Number(travel) || 0)),
        salaryMin: min,
        salaryMax: max,
      },
      alignment,
    );
    toast.success(`${id} created in Tailoring`, { description: "Draft resume and cover letter are waiting for your review." });
    void navigate({ to: "/applications", search: { app: id } });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Jobs / Add Job"
        title="Add Job"
        description="Capture a posting, see which requirements your verified evidence covers, then generate a packet for review."
        actions={
          <div className="flex items-center gap-2">
            <Pill tone={isLive ? "success" : "warning"}>
              {isLive ? "LIVE · career-postgres" : "SAMPLE DATA"}
            </Pill>
            {!isLive ? (
              <Button variant="outline" size="sm" onClick={() => void loadSample()}>
                Load sample posting
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Job Posting" meta={<span className="telemetry-label">Input</span>}>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="url">Job URL</Label>
              <div className="flex gap-2">
                <Input id="url" type="url" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} className="font-mono text-xs" />
                <Button type="button" variant="outline" size="sm" onClick={() => void previewFromUrl()} disabled={extracting} className="shrink-0">
                  {extracting ? "Extracting..." : "Auto-extract"}
                </Button>
              </div>
              {previewNotice ? (
                <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning-foreground">{previewNotice}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="jd">Job Description (Fallback)</Label>
                <Button type="button" variant="ghost" size="sm" onClick={() => setJdExpanded((v) => !v)} className="h-7 px-2 text-xs">
                  {jdExpanded ? "Collapse" : "Expand fallback JD"}
                </Button>
              </div>
              {jdExpanded || jd.length > 0 ? (
                <>
                  <Textarea
                    id="jd"
                    placeholder="Paste the full job description here if URL auto-extract is blocked or expired…"
                    value={jd}
                    onChange={(e) => setJd(e.target.value)}
                    className="min-h-64 text-sm leading-relaxed"
                  />
                  <p className="font-mono text-[11px] text-muted-foreground">{jd.length.toLocaleString("en-US")} chars</p>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">Optional fallback — auto-expands if the URL is blocked or expired.</p>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="company">Company</Label>
                <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="role">Role Title</Label>
                <Input id="role" value={role} onChange={(e) => setRole(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="min">Compensation Range (USD)</Label>
                <div className="flex items-center gap-2">
                  <Input id="min" inputMode="numeric" placeholder="Min" aria-label="Compensation minimum" value={salaryMin} onChange={(e) => setSalaryMin(e.target.value.replace(/\D/g, ""))} className="font-mono" />
                  <span className="text-muted-foreground">–</span>
                  <Input inputMode="numeric" placeholder="Max" aria-label="Compensation maximum" value={salaryMax} onChange={(e) => setSalaryMax(e.target.value.replace(/\D/g, ""))} className="font-mono" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mode">Work Mode</Label>
                <Select value={mode} onValueChange={(v) => setMode(v as WorkMode)}>
                  <SelectTrigger id="mode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {WORK_MODES.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="location">Location</Label>
                <Input id="location" value={location} onChange={(e) => setLocation(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="travel">Travel %</Label>
                <Input id="travel" inputMode="numeric" value={travel} onChange={(e) => setTravel(e.target.value.replace(/\D/g, ""))} className="font-mono" />
              </div>
            </div>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <Button className="w-full" onClick={generate}>
              <Sparkles className="size-4" />
              Generate Application Packet
            </Button>
            <p className="text-xs text-muted-foreground">
              Creates the application in <span className="font-mono">Tailoring</span> with draft documents. Nothing is sent to an employer.
            </p>
          </div>
        </Panel>

        <Panel
          title="Evidence Alignment Preview"
          meta={<Pill tone={jd.trim() ? "primary" : "muted"}>{jd.trim() ? "Live" : "Idle"}</Pill>}
        >
          {alignment.requirements.length === 0 ? (
            <div className="flex min-h-80 flex-col items-center justify-center text-center">
              <CircleDashed className="size-8 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">Waiting for a job description</p>
              <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                Paste a posting on the left, or load the sample, to see requirements matched against your evidence ledger.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
                <div>
                  <p className="telemetry-label">Estimated ATS Match Score</p>
                  <p className="mt-1 font-mono text-5xl font-semibold tracking-tight" data-testid="ats-score">
                    {alignment.score}
                    <span className="text-xl text-muted-foreground">/100</span>
                  </p>
                </div>
                <div className="space-y-2">
                  <Meter value={alignment.score} max={100} tone={scoreTone(alignment.score)} className="h-2" />
                  <div className="flex flex-wrap gap-2">
                    <Pill tone="success">{counts.verified} verified</Pill>
                    <Pill tone="warning">{counts.unverified} unverified</Pill>
                    <Pill tone="danger">{counts.gap} gaps</Pill>
                  </div>
                  <p className="text-xs text-muted-foreground">Only verified evidence counts toward the score.</p>
                </div>
              </div>

              <div>
                <p className="telemetry-label mb-2">Extracted requirements · {alignment.requirements.length}</p>
                <ul className="divide-y rounded-md border">
                  {alignment.requirements.map((r) => {
                    const meta = STATUS_META[r.status];
                    return (
                      <li key={r.skill} className="p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <meta.icon className={`size-4 shrink-0 ${r.status === "verified" ? "text-success" : r.status === "unverified" ? "text-warning" : "text-destructive"}`} />
                          <span className="text-sm font-medium">{r.skill}</span>
                          <Pill tone={meta.tone}>{meta.label}</Pill>
                          <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                            weight {r.weight} · {r.mentions}× in JD
                          </span>
                        </div>
                        <p className="mt-1.5 pl-6 text-sm text-muted-foreground">
                          {r.atom ? (
                            <>
                              <span className="font-mono text-[11px] text-foreground">{r.atom.id}</span> {r.atom.text}
                              {r.status === "unverified" ? " — needs a source before it can be used." : ""}
                            </>
                          ) : (
                            "No evidence in the ledger. This will be left out of drafts rather than invented."
                          )}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
