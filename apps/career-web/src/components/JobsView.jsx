import React, { useMemo, useState } from 'react';
import { api } from '../api.js';
import { PIPELINE_STAGES, stageForQueueState } from '../stages.js';
import { Badge, EmptyState, StatusBanner } from './ui.jsx';

function stageTone(stageKey) {
  switch (stageKey) {
    case 'applied':
    case 'interview':
      return 'ok';
    case 'ready':
    case 'preparing':
      return 'info';
    case 'skipped':
      return 'neutral';
    default:
      return 'warn';
  }
}

export function JobsView({
  token,
  queueData,
  searchQuery,
  initialStageFilter = 'all',
  onRefresh,
  onOpenIngest,
  loading,
  error
}) {
  const [viewMode, setViewMode] = useState('board');
  const [stageFilter, setStageFilter] = useState(initialStageFilter);
  const [workModeFilter, setWorkModeFilter] = useState('all');

  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [targetStageKey, setTargetStageKey] = useState('saved');
  const [actor, setActor] = useState('me');
  const [note, setNote] = useState('');
  const [humanConfirmed, setHumanConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [transitionMsg, setTransitionMsg] = useState('');

  const items = queueData?.items ?? [];

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const stageKey = stageForQueueState(item.queue_state).key;
      if (stageFilter !== 'all' && stageKey !== stageFilter) return false;
      if (workModeFilter !== 'all' && (item.work_mode || 'unknown') !== workModeFilter) return false;
      if (q) {
        const hay = `${item.company_name ?? ''} ${item.role_title ?? ''} ${item.posting_url ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, stageFilter, workModeFilter, searchQuery]);

  async function inspectItem(queueId) {
    setDetailLoading(true);
    setDetailError('');
    setTransitionMsg('');
    try {
      const detail = await api.getQueueDetail(token, queueId);
      setSelectedDetail(detail);
      setTargetStageKey(stageForQueueState(detail?.item?.queue_state).key);
      setHumanConfirmed(false);
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleTransition(e) {
    e.preventDefault();
    if (!selectedDetail?.item?.queue_id) return;
    const stageObj = PIPELINE_STAGES.find((s) => s.key === targetStageKey) ?? PIPELINE_STAGES[0];
    setSubmitting(true);
    setDetailError('');
    setTransitionMsg('');
    try {
      await api.transitionQueue(token, selectedDetail.item.queue_id, {
        to_state: stageObj.defaultTarget,
        actor: actor.trim() || 'me',
        note: note.trim() ? note.trim() : null,
        human_confirmed: humanConfirmed
      });
      setTransitionMsg(`Moved to ${stageObj.label}.`);
      setNote('');
      setHumanConfirmed(false);
      await inspectItem(selectedDetail.item.queue_id);
      await onRefresh();
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const targetStage = PIPELINE_STAGES.find((s) => s.key === targetStageKey) ?? PIPELINE_STAGES[0];
  const requiresConfirm = Boolean(targetStage.requiresHumanConfirm);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Pipeline</p>
          <h1 className="text-xl font-semibold text-slate-100">Jobs</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-800 bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`rounded px-3 py-1 text-xs font-medium ${
                viewMode === 'board' ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`rounded px-3 py-1 text-xs font-medium ${
                viewMode === 'table' ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Table
            </button>
          </div>
          <select
            aria-label="Filter by work mode"
            value={workModeFilter}
            onChange={(e) => setWorkModeFilter(e.target.value)}
            className="rounded-md border border-slate-700 bg-surface px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            <option value="all">All work modes</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">On-site</option>
            <option value="unknown">Unspecified</option>
          </select>
          <select
            aria-label="Filter by stage"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="rounded-md border border-slate-700 bg-surface px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            <option value="all">All stages</option>
            {PIPELINE_STAGES.map((s) => (
              <option key={s.key} value={s.key}>{s.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="rounded-md border border-slate-700 bg-surface px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500 disabled:opacity-50"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      <StatusBanner tone="danger">{error}</StatusBanner>

      {filteredItems.length === 0 ? (
        <EmptyState
          title="No matching jobs"
          description="Try clearing filters or click + Add Job to import your first posting."
        />
      ) : viewMode === 'board' ? (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {PIPELINE_STAGES.map((stage) => {
            const colItems = filteredItems.filter((i) => stageForQueueState(i.queue_state).key === stage.key);
            return (
              <div key={stage.key} className="w-72 shrink-0 rounded-xl border border-slate-800 bg-surface p-3">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">{stage.label}</span>
                  <span className="rounded bg-obsidian px-2 py-0.5 font-mono text-[11px] text-slate-400">
                    {colItems.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colItems.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-800 px-3 py-5 text-center text-[11px] text-slate-500">
                      Empty
                    </div>
                  ) : (
                    colItems.map((item) => (
                      <button
                        key={item.queue_id}
                        type="button"
                        onClick={() => inspectItem(item.queue_id)}
                        className={`w-full rounded-lg border p-3 text-left transition-colors ${
                          selectedDetail?.item?.queue_id === item.queue_id
                            ? 'border-cyan-500/60 bg-slate-800/50'
                            : 'border-slate-800 bg-obsidian hover:border-slate-600'
                        }`}
                      >
                        <div className="truncate text-xs font-semibold text-slate-100">{item.company_name}</div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-400">{item.role_title}</div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                          <Badge tone={stageTone(stage.key)}>{item.work_mode !== 'unknown' ? item.work_mode : stage.label}</Badge>
                          <span>{item.fit_score != null ? `Fit ${item.fit_score}` : item.source_channel}</span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-surface">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-surface-sub text-[11px] font-medium uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Company / Role</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Added</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredItems.map((item) => {
                const st = stageForQueueState(item.queue_state);
                return (
                  <tr key={item.queue_id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-100">{item.company_name}</div>
                      <div className="text-slate-400">{item.role_title}</div>
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-300">{item.work_mode}</td>
                    <td className="px-4 py-3"><Badge tone={stageTone(st.key)}>{st.label}</Badge></td>
                    <td className="px-4 py-3 text-slate-400">{new Date(item.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => inspectItem(item.queue_id)}
                        className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedDetail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-obsidian shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-100">Job Details & Stage</h2>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500"
              >
                Close
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {detailLoading && <p className="text-xs text-cyan-400">Loading...</p>}
              <StatusBanner tone="danger">{detailError}</StatusBanner>
              <StatusBanner tone="ok">{transitionMsg}</StatusBanner>

              <div className="rounded-lg border border-slate-800 bg-surface p-4 text-xs">
                <div className="text-sm font-semibold text-slate-100">{selectedDetail.item.role_title}</div>
                <div className="mt-0.5 text-slate-400">{selectedDetail.item.company_name}</div>
                <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-400">
                  <span>Artifacts: {selectedDetail.artifacts?.length ?? 0}</span>
                  <span>Packets: {selectedDetail.dispatches?.length ?? 0}</span>
                </div>
                {selectedDetail.item.posting_url && (
                  <a
                    href={selectedDetail.item.posting_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-block rounded border border-slate-700 bg-obsidian px-2.5 py-1 text-[11px] text-cyan-300 hover:border-cyan-500"
                  >
                    Open Posting
                  </a>
                )}
              </div>

              {selectedDetail.source === 'opportunity_queue' ? (
                <form onSubmit={handleTransition} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300">Move to Stage</label>
                    <select
                      value={targetStageKey}
                      onChange={(e) => setTargetStageKey(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-700 bg-surface px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      {PIPELINE_STAGES.map((stage) => (
                        <option key={stage.key} value={stage.key}>{stage.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300">Your Name / Handle</label>
                    <input
                      type="text"
                      required
                      value={actor}
                      onChange={(e) => setActor(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-700 bg-surface px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300">Note (optional)</label>
                    <textarea
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-700 bg-surface px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  {requiresConfirm && (
                    <label className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                      <input
                        type="checkbox"
                        checked={humanConfirmed}
                        onChange={(e) => setHumanConfirmed(e.target.checked)}
                        className="mt-0.5 accent-emerald-500"
                      />
                      <span>
                        <strong>Confirm manual submission:</strong> I reviewed and submitted this application myself.
                      </span>
                    </label>
                  )}
                  <button
                    type="submit"
                    disabled={submitting || !actor.trim() || (requiresConfirm && !humanConfirmed)}
                    className="w-full rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
                  >
                    {submitting ? 'Saving...' : `Move to ${targetStage.label}`}
                  </button>
                </form>
              ) : (
                <StatusBanner tone="warn">This is a read-only legacy queue item.</StatusBanner>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}