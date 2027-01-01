import { createFileRoute } from "@tanstack/react-router";
import { Check, Copy, RefreshCw, Save, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Meter, PageHeader, Pill } from "@/components/telemetry";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api, getToken } from "@/lib/api";
import { copyText } from "@/lib/career/files";
import { pageHead } from "@/lib/career/head";
import { mergeSearch, pickStrings } from "@/lib/career/search";
import { useCareer } from "@/lib/career/store";
import type { LinkedInKey } from "@/lib/career/types";

const KEYS = ["tab"] as const;
const TABS: LinkedInKey[] = ["headline", "about", "experience"];

export const Route = createFileRoute("/linkedin")({
  validateSearch: (search: Record<string, unknown>) => pickStrings(search, KEYS),
  head: () =>
    pageHead(
      "LinkedIn Builder",
      "Compare your current LinkedIn headline, about section and experience bullets with evidence-backed drafts.",
    ),
  component: LinkedInBuilder,
});

function CharBar({ count, limit }: { count: number; limit: number }) {
  const over = count > limit;
  return (
    <div>
      <Meter value={count} max={limit} tone={over ? "danger" : count > limit * 0.9 ? "warning" : "primary"} />
      <p className={`mt-1 font-mono text-[11px] ${over ? "text-destructive" : "text-muted-foreground"}`}>
        {count.toLocaleString("en-US")} / {limit.toLocaleString("en-US")} chars
      </p>
    </div>
  );
}

function Coverage({ text, keywords }: { text: string; keywords: string[] }) {
  const lower = text.toLowerCase();
  const hits = keywords.filter((k) => lower.includes(k.toLowerCase()));
  return (
    <div>
      <p className="telemetry-label mb-1.5">
        Keyword coverage · {hits.length}/{keywords.length}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {keywords.map((k) => {
          const hit = hits.includes(k);
          return (
            <Pill key={k} tone={hit ? "success" : "danger"}>
              {hit ? <Check className="size-3" /> : <X className="size-3" />}
              {k}
            </Pill>
          );
        })}
      </div>
    </div>
  );
}

function LinkedInBuilder() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const LinkedIn = useCareer((s) => s.LinkedIn);
  const setCurrent = useCareer((s) => s.setLinkedInCurrent);
  const setDraft = useCareer((s) => s.setLinkedInDraft);
  const sync = useCareer((s) => s.syncLinkedIn);
  const tab = TABS.find((t) => t === search.tab) ?? "headline";
  const isLive = Boolean(getToken());
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    api.getLinkedIn()
      .then((res) => {
        if (cancelled) return;
        for (const key of TABS) {
          const row = res.sections?.[key];
          if (row) {
            setCurrent(key, row.current_text ?? "");
            setDraft(key, row.draft_text ?? "");
          }
        }
        setLoadError(null);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Failed to load LinkedIn sections.");
      });
    return () => {
      cancelled = true;
    };
  }, [isLive, setCurrent, setDraft]);

  const handleSave = async (key: LinkedInKey) => {
    if (!isLive) {
      toast.info("Sign in to persist LinkedIn edits to career-postgres.");
      return;
    }
    setSaveState("saving");
    try {
      await api.saveLinkedIn(key, {
        current_text: LinkedIn[key].current,
        draft_text: LinkedIn[key].draft,
      });
      setSaveState("saved");
      toast.success(`${LinkedIn[key].label} saved`);
    } catch (err) {
      setSaveState("error");
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
  };

  const handleSync = async (key: LinkedInKey) => {
    if (!isLive) {
      sync(key);
      toast.success("Draft rebuilt from verified evidence");
      return;
    }
    try {
      const res = await api.listClaims(100);
      const lines = (res.items ?? []).map((c) => c.canonical_text).filter(Boolean);
      if (lines.length === 0) {
        toast.info("No verified evidence claims found yet.");
        return;
      }
      const nextDraft =
        key === "headline"
          ? lines[0].slice(0, LinkedIn[key].limit)
          : key === "about"
            ? lines.slice(0, 5).join("\n\n")
            : lines.slice(0, 6).map((l) => `• ${l}`).join("\n");
      setDraft(key, nextDraft);
      toast.success(`Draft synced from ${lines.length} verified claim(s)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to sync verified evidence");
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Toolkit / LinkedIn Builder"
        title="LinkedIn Builder"
        description="Drafts are assembled from verified evidence only. Review, adjust, then copy into your profile yourself."
        actions={
          <Pill tone={isLive ? "success" : "warning"}>
            {isLive ? "LIVE · career-postgres" : "SAMPLE DATA"}
          </Pill>
        }
      />
      {loadError ? (
        <p className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">{loadError}</p>
      ) : null}

      <Tabs value={tab} onValueChange={(v) => void navigate({ to: ".", search: (prev) => mergeSearch(prev, { tab: v === "headline" ? undefined : v }), replace: true })}>
        <TabsList>
          {TABS.map((t) => (
            <TabsTrigger key={t} value={t}>
              {LinkedIn[t].label}
            </TabsTrigger>
          ))}
        </TabsList>
        {TABS.map((t) => {
          const section = LinkedIn[t];
          return (
            <TabsContent key={t} value={t} className="mt-4">
              <div className="grid gap-4 xl:grid-cols-2">
                <section className="min-w-0 rounded-lg border bg-card shadow-sm">
                  <header className="flex min-h-12 items-center justify-between gap-2 border-b px-4 py-2">
                    <h2 className="text-sm font-semibold">Current</h2>
                    <Pill>On profile</Pill>
                  </header>
                  <div className="space-y-4 p-4">
                    <Textarea
                      aria-label={`${section.label} current`}
                      value={section.current}
                      onChange={(e) => setCurrent(t, e.target.value)}
                      className="min-h-40 text-sm leading-relaxed"
                      rows={t === "headline" ? 4 : 12}
                    />
                    <CharBar count={section.current.length} limit={section.limit} />
                    <Coverage text={section.current} keywords={section.keywords} />
                  </div>
                </section>

                <section className="min-w-0 rounded-lg border border-primary/40 bg-card shadow-sm">
                  <header className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
                    <h2 className="text-sm font-semibold">Evidence-Backed Draft</h2>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => void handleSave(t)} disabled={saveState === "saving"}>
                        <Save className="size-4" />
                        {saveState === "saving" ? "Saving..." : saveState === "saved" ? "Saved" : "Save"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void handleSync(t)}
                      >
                        <RefreshCw className="size-4" /> Sync from Evidence Ledger
                      </Button>
                      <Button size="sm" onClick={() => void copyText(section.draft, `${section.label} copied`)}>
                        <Copy className="size-4" /> Copy to Clipboard
                      </Button>
                    </div>
                  </header>
                  <div className="space-y-4 p-4">
                    <Textarea
                      aria-label={`${section.label} draft`}
                      value={section.draft}
                      onChange={(e) => setDraft(t, e.target.value)}
                      className="min-h-40 text-sm leading-relaxed"
                      rows={t === "headline" ? 4 : 12}
                    />
                    <CharBar count={section.draft.length} limit={section.limit} />
                    <Coverage text={section.draft} keywords={section.keywords} />
                  </div>
                </section>
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}



