import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { FileText, KanbanSquare, LogOut, Mail, Menu, Moon, Plus, ScrollText, Search, ShieldCheck, Sun } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { BrandMark } from "@/components/brand-mark";
import { NAV, sectionFor, type NavSection }
from "@/components/nav";
import { api, getToken, type SyncStatusResponse } from "@/lib/api";
import { Pill } from "@/components/telemetry";
import { Button } from "@/components/ui/button";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Toaster } from "@/components/ui/sonner";
import { gateComplete } from "@/lib/career/logic";
import { useCareer } from "@/lib/career/store";
import { GATE_KEYS, GATE_LABELS } from "@/lib/career/types";
import { cn } from "@/lib/utils";

/** Shared page frame: header, sub-tabs and content line up on the same edges. */
const FRAME = "mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10";
const SEARCH_HINT = "Search jobs by company or role...";

function signOut() {
  window.dispatchEvent(new Event('ct-signout'));
}

function ThemeToggle() {
  const [dark, setDark] = useState(true);
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("ct-theme", next ? "dark" : "light");
    } catch {
      // Storage unavailable: the choice lasts for this visit only.
    }
  };
  return (
    <Button variant="outline" size="sm" onClick={toggle}>
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
      {dark ? "Switch to light mode" : "Switch to dark mode"}
    </Button>
  );
}

function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const applications = useCareer((s) => s.applications);
  const resumes = useCareer((s) => s.resumes);
  const coverLetters = useCareer((s) => s.coverLetters);
  const prompts = useCareer((s) => s.prompts);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (fn: () => void) => {
    setOpen(false);
    fn();
  };
  const views = NAV.flatMap((s) => (s.tabs.length > 0 ? s.tabs : [{ to: s.to, title: s.title, icon: s.icon }]));

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search jobs by company or role"
        className="flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-md border bg-card text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:w-auto sm:min-w-0 sm:max-w-sm sm:flex-1 sm:shrink sm:justify-start sm:px-3"
      >
        <Search className="size-4 shrink-0" />
        <span className="hidden truncate sm:inline">{SEARCH_HINT}</span>
        <kbd className="ml-auto hidden rounded-sm border bg-muted px-1.5 font-mono text-[10px] xl:inline">⌘K</kbd>
      </button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder={SEARCH_HINT} />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Jobs">
            {applications.map((a) => (
              <CommandItem
                key={a.id}
                value={`${a.id} ${a.company} ${a.role}`}
                onSelect={() => go(() => navigate({ to: "/applications", search: { app: a.id } }))}
              >
                <KanbanSquare />
                <span className="truncate">
                  {a.company} — {a.role}
                </span>
                <span className="ml-auto font-mono text-xs text-muted-foreground">{a.id}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Resumes">
            {resumes.map((r) => (
              <CommandItem
                key={r.id}
                value={`${r.id} resume ${r.company} ${r.role} ${r.version}`}
                onSelect={() => go(() => navigate({ to: "/resumes", search: { open: r.id } }))}
              >
                <FileText />
                <span className="truncate">
                  {r.company} — {r.role}
                </span>
                <span className="ml-auto font-mono text-xs text-muted-foreground">
                  {r.id} {r.version}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Cover letters">
            {coverLetters.map((c) => (
              <CommandItem
                key={c.id}
                value={`${c.id} cover letter ${c.company} ${c.role}`}
                onSelect={() => go(() => navigate({ to: "/cover-letters", search: { open: c.id } }))}
              >
                <Mail />
                <span className="truncate">
                  {c.company} — {c.role}
                </span>
                <span className="ml-auto font-mono text-xs text-muted-foreground">{c.id}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Prompts">
            {prompts.map((p) => (
              <CommandItem
                key={p.id}
                value={`${p.id} prompt ${p.name} ${p.category}`}
                onSelect={() => go(() => navigate({ to: "/prompts", search: { open: p.id } }))}
              >
                <ScrollText />
                <span className="truncate">{p.name}</span>
                <span className="ml-auto font-mono text-xs text-muted-foreground">{p.version}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Views">
            {views.map((item) => (
              <CommandItem key={item.to} value={`view ${item.title}`} onSelect={() => go(() => navigate({ to: item.to }))}>
                <item.icon />
                {item.title}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}

function SubTabs({ section, pathname }: { section: NavSection; pathname: string }) {
  return (
    <div className="border-b bg-card/40">
      <nav aria-label={`${section.title} sections`} className={cn(FRAME, "flex gap-1 overflow-x-auto")}>
        {section.tabs.map((tab) => {
          const active = pathname === tab.to;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition-colors",
                active
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
              )}
            >
              <tab.icon className={cn("size-4", active && "text-primary")} />
              {tab.title}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function MobileMenu({
  open,
  onOpenChange,
  pathname,
  onOpenStatus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pathname: string;
  onOpenStatus: () => void;
}) {
  const current = sectionFor(pathname);
  const close = () => onOpenChange(false);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="flex w-[85%] flex-col gap-0 overflow-y-auto p-0 sm:max-w-xs">
        <SheetHeader className="border-b px-4 py-3 text-left">
          <SheetTitle className="flex items-center gap-2 text-[15px]">
            <BrandMark className="size-7" />
            Career Tally
          </SheetTitle>
          <SheetDescription className="sr-only">Main menu</SheetDescription>
        </SheetHeader>
        <nav aria-label="Main menu" className="flex-1 space-y-1 p-3">
          {NAV.map((s) => (
            <div key={s.key}>
              <Link
                to={s.to}
                onClick={close}
                aria-current={current?.key === s.key && s.tabs.length === 0 ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium",
                  current?.key === s.key ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                )}
              >
                <s.icon className={cn("size-4", current?.key === s.key && "text-primary")} />
                {s.title}
              </Link>
              {s.tabs.length > 0 ? (
                <div className="my-1 ml-5 space-y-0.5 border-l pl-3">
                  {s.tabs.map((t) => (
                    <Link
                      key={t.to}
                      to={t.to}
                      onClick={close}
                      aria-current={pathname === t.to ? "page" : undefined}
                      className={cn(
                        "block rounded-md px-3 py-2 text-sm",
                        pathname === t.to ? "font-medium text-primary" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {t.title}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </nav>
        <div className="space-y-2 border-t p-3">
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => {
              close();
              onOpenStatus();
            }}
          >
            <span className="size-2 rounded-full bg-success" />
            Human Gate: Active
          </Button>
          <Button
            variant="ghost"
            className="w-full justify-start"
            onClick={() => {
              close();
              signOut();
            }}
          >
            <LogOut className="size-4" />
            Sign Out
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function StatusRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-sm">
      <span className="min-w-0 text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

function SystemStatus({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [apiState, setApiState] = useState<"checking" | "ok" | "error">("checking");
  const [syncData, setSyncData] = useState<SyncStatusResponse | null>(null);
  const [syncError, setSyncError] = useState<string>("");
  const [syncLoading, setSyncLoading] = useState(false);
  const hasToken = Boolean(getToken());

  const refreshStatus = () => {
    setApiState("checking");
    setSyncLoading(true);
    setSyncError("");
    api.health()
      .then((h) => setApiState(h?.status === "ok" || h?.postgres === "ok" ? "ok" : "error"))
      .catch(() => setApiState("error"));
    if (getToken()) {
      api.syncStatus()
        .then((d) => setSyncData(d))
        .catch((err) => setSyncError(err instanceof Error ? err.message : "Sync unavailable"))
        .finally(() => setSyncLoading(false));
    } else {
      setSyncData(null);
      setSyncLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    refreshStatus();
  }, [open]);
  const applications = useCareer((s) => s.applications);
  const inReview = applications.filter((a) => a.stage === "Human Review");
  const ready = inReview.filter((a) => gateComplete(a.gate)).length;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[90%] overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>System Status</SheetTitle>
          <SheetDescription>What is guarding your submissions and what this workspace is connected to.</SheetDescription>
        </SheetHeader>

        <section className="mt-6 rounded-lg border border-success/30 bg-success/10 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-success">
            <ShieldCheck className="size-4" />
            Human Gate: Active
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Nothing is submitted on its own. A job can only move to Submitted after you tick all three checks:
          </p>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {GATE_KEYS.map((k) => (
              <li key={k}>
                <Pill tone="success">{GATE_LABELS[k]}</Pill>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-4">
          <p className="telemetry-label mb-2">Review queue</p>
          <div className="divide-y rounded-lg border bg-card">
            <StatusRow label="Jobs in Human Review">
              <span className="font-mono font-semibold">{inReview.length}</span>
            </StatusRow>
            <StatusRow label="Ready for your final submit decision">
              <span className="font-mono font-semibold">{ready}</span>
            </StatusRow>
          </div>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link to="/applications" search={{ status: "Human Review" }} onClick={() => onOpenChange(false)}>
              Open review queue
            </Link>
          </Button>
        </section>

                <section className="mt-6">
          <p className="telemetry-label mb-2">Connections</p>
          <div className="divide-y rounded-lg border bg-card">
            <StatusRow label="Workspace data">
              {(() => {
                const pgLive = hasToken && syncData?.postgres?.status === "ok";
                const p = typeof window !== "undefined" ? window.location.pathname : "";
                const onCoreLiveRoute = ["/ingest", "/applications", "/resumes", "/linkedin"].includes(p);
                if (pgLive && onCoreLiveRoute) {
                  return <Pill tone="success">LIVE</Pill>;
                }
                if (pgLive) {
                  return <Pill tone="warning">PARTIAL LIVE</Pill>;
                }
                return <Pill tone="warning">SAMPLE DATA</Pill>;
              })()}
            </StatusRow>
            <StatusRow label="Career API">
              {apiState === "ok" ? (
                <Pill tone="success">Connected</Pill>
              ) : apiState === "error" ? (
                <Pill tone="danger">Offline</Pill>
              ) : (
                <Pill tone="muted">Checking...</Pill>
              )}
            </StatusRow>
            <StatusRow label="Accounts and sign-in">
              {hasToken ? <Pill tone="success">Bearer active</Pill> : <Pill tone="muted">Not connected</Pill>}
            </StatusRow>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Live API health and Docker/AI sync telemetry checked on open.</p>
        </section>

        <section className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <p className="telemetry-label">AI &amp; Docker Sync Status</p>
            <Button variant="ghost" size="sm" onClick={refreshStatus} disabled={syncLoading} className="h-7 px-2 text-xs">
              {syncLoading ? "Refreshing..." : "Refresh"}
            </Button>
          </div>
          {syncError ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">{syncError}</p>
          ) : null}
          <div className="divide-y rounded-lg border bg-card">
            <StatusRow label="career-postgres">
              <Pill tone={syncData?.postgres?.status === "ok" ? "success" : "muted"}>
                {syncData?.postgres?.status === "ok" ? `pgvector ${syncData.postgres.pgvector?.version ?? "ok"}` : "Pending"}
              </Pill>
            </StatusRow>
            <StatusRow label="Migration level">
              <span className="font-mono text-xs">{syncData?.postgres?.migration_level ?? "—"}</span>
            </StatusRow>
            <StatusRow label="Queue / Apps / Artifacts">
              <span className="flex flex-wrap items-center justify-end gap-1.5 font-mono text-xs">
                {syncData?.postgres?.counts ? (
                  <>
                    <span>
                      {syncData.postgres.counts.opportunity_queue}
                      {syncData.postgres.counts.legacy_queue
                        ? ` (+${syncData.postgres.counts.legacy_queue} legacy)`
                        : ""}
                      {" / "}
                      {syncData.postgres.counts.applications}
                      {" / "}
                      {syncData.postgres.counts.career_artifact}
                    </span>
                    {syncData.postgres.counts.synthetic_artifacts ? (
                      <Pill tone="warning">{syncData.postgres.counts.synthetic_artifacts} synthetic</Pill>
                    ) : null}
                  </>
                ) : (
                  "—"
                )}
              </span>
            </StatusRow>
            <StatusRow label="Search Profile / Watchlist">
              <span className="font-mono text-xs">
                {syncData?.postgres?.counts
                  ? `${syncData.postgres.counts.search_profile} / ${syncData.postgres.counts.search_watchlist}`
                  : "—"}
              </span>
            </StatusRow>
            <StatusRow label="career-redis locks">
              <span className="font-mono text-xs">
                {syncData?.redis ? `${syncData.redis.status ?? "ok"} (${syncData.redis.active_intake_locks ?? 0})` : "—"}
              </span>
            </StatusRow>
            <StatusRow label="LiteLLM (ct-private / ct-embed)">
              <Pill tone={syncData?.litellm?.status === "ok" ? "success" : "muted"}>
                {syncData?.litellm?.status ?? "unconfigured"}
              </Pill>
            </StatusRow>
            <StatusRow label="Node-RED (queue / prepare)">
              <Pill tone={syncData?.nodered?.status === "ok" ? "success" : "muted"}>
                {syncData?.nodered?.status ?? "unconfigured"}
              </Pill>
            </StatusRow>
            <StatusRow label="Hermes 8 AM / 2 AM">
              <span className="font-mono text-[11px] text-muted-foreground">
                {syncData?.hermes?.last_search_runner_at
                  ? String(syncData.hermes.last_search_runner_at).slice(0, 16)
                  : "none"}
                {" / "}
                {syncData?.hermes?.last_apply_runner_at
                  ? String(syncData.hermes.last_apply_runner_at).slice(0, 16)
                  : "none"}
              </span>
            </StatusRow>
          </div>
        </section>

        <section className="mt-6">
          <p className="telemetry-label mb-2">Appearance</p>
          <ThemeToggle />
        </section>

        <section className="mt-6">
          <p className="telemetry-label mb-2">Beta Feedback</p>
          <div className="rounded-lg border bg-card p-3 space-y-2">
            <p className="text-xs text-muted-foreground">
              Share bugs, UI polish ideas, or anonymized reviewer notes. Keep employer names and personal details out of public posts.
            </p>
            <Button asChild variant="outline" size="sm" className="w-full">
              <a href="https://github.com/careertally-hq/Career-Tally/discussions/19" target="_blank" rel="noreferrer">
                Open Discussion #19
              </a>
            </Button>
          </div>
        </section>
      </SheetContent>
    </Sheet>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const section = sectionFor(pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-sm">
        <div className={cn(FRAME, "flex h-14 items-center gap-2 sm:gap-3")}>
          <Button variant="ghost" size="icon" className="-ml-2 shrink-0 lg:hidden" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <Menu className="size-5" />
          </Button>
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <BrandMark className="size-7" />
            <span className="font-heading text-[15px] font-semibold tracking-tight [word-spacing:0.08em]">Career Tally</span>
          </Link>

          <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 lg:flex">
            {NAV.map((s) => {
              const active = section?.key === s.key;
              return (
                <Link
                  key={s.key}
                  to={s.to}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors",
                    active ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                  )}
                >
                  <s.icon className={cn("size-4", active && "text-primary")} />
                  {s.title}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
            <GlobalSearch />
            <button
              type="button"
              onClick={() => setStatusOpen(true)}
              aria-label="Human Gate active. Open system status"
              className="hidden h-9 shrink-0 items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 text-xs font-medium text-success transition-colors hover:bg-success/20 sm:inline-flex"
            >
              <span className="size-2 rounded-full bg-success" />
              <span className="hidden xl:inline">Human Gate</span>
            </button>
            <Button asChild size="sm" className="shrink-0">
              <Link to="/ingest" aria-label="Add Job">
                <Plus className="size-4" />
                <span className="hidden sm:inline">Add Job</span>
              </Link>
            </Button>
            <Button variant="outline" size="sm" className="hidden shrink-0 lg:inline-flex" onClick={signOut} aria-label="Sign Out">
              <LogOut className="size-4" />
              <span className="hidden xl:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      {section && section.tabs.length > 0 ? <SubTabs section={section} pathname={pathname} /> : null}

      <main className={cn(FRAME, "flex-1 py-6 lg:py-8")}>{children}</main>

      <MobileMenu open={menuOpen} onOpenChange={setMenuOpen} pathname={pathname} onOpenStatus={() => setStatusOpen(true)} />
      <SystemStatus open={statusOpen} onOpenChange={setStatusOpen} />
      <Toaster position="bottom-right" />
    </div>
  );
}



