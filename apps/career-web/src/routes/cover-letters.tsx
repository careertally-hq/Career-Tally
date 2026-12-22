import { createFileRoute, Link } from "@tanstack/react-router";
import { Copy, Download, Save, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Meter, PageHeader, Pill, ScoreBadge, scoreTone } from "@/components/telemetry";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { copyText, downloadText } from "@/lib/career/files";
import { pageHead } from "@/lib/career/head";
import { wordCount } from "@/lib/career/logic";
import { mergeSearch, pickStrings } from "@/lib/career/search";
import { useCareer } from "@/lib/career/store";
import type { CoverLetter } from "@/lib/career/types";

const KEYS = ["q", "open"] as const;

export const Route = createFileRoute("/cover-letters")({
  validateSearch: (search: Record<string, unknown>) => pickStrings(search, KEYS),
  head: () =>
    pageHead(
      "Cover Letters",
      "Tailored cover letters with recruiter and hiring manager audit scores, tone tags and word counts.",
    ),
  component: CoverLetters,
});

function GateScore({ label, score }: { label: string; score: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="telemetry-label">{label}</span>
        <span className="font-mono text-sm font-semibold">{score === 0 ? "—" : score}</span>
      </div>
      <Meter value={score} max={100} tone={score === 0 ? "muted" : scoreTone(score)} className="mt-1" />
    </div>
  );
}

function CoverLetters() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const letters = useCareer((s) => s.coverLetters);
  const setSearch = (patch: Partial<Record<(typeof KEYS)[number], string | undefined>>) =>
    void navigate({ to: ".", search: (prev) => mergeSearch(prev, patch), replace: true });

  const q = (search.q ?? "").toLowerCase();
  const filtered = letters.filter((c) => !q || `${c.id} ${c.company} ${c.role} ${c.tones.join(" ")} ${c.body}`.toLowerCase().includes(q));
  const selected = letters.find((c) => c.id === search.open) ?? null;

  return (
    <div>
      <PageHeader
        eyebrow="Documents / Cover Letters"
        title="Cover Letters"
        description="Each letter passes two audits before it can back a submission: a recruiter scan and a hiring manager review."
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full min-w-0 sm:w-auto sm:max-w-sm sm:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search cover letters" placeholder="Search company, role, tone or text…" value={search.q ?? ""} onChange={(e) => setSearch({ q: e.target.value || undefined })} className="pl-9" />
        </div>
        <span className="ml-auto font-mono text-xs text-muted-foreground">
          {filtered.length}/{letters.length} letters
        </span>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">No cover letters match this search.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSearch({ open: c.id })}
              className="flex flex-col rounded-lg border bg-card p-4 text-left shadow-sm transition-colors hover:border-primary/50 hover:bg-secondary"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-muted-foreground">{c.id}</span>
                <span className="font-mono text-xs text-muted-foreground">{wordCount(c.body)} words</span>
              </div>
              <p className="mt-2 text-sm font-semibold leading-snug">{c.role}</p>
              <p className="text-sm text-muted-foreground">{c.company}</p>
              <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{c.body.split("\n\n")[1] ?? c.body}</p>
              <div className="mt-4 grid grid-cols-2 items-end gap-4">
                <GateScore label="Recruiter Gate" score={c.recruiterGate} />
                <GateScore label="Hiring Manager Gate" score={c.managerGate} />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {c.tones.map((t) => (
                  <Pill key={t}>{t}</Pill>
                ))}
                <span className="ml-auto font-mono text-[11px] text-muted-foreground">Updated {c.updatedAt}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      <Dialog open={selected !== null} onOpenChange={(o) => !o && setSearch({ open: undefined })}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          {selected ? <Editor key={selected.id} letter={selected} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Editor({ letter }: { letter: CoverLetter }) {
  const saveCoverLetter = useCareer((s) => s.saveCoverLetter);
  const [body, setBody] = useState(letter.body);
  const words = wordCount(body);
  const dirty = body !== letter.body;

  return (
    <>
      <DialogHeader>
        <DialogTitle>Preview & Edit</DialogTitle>
        <DialogDescription>
          <span className="font-mono">{letter.id}</span> — {letter.role} at{" "}
          <Link to="/applications" search={{ app: letter.appId }} className="text-primary hover:underline">
            {letter.company}
          </Link>
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-wrap items-center gap-2">
        <ScoreBadge score={letter.recruiterGate} label="Recruiter" />
        <ScoreBadge score={letter.managerGate} label="Hiring Mgr" />
        {letter.tones.map((t) => (
          <Pill key={t}>{t}</Pill>
        ))}
        <span className="ml-auto font-mono text-xs" data-testid="word-count">
          <span className={words > 280 ? "text-destructive" : "text-muted-foreground"}>{words} / 280 words</span>
        </span>
      </div>
      <Textarea aria-label="Cover letter text" value={body} onChange={(e) => setBody(e.target.value)} className="min-h-96 text-sm leading-relaxed" />
      {dirty ? <p className="text-xs text-warning">Unsaved edits. Saved changes should be re-audited before submitting.</p> : null}
      <DialogFooter className="gap-2 sm:justify-between">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void copyText(body, "Cover letter copied")}>
            <Copy className="size-4" /> Copy
          </Button>
          <Button variant="outline" size="sm" onClick={() => downloadText(body, `${letter.id}-${letter.company.replace(/\s+/g, "-")}.txt`)}>
            <Download className="size-4" /> Export .txt
          </Button>
        </div>
        <Button
          size="sm"
          disabled={!dirty}
          onClick={() => {
            saveCoverLetter(letter.id, body);
            toast.success(`${letter.id} saved`);
          }}
        >
          <Save className="size-4" /> Save changes
        </Button>
      </DialogFooter>
    </>
  );
}
