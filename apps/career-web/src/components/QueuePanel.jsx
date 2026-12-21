import React, { useMemo, useState } from 'react';
import { api } from '../api.js';
import { PIPELINE_STAGES, stageForQueueState } from '../stages.js';
import { Badge, EmptyState, PanelHeader, StatusBanner } from './ui.jsx';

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

export function QueuePanel({
  token,
  queueData,
  onRefresh,
  onOpenImport,
  loading,
  error
}) {
  const [stageFilter, setStageFilter] = useState('all');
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

  const countsByStage = useMemo(() => {
    const counts = { all: items.length };
    for (const s of PIPELINE_STAGES) counts[s.key] = 0;
    for (const item of items) {
      const st = stageForQueueState(item.queue_state);
      counts[st.key] = (counts[st.key] ?? 0) + 1;
    }
    return counts;
  }, [items]);

  const visibleItems = useMemo(() => {
    if (stageFilter === 'all') return items;
    return items.filter((item) => stageForQueueState(item.queue_state).key === stageFilter);
  }, [items, stageFilter]);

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
      <PanelHeader
        title="Your Jobs"
        subtitle="Track postings from Saved through Interview. Moving to Applied always requires your confirmation."
      >
        <button
          type="button"
          onClick={onOpenImport}
          className="rounded-md border border-cyan-500/50 bg-cyan-500/20 px-3 py-1.5 text-xs font-medium text-cyan-100 hover:bg-cyan-500/30"
        >
          + Add Job / Import Links
        </button>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="rounded-md border border-slate-700 bg-surface px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500 disabled:opacity-50"
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </PanelHeader>

      <StatusBanner tone="danger">{error}</StatusBanner>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStageFilter('all')}
          className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            stageFilter === 'all'
              ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
              : 'border-slate-800 bg-surface text-slate-400 hover:border-slate-700 hover:text-slate-200'
          }`}
        >
          All ({countsByStage.all ?? 0})
        </button>
        {PIPELINE_STAGES.map((stage) => (
          <button
            key={stage.key}
            type="button"
            onClick={() => setStageFilter(stage.key)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              stageFilter === stage.key
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-800 bg-surface text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            {stage.label} ({countsByStage[stage.key] ?? 0})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-3 xl:col-span-2">
          {loading && items.length === 0 ? (
            <EmptyState title="Loading your jobs..." />
          ) : visibleItems.length === 0 ? (
            <EmptyState
              title="No jobs here yet"
              description="Add a single posting URL or paste a list of links to start tracking."
            />
          ) : (
            visibleItems.map((item) => {
              const stage = stageForQueueState(item.queue_state);
              const isSelected = selectedDetail?.item?.queue_id === item.queue_id;
              return (
                <div
                  key={item.queue_id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 transition-colors ${
                    isSelected
                      ? 'border-cyan-500/50 bg-slate-800/40'
                      : 'border-slate-800 bg-surface hover:border-slate-700'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-slate-100">
                        {item.role_title}
                      </h3>
                      <Badge tone={stageTone(stage.key)}>{stage.label}</Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                      <span className="text-slate-300">{item.company_name}</span>
                      {item.work_mode && item.work_mode !== 'unknown' && (
                        <span className="capitalize">{item.work_mode}</span>
                      )}
                      {item.source_channel && <span>via {item.source_channel}</span>}
                      {item.created_at && (
                        <span>{new Date(item.created_at).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.posting_url && (
                      <a
                        href={item.posting_url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-md border border-slate-700 bg-obsidian px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-slate-100"
                      >
                        Open Posting
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => inspectItem(item.queue_id)}
                      className="rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20"
                    >
                      Move Stage
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="rounded-lg border border-slate-800 bg-surface p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Job Details & Stage
            </h3>
            {detailLoading && <span className="text-[11px] text-cyan-400">Loading...</span>}
          </div>

          <StatusBanner tone="danger" className="mt-3">{detailError}</StatusBanner>
          <StatusBanner tone="ok" className="mt-3">{transitionMsg}</StatusBanner>

          {!selectedDetail ? (
            <div className="mt-3">
              <EmptyState
                title="Select a job"
                description="Choose any job card to view details or move it to the next stage."
              />
            </div>
          ) : (
            <div className="mt-3 space-y-4">
              <div className="rounded-md border border-slate-800 bg-obsidian p-3 text-xs">
                <div className="font-semibold text-slate-100">{selectedDetail.item.role_title}</div>
                <div className="text-slate-400">{selectedDetail.item.company_name}</div>
                <div className="mt-2 text-[11px] text-slate-400">
                  Artifacts: {selectedDetail.artifacts?.length ?? 0} • Packets: {selectedDetail.dispatches?.length ?? 0}
                </div>
              </div>

              {selectedDetail.source === 'opportunity_queue' ? (
                <form onSubmit={handleTransition} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300">Move to Stage</label>
                    <select
                      value={targetStageKey}
                      onChange={(e) => setTargetStageKey(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-700 bg-obsidian px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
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
                      placeholder="me"
                      className="mt-1 w-full rounded-md border border-slate-700 bg-obsidian px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300">Note (optional)</label>
                    <textarea
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Optional context or confirmation note..."
                      className="mt-1 w-full rounded-md border border-slate-700 bg-obsidian px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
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
                        <strong>Confirm manual submission:</strong> I reviewed and submitted this application myself (no auto-apply).
                      </span>
                    </label>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || !actor.trim() || (requiresConfirm && !humanConfirmed)}
                    className="w-full rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {submitting ? 'Saving...' : `Move to ${targetStage.label}`}
                  </button>
                </form>
              ) : (
                <StatusBanner tone="warn">
                  This is a read-only legacy queue item.
                </StatusBanner>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}