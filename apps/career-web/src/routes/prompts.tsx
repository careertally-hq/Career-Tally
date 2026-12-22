import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Copy, Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader, Pill } from "@/components/telemetry";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/career/files";
import { pageHead } from "@/lib/career/head";
import { extractVariables } from "@/lib/career/logic";
import { mergeSearch, pickStrings } from "@/lib/career/search";
import { useCareer } from "@/lib/career/store";
import { PROMPT_CATEGORIES, type Prompt, type PromptRule } from "@/lib/career/types";
import { cn } from "@/lib/utils";

const KEYS = ["cat", "open"] as const;

export const Route = createFileRoute("/prompts")({
  validateSearch: (search: Record<string, unknown>) => pickStrings(search, KEYS),
  head: () =>
    pageHead(
      "Prompt Library",
      "A categorized, versioned registry of the system prompts behind resume, cover letter, audit and LinkedIn drafting.",
    ),
  component: PromptLibrary,
});

function RuleTag({ rule }: { rule: PromptRule }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1 rounded-sm border bg-muted/50 px-1.5 py-1 font-mono text-[11px] leading-4">
      <span className="text-warning">IF</span> {rule.if}
      <ArrowRight className="size-3 text-muted-foreground" />
      <span className="text-primary">THEN</span> {rule.then}
      <ArrowRight className="size-3 text-muted-foreground" />
      <span className="text-success">THIS</span> {rule.this}
    </span>
  );
}

function PromptLibrary() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const prompts = useCareer((s) => s.prompts);
  const setSearch = (patch: Partial<Record<(typeof KEYS)[number], string | undefined>>) =>
    void navigate({ to: ".", search: (prev) => mergeSearch(prev, patch), replace: true });

  const cat = PROMPT_CATEGORIES.find((c) => c === search.cat);
  const filtered = prompts.filter((p) => !cat || p.category === cat);
  const selected = prompts.find((p) => p.id === search.open) ?? null;

  return (
    <div>
      <PageHeader
        eyebrow="Toolkit / Prompt Library"
        title="Prompt Library"
        description="The instructions behind every draft and audit. Each edit is saved as a new version."
      />

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        {[undefined, ...PROMPT_CATEGORIES].map((c) => (
          <button
            key={c ?? "all"}
            type="button"
            aria-pressed={cat === c}
            onClick={() => setSearch({ cat: c })}
            className={cn(
              "rounded-full border px-3 py-1 text-xs transition-colors",
              cat === c ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary",
            )}
          >
            {c ?? "All categories"}
            <span className="ml-1.5 font-mono">{prompts.filter((p) => !c || p.category === c).length}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {filtered.map((p) => (
          <article key={p.id} className="flex flex-col rounded-lg border bg-card shadow-sm p-4" data-testid={`prompt-${p.id}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="telemetry-label">{p.category}</p>
                <h2 className="mt-1 text-sm font-semibold">{p.name}</h2>
              </div>
              <Pill tone="primary">{p.version}</Pill>
            </div>
            <div className="mt-3 flex flex-col items-start gap-1.5">
              {p.rules.map((r, i) => (
                <RuleTag key={`${r.if}-${i}`} rule={r} />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {extractVariables(p.body).map((v) => (
                <span key={v} className="rounded-sm border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] text-primary">
                  {v}
                </span>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3">
              <span className="font-mono text-[11px] text-muted-foreground">
                {p.id} · updated {p.updatedAt}
              </span>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => void copyText(p.body, "Prompt copied")}>
                  <Copy className="size-4" /> Copy
                </Button>
                <Button variant="outline" size="sm" onClick={() => setSearch({ open: p.id })}>
                  Inspect / Edit
                </Button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <Dialog open={selected !== null} onOpenChange={(o) => !o && setSearch({ open: undefined })}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          {selected ? <Inspector key={selected.id} prompt={selected} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Inspector({ prompt }: { prompt: Prompt }) {
  const savePrompt = useCareer((s) => s.savePrompt);
  const [body, setBody] = useState(prompt.body);
  const dirty = body !== prompt.body;

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex flex-wrap items-center gap-2">
          {prompt.name} <Pill tone="primary">{prompt.version}</Pill>
        </DialogTitle>
        <DialogDescription>
          {prompt.category} · <span className="font-mono">{prompt.id}</span>
        </DialogDescription>
      </DialogHeader>
      <Tabs defaultValue="inspect">
        <TabsList>
          <TabsTrigger value="inspect">Inspect</TabsTrigger>
          <TabsTrigger value="edit">Edit</TabsTrigger>
        </TabsList>
        <TabsContent value="inspect" className="space-y-4">
          <pre className="whitespace-pre-wrap rounded-md border bg-muted/40 p-3 font-mono text-xs leading-relaxed">{prompt.body}</pre>
          <div>
            <p className="telemetry-label mb-1.5">Rules</p>
            <div className="flex flex-col items-start gap-1.5">
              {prompt.rules.map((r, i) => (
                <RuleTag key={`${r.if}-${i}`} rule={r} />
              ))}
            </div>
          </div>
          <div>
            <p className="telemetry-label mb-1.5">Variables</p>
            <div className="flex flex-wrap gap-1.5">
              {extractVariables(prompt.body).map((v) => (
                <span key={v} className="rounded-sm border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] text-primary">
                  {v}
                </span>
              ))}
            </div>
          </div>
        </TabsContent>
        <TabsContent value="edit" className="space-y-2">
          <Textarea aria-label="Prompt text" value={body} onChange={(e) => setBody(e.target.value)} className="min-h-72 font-mono text-xs leading-relaxed" />
          <p className="text-xs text-muted-foreground">Saving creates the next version. Variables in double braces are detected automatically.</p>
        </TabsContent>
      </Tabs>
      <DialogFooter className="gap-2 sm:justify-between">
        <Button variant="outline" size="sm" onClick={() => void copyText(body, "Prompt copied")}>
          <Copy className="size-4" /> Copy
        </Button>
        <Button
          size="sm"
          disabled={!dirty}
          onClick={() => {
            savePrompt(prompt.id, body);
            toast.success("Saved as a new version");
          }}
        >
          <Save className="size-4" /> Save new version
        </Button>
      </DialogFooter>
    </>
  );
}


