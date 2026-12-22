import { createFileRoute } from "@tanstack/react-router";
import { Copy, Quote } from "lucide-react";
import { useState } from "react";

import { PageHeader, Panel, Pill } from "@/components/telemetry";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { copyText } from "@/lib/career/files";
import { pageHead } from "@/lib/career/head";
import { fmtDate } from "@/lib/career/logic";
import { useCareer } from "@/lib/career/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/recommendations")({
  head: () =>
    pageHead(
      "Recommendations",
      "Recommendation letters and reusable endorsement quotes tagged by competency.",
    ),
  component: Recommendations,
});

function Recommendations() {
  const recommendations = useCareer((s) => s.recommendations);
  const snippets = useCareer((s) => s.snippets);
  const [competency, setCompetency] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const competencies = [...new Set(snippets.map((s) => s.competency))];
  const visible = snippets.filter((s) => !competency || s.competency === competency);
  const open = recommendations.find((r) => r.id === openId) ?? null;

  return (
    <div>
      <PageHeader
        eyebrow="Documents / Recommendations"
        title="Recommendations"
        description="Letters on file and the endorsements you can quote, word for word, in cover letters or on LinkedIn."
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Letters on File" meta={<Pill tone="primary">{recommendations.length} letters</Pill>} bodyClassName="p-0">
          <ul className="divide-y">
            {recommendations.map((r) => (
              <li key={r.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{r.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {r.title}, {r.organization}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">{fmtDate(r.date)}</span>
                </div>
                <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
                  <dt className="telemetry-label pt-0.5">Relationship</dt>
                  <dd>{r.relationship}</dd>
                  <dt className="telemetry-label pt-0.5">ID</dt>
                  <dd className="font-mono text-xs">{r.id}</dd>
                </dl>
                <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{r.body}</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => setOpenId(r.id)}>
                  Read letter
                </Button>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Reusable Quote Snippets" meta={<Pill tone="primary">{visible.length} quotes</Pill>}>
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by competency">
            {[null, ...competencies].map((c) => (
              <button
                key={c ?? "all"}
                type="button"
                aria-pressed={competency === c}
                onClick={() => setCompetency(c)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs transition-colors",
                  competency === c ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary",
                )}
              >
                {c ?? "All competencies"}
              </button>
            ))}
          </div>
          <ul className="space-y-3">
            {visible.map((s) => {
              const rec = recommendations.find((r) => r.id === s.recId);
              return (
                <li key={s.id} className="rounded-md border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Pill tone="success">{s.competency}</Pill>
                    <Button variant="ghost" size="sm" onClick={() => void copyText(`“${s.text}” — ${rec?.name ?? ""}, ${rec?.title ?? ""}`, "Quote copied")}>
                      <Copy className="size-3.5" /> Copy
                    </Button>
                  </div>
                  <p className="mt-2 flex gap-2 text-sm leading-relaxed">
                    <Quote className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>{s.text}</span>
                  </p>
                  <p className="mt-2 pl-6 text-xs text-muted-foreground">
                    {rec?.name} · {rec?.organization}
                  </p>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent className="sm:max-w-xl">
          {open ? (
            <>
              <DialogHeader>
                <DialogTitle>{open.name}</DialogTitle>
                <DialogDescription>
                  {open.title}, {open.organization} · {fmtDate(open.date)}
                </DialogDescription>
              </DialogHeader>
              <p className="whitespace-pre-line text-sm leading-relaxed">{open.body}</p>
              <div>
                <Button variant="outline" size="sm" onClick={() => void copyText(open.body, "Letter copied")}>
                  <Copy className="size-4" /> Copy letter
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}


