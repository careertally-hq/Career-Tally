import { createFileRoute, Link } from "@tanstack/react-router";
import { ScrollText, Target } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Meter, PageHeader, Panel, Pill, type Tone } from "@/components/telemetry";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { pageHead } from "@/lib/career/head";
import { feedbackThemes, fmtDate, stamp } from "@/lib/career/logic";
import { useCareer } from "@/lib/career/store";
import { FEEDBACK_SOURCES, SENTIMENTS, STAGES, type FeedbackSource, type Sentiment, type Stage } from "@/lib/career/types";

export const Route = createFileRoute("/feedback")({
  head: () =>
    pageHead(
      "Feedback",
      "Log recruiter, hiring manager and mock interview feedback, spot recurring themes and turn them into goals or prompt rules.",
    ),
  component: FeedbackIngest,
});

const SENTIMENT_TONE: Record<Sentiment, Tone> = { Positive: "success", Neutral: "muted", Critical: "danger" };

function FeedbackIngest() {
  const feedback = useCareer((s) => s.feedback);
  const applications = useCareer((s) => s.applications);
  const prompts = useCareer((s) => s.prompts);
  const addFeedback = useCareer((s) => s.addFeedback);
  const toGoal = useCareer((s) => s.feedbackToGoal);
  const toRule = useCareer((s) => s.feedbackToRule);

  const [source, setSource] = useState<FeedbackSource>("Recruiter");
  const [appId, setAppId] = useState("none");
  const [stage, setStage] = useState<Stage>("Interviewing");
  const [sentiment, setSentiment] = useState<Sentiment>("Neutral");
  const [tags, setTags] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const themes = feedbackThemes(feedback);
  const maxTheme = themes[0]?.count ?? 1;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (notes.trim().length < 10) return setError("Add the raw notes (at least a sentence).");
    addFeedback({
      source,
      appId: appId === "none" ? null : appId,
      stage,
      sentiment,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
      notes: notes.trim(),
      date: stamp(new Date()).slice(0, 10),
    });
    toast.success("Feedback logged");
    setTags("");
    setNotes("");
    setError(null);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Toolkit / Feedback"
        title="Feedback"
        description="Capture what you hear, see what repeats, and decide what it should change."
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-4">
          <Panel title="Log Feedback" meta={<span className="telemetry-label">Input</span>}>
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="f-source">Source</Label>
                <Select value={source} onValueChange={(v) => setSource(v as FeedbackSource)}>
                  <SelectTrigger id="f-source">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FEEDBACK_SOURCES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="f-sentiment">Sentiment</Label>
                <Select value={sentiment} onValueChange={(v) => setSentiment(v as Sentiment)}>
                  <SelectTrigger id="f-sentiment">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SENTIMENTS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="f-app">Linked Application</Label>
                <Select value={appId} onValueChange={setAppId}>
                  <SelectTrigger id="f-app">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not linked</SelectItem>
                    {applications.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.company} — {a.id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="f-stage">Stage</Label>
                <Select value={stage} onValueChange={(v) => setStage(v as Stage)}>
                  <SelectTrigger id="f-stage">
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
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="f-tags">Tags</Label>
                <Input id="f-tags" placeholder="Comma separated" value={tags} onChange={(e) => setTags(e.target.value)} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="f-notes">Raw Notes</Label>
                <Textarea id="f-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-28" placeholder="What was said, as close to verbatim as you can." />
              </div>
              {error ? (
                <p role="alert" className="text-sm text-destructive sm:col-span-2">
                  {error}
                </p>
              ) : null}
              <Button type="submit" className="sm:col-span-2">
                Log feedback
              </Button>
            </form>
          </Panel>

          <Panel title="Insights Panel" meta={<span className="telemetry-label">Recurring themes</span>}>
            {themes.length === 0 ? (
              <p className="text-sm text-muted-foreground">Tag feedback to see themes here.</p>
            ) : (
              <ul className="space-y-3">
                {themes.map((t) => (
                  <li key={t.theme}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-sm font-medium">{t.theme}</span>
                      <span className="shrink-0 font-mono text-xs text-muted-foreground">×{t.count}</span>
                    </div>
                    <Meter value={t.count} max={maxTheme} tone={t.count > 1 ? "warning" : "muted"} className="mt-1" />
                    <p className="mt-1 text-xs text-muted-foreground">{t.sources.join(" · ")}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <Panel title="Feedback Stream" meta={<Pill tone="primary">{feedback.length} entries</Pill>} bodyClassName="p-0">
          <ul className="divide-y">
            {feedback.map((f) => {
              const app = applications.find((a) => a.id === f.appId);
              return (
                <li key={f.id} className="p-4" data-testid={`feedback-${f.id}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">{f.id}</span>
                    <Pill tone="primary">{f.source}</Pill>
                    <Pill tone={SENTIMENT_TONE[f.sentiment]}>{f.sentiment}</Pill>
                    <Pill>{f.stage}</Pill>
                    <span className="ml-auto font-mono text-xs text-muted-foreground">{fmtDate(f.date)}</span>
                  </div>
                  {app ? (
                    <Link to="/applications" search={{ app: app.id }} className="mt-2 inline-block text-sm font-medium hover:text-primary">
                      {app.company} — {app.role}
                    </Link>
                  ) : (
                    <p className="mt-2 text-sm font-medium text-muted-foreground">Not linked to an application</p>
                  )}
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.notes}</p>
                  {f.tags.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {f.tags.map((t) => (
                        <Pill key={t} tone="warning">
                          {t}
                        </Pill>
                      ))}
                    </div>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={f.convertedGoal}
                      onClick={() => {
                        toGoal(f.id);
                        toast.success("Added to the Quarterly Growth Roadmap");
                      }}
                    >
                      <Target className="size-4" /> {f.convertedGoal ? "Goal created" : "Convert to goal"}
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" disabled={f.convertedRule}>
                          <ScrollText className="size-4" /> {f.convertedRule ? "Rule created" : "Convert to prompt rule"}
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        <DropdownMenuLabel>Add rule to prompt</DropdownMenuLabel>
                        {prompts.map((p) => (
                          <DropdownMenuItem
                            key={p.id}
                            onSelect={() => {
                              toRule(f.id, p.id);
                              toast.success(`Rule added to ${p.name}`);
                            }}
                          >
                            {p.name}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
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
