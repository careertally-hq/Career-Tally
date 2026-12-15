import React, { useState } from 'react';
import { QUEUE_STATES, api } from '../api.js';

function stateBadge(state) {
  switch (state) {
    case 'submitted':
    case 'interview':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
    case 'apply_prepped':
    case 'queued_for_apply':
      return 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300';
    case 'audited':
    case 'target_company_learning':
      return 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300';
    case 'skipped':
      return 'border-slate-700 bg-slate-800/70 text-slate-400';
    default:
      return 'border-amber-500/30 bg-amber-500/10 text-amber-300';
  }
}

export function QueuePanel({
  token,
  queueData,
  stateFilter,
  onStateFilterChange,
  onRefresh,
  loading,
  error
}) {
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const [toState, setToState] = useState('audited');
  const [actor, setActor] = useState('');
  const [note, setNote] = useState('');
  const [humanConfirmed, setHumanConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [transitionMsg, setTransitionMsg] = useState('');

  const items = queueData?.items ?? [];
  const stateCounts = queueData?.state_counts ?? [];
  const legacySummary = queueData?.legacy_queue?.summary ?? [];
  const legacyItems = queueData?.legacy_queue?.items ?? [];
  const watchlist = queueData?.watchlist ?? [];

  async function inspectItem(queueId) {
    setDetailLoading(true);
    setDetailError('');
    setTransitionMsg('');
    try {
      const detail = await api.getQueueDetail(token, queueId);
      setSelectedDetail(detail);
      setToState(detail?.item?.queue_state ?? 'audited');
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
    setSubmitting(true);
    setDetailError('');
    setTransitionMsg('');
    try {
      const res = await api.transitionQueue(token, selectedDetail.item.queue_id, {
        to_state: toState,
        actor,
        note: note.trim() ? note.trim() : null,
        human_confirmed: humanConfirmed
      });
      setTransitionMsg(`Stage updated -> ${res.item.queue_state} (GR-04 audited)`);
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

  const requiresConfirm = toState === 'submitted';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0f131c] p-4">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-slate-100">
            Opportunity Queue (<code className="text-cyan-300">ops.opportunity_queue</code>)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Tenant-scoped pipeline stages. Transitions to <code className="text-emerald-300">submitted</code> require explicit human confirmation (GR-04).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter queue by stage"
            value={stateFilter}
            onChange={(e) => onStateFilterChange(e.target.value)}
            className="rounded-md border border-slate-700 bg-[#090b10] px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            <option value="">all stages</option>
            {QUEUE_STATES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="rounded-md border border-slate-700 bg-slate-800/80 px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-slate-500 disabled:opacity-50"
          >
            {loading ? 'syncing...' : 'reload'}
          </button>
        </div>
      </div>

      {/* Stage counts + Legacy & Watchlist telemetry */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-800 bg-[#0f131c] p-3.5 lg:col-span-2">
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Stage Distribution
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {stateCounts.length === 0 ? (
              <span className="font-mono text-xs text-slate-500">No queue rows for active tenant.</span>
            ) : (
              stateCounts.map((entry) => (
                <span
                  key={entry.queue_state}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-xs ${stateBadge(entry.queue_state)}`}
                >
                  <span>{entry.queue_state}</span>
                  <span className="font-bold">{entry.count}</span>
                </span>
              ))
            )}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0f131c] p-3.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Legacy Queue & Watchlist
          </div>
          <div className="mt-2 space-y-1 font-mono text-xs text-slate-300">
            <div>
              Watchlist targets:{' '}
              <span className="text-cyan-300">{watchlist.length}</span>{' '}
              ({watchlist.filter((w) => w.enabled).length} enabled)
            </div>
            <div>
              Legacy queue rows:{' '}
              <span className="text-amber-300">
                {legacySummary.reduce((acc, row) => acc + Number(row.count || 0), 0)}
              </span>
              {legacyItems.length > 0 && ` (latest: ${legacyItems[0].queue_state})`}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 font-mono text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0f131c] xl:col-span-2">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0b0e16] font-mono text-[11px] uppercase tracking-wider text-slate-400">
                <th className="px-3 py-2.5">Company / Role</th>
                <th className="px-3 py-2.5">Mode</th>
                <th className="px-3 py-2.5">Scores</th>
                <th className="px-3 py-2.5">Stage</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center font-mono text-xs text-slate-500">
                    {token ? 'No opportunity queue items found.' : 'Provide a Bearer token above to query tenant queue.'}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.queue_id}
                    className={`hover:bg-slate-800/30 ${
                      selectedDetail?.item?.queue_id === item.queue_id ? 'bg-slate-800/40' : ''
                    }`}
                  >
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-100">{item.company_name}</div>
                      <div className="text-slate-400">{item.role_title}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-300">
                      <div>{item.work_mode}</div>
                      <div className="text-[11px] text-slate-500">{item.portal_type}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-300">
                      <div>fit: {item.fit_score ?? '—'}</div>
                      <div className="text-[11px] text-slate-400">ready: {item.readiness_score ?? '—'}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-block rounded border px-2 py-0.5 font-mono text-[11px] ${stateBadge(item.queue_state)}`}>
                        {item.queue_state}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => inspectItem(item.queue_id)}
                        className="rounded border border-slate-700 bg-[#090b10] px-2.5 py-1 font-mono text-[11px] text-cyan-300 hover:border-cyan-500/60"
                      >
                        inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Detail & Human-Gated Transition Panel */}
        <div className="rounded-lg border border-slate-800 bg-[#0f131c] p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs uppercase tracking-wider text-slate-300">
              Queue Inspection & Stage Gate
            </h3>
            {detailLoading && <span className="font-mono text-[11px] text-cyan-400">loading...</span>}
          </div>

          {detailError && (
            <div className="mt-3 rounded border border-rose-500/30 bg-rose-500/10 p-2 font-mono text-xs text-rose-300">
              {detailError}
            </div>
          )}
          {transitionMsg && (
            <div className="mt-3 rounded border border-emerald-500/30 bg-emerald-500/10 p-2 font-mono text-xs text-emerald-300">
              {transitionMsg}
            </div>
          )}

          {!selectedDetail ? (
            <p className="mt-4 font-mono text-xs text-slate-500">
              Select an opportunity row to inspect evidence debt, artifacts, and execute a human-gated stage transition.
            </p>
          ) : (
            <div className="mt-3 space-y-4">
              <div className="rounded border border-slate-800 bg-[#090b10] p-3 text-xs">
                <div className="font-semibold text-slate-100">{selectedDetail.item.company_name}</div>
                <div className="text-slate-400">{selectedDetail.item.role_title}</div>
                <div className="mt-2 font-mono text-[11px] text-slate-400">
                  ID: {selectedDetail.item.queue_id}
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-400">
                  Artifacts: {selectedDetail.artifacts?.length ?? 0} • Dispatches: {selectedDetail.dispatches?.length ?? 0}
                </div>
              </div>

              {selectedDetail.source === 'opportunity_queue' ? (
                <form onSubmit={handleTransition} className="space-y-3">
                  <div>
                    <label className="block font-mono text-[11px] uppercase text-slate-400">
                      Target Stage
                    </label>
                    <select
                      value={toState}
                      onChange={(e) => setToState(e.target.value)}
                      className="mt-1 w-full rounded border border-slate-700 bg-[#090b10] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      {QUEUE_STATES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-mono text-[11px] uppercase text-slate-400">
                      Human Operator (Actor)
                    </label>
                    <input
                      type="text"
                      required
                      value={actor}
                      onChange={(e) => setActor(e.target.value)}
                      placeholder="operator-handle"
                      className="mt-1 w-full rounded border border-slate-700 bg-[#090b10] px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-[11px] uppercase text-slate-400">
                      Audit Note (optional)
                    </label>
                    <textarea
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Review rationale or manual submission locator..."
                      className="mt-1 w-full rounded border border-slate-700 bg-[#090b10] px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  {requiresConfirm && (
                    <label className="flex items-start gap-2 rounded border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                      <input
                        type="checkbox"
                        checked={humanConfirmed}
                        onChange={(e) => setHumanConfirmed(e.target.checked)}
                        className="mt-0.5 accent-emerald-500"
                      />
                      <span>
                        <strong>GR-04 Confirmation:</strong> I confirm a human reviewed and manually submitted this packet (no unattended auto-apply).
                      </span>
                    </label>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || !actor.trim() || (requiresConfirm && !humanConfirmed)}
                    className="w-full rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 font-mono text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {submitting ? 'Recording transition...' : 'Commit Governed Transition'}
                  </button>
                </form>
              ) : (
                <p className="font-mono text-xs text-amber-300">
                  Legacy queue items are read-only here; migrate active targets to ops.opportunity_queue.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
