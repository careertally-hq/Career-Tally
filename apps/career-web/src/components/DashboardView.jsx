import React, { useMemo } from 'react';
import { PIPELINE_STAGES, stageForQueueState } from '../stages.js';
import { Badge, EmptyState } from './ui.jsx';

function barTone(key) {
  switch (key) {
    case 'ready':
    case 'applied':
      return 'bg-emerald-400';
    case 'preparing':
      return 'bg-amber-400';
    case 'interview':
      return 'bg-cyan-400';
    case 'skipped':
      return 'bg-slate-600';
    default:
      return 'bg-cyan-500';
  }
}

export function DashboardView({ queueData, dispatches, onOpenJobs, onOpenIngest }) {
  const items = queueData?.items ?? [];

  const stats = useMemo(() => {
    const byStage = {};
    for (const s of PIPELINE_STAGES) byStage[s.key] = 0;
    for (const item of items) {
      const st = stageForQueueState(item.queue_state);
      byStage[st.key] = (byStage[st.key] ?? 0) + 1;
    }
    const active = items.length - (byStage.skipped ?? 0);
    const appliedOrMore = (byStage.applied ?? 0) + (byStage.interview ?? 0);
    const interviewRate = appliedOrMore > 0 ? Math.round(((byStage.interview ?? 0) / appliedOrMore) * 100) : 0;
    const readyCount = byStage.ready ?? 0;
    const maxCount = Math.max(1, ...Object.values(byStage));
    return { byStage, active, appliedOrMore, interviewRate, readyCount, maxCount };
  }, [items]);

  const actionQueue = useMemo(
    () =>
      items
        .filter((item) => {
          const k = stageForQueueState(item.queue_state).key;
          return k === 'ready' || k === 'preparing';
        })
        .slice(0, 5),
    [items]
  );

  const recentFeed = useMemo(() => {
    const rows = [
      ...items.slice(0, 5).map((item) => ({
        id: `job-${item.queue_id}`,
        title: `${item.company_name} — ${item.role_title}`,
        meta: `Stage: ${stageForQueueState(item.queue_state).label}`,
        at: item.updated_at ?? item.created_at
      })),
      ...dispatches.slice(0, 3).map((d) => ({
        id: `pkt-${d.dispatch_id}`,
        title: `Packet ${d.dispatch_status}: ${d.company_name ?? 'Job'}`,
        meta: d.pdftotext_verified ? 'PDF text verified' : 'Pending verification',
        at: d.dispatched_at ?? d.updated_at
      }))
    ];
    return rows.sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0)).slice(0, 6);
  }, [items, dispatches]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Pipeline</p>
          <h1 className="text-xl font-semibold text-slate-100">Home</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Live overview of your job search. Nothing is submitted until you approve it.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenIngest}
          className="rounded-md border border-cyan-500/50 bg-cyan-500/20 px-3.5 py-2 text-xs font-medium text-cyan-100 hover:bg-cyan-500/30"
        >
          + Add Job
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-surface p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Active Jobs</div>
          <div className="mt-2 text-2xl font-semibold text-slate-100">{stats.active}</div>
          <div className="mt-1 text-xs text-slate-500">{items.length} total tracked</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-surface p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Ready to Apply</div>
          <div className="mt-2 text-2xl font-semibold text-emerald-300">{stats.readyCount}</div>
          <div className="mt-1 text-xs text-slate-500">Awaiting your review</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-surface p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Interview Rate</div>
          <div className="mt-2 text-2xl font-semibold text-cyan-300">{stats.interviewRate}%</div>
          <div className="mt-1 text-xs text-slate-500">
            {stats.byStage.interview ?? 0} of {stats.appliedOrMore} applied reached interview
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-surface p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Packets Ready</div>
          <div className="mt-2 text-2xl font-semibold text-slate-100">{dispatches.length}</div>
          <div className="mt-1 text-xs text-slate-500">
            {dispatches.filter((d) => d.pdftotext_verified).length} PDF-verified
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-surface p-5 xl:col-span-2">
          <h2 className="text-sm font-semibold text-slate-100">Application Pipeline Funnel</h2>
          <p className="mt-0.5 text-xs text-slate-400">Jobs currently in each stage</p>
          <div className="mt-4 space-y-3">
            {PIPELINE_STAGES.map((stage) => {
              const count = stats.byStage[stage.key] ?? 0;
              const pct = Math.max(count > 0 ? 6 : 0, Math.round((count / stats.maxCount) * 100));
              return (
                <div key={stage.key} className="grid grid-cols-[120px_1fr_36px] items-center gap-3 text-xs">
                  <span className="text-slate-300">{stage.label}</span>
                  <div className="h-3 overflow-hidden rounded-full bg-obsidian">
                    <div className={`h-full rounded-full ${barTone(stage.key)} transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-right font-mono text-slate-400">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">Action Queue</h2>
            <Badge tone={actionQueue.length > 0 ? 'warn' : 'ok'}>{actionQueue.length} open</Badge>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">Items waiting on your decision</p>
          <div className="mt-4 space-y-2.5">
            {actionQueue.length === 0 ? (
              <EmptyState title="All caught up" description="No jobs are waiting on manual review." />
            ) : (
              actionQueue.map((item) => (
                <div key={item.queue_id} className="rounded-lg border border-slate-800 bg-obsidian p-3">
                  <div className="truncate text-xs font-medium text-slate-100">{item.company_name}</div>
                  <div className="truncate text-[11px] text-slate-400">{item.role_title}</div>
                  <div className="mt-2 flex items-center justify-between">
                    <Badge tone={stageForQueueState(item.queue_state).key === 'ready' ? 'ok' : 'warn'}>
                      {stageForQueueState(item.queue_state).label}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => onOpenJobs(stageForQueueState(item.queue_state).key)}
                      className="text-[11px] font-medium text-cyan-300 hover:text-cyan-200"
                    >
                      Review
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-surface p-5">
        <h2 className="text-sm font-semibold text-slate-100">Recent Activity</h2>
        <div className="mt-3 divide-y divide-slate-800/70">
          {recentFeed.length === 0 ? (
            <EmptyState title="No activity yet" description="Add your first job posting to start tracking." />
          ) : (
            recentFeed.map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <div>
                  <div className="text-slate-200">{row.title}</div>
                  <div className="text-[11px] text-slate-500">{row.meta}</div>
                </div>
                <span className="font-mono text-[11px] text-slate-500">
                  {row.at ? new Date(row.at).toLocaleDateString() : ''}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}