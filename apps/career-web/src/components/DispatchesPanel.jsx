import React from 'react';
import { DISPATCH_STATUSES } from '../api.js';
import { Badge, EmptyState, PanelHeader, StatusBanner } from './ui.jsx';

function statusTone(status) {
  switch (status) {
    case 'DISPATCHED':
      return 'ok';
    case 'VALIDATED':
      return 'info';
    case 'COMPILING':
    case 'QUEUED':
      return 'warn';
    default:
      return 'danger';
  }
}

function statusLabel(status) {
  switch (status) {
    case 'DISPATCHED':
      return 'Sent';
    case 'VALIDATED':
      return 'Verified';
    case 'COMPILING':
      return 'Building';
    case 'QUEUED':
      return 'Queued';
    case 'FAILED':
      return 'Failed';
    default:
      return status;
  }
}

function shortHash(hash) {
  if (!hash) return '—';
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

export function DispatchesPanel({
  token,
  dispatches,
  statusFilter,
  onStatusFilterChange,
  onRefresh,
  loading,
  error
}) {
  return (
    <div className="space-y-4">
      <PanelHeader
        title="Application Packets"
        subtitle="Track generated resumes, PDF text checks, and delivery status for each job."
      >
        <select
          aria-label="Filter packets by status"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="rounded-md border border-slate-700 bg-obsidian px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
        >
          <option value="">All statuses</option>
          {DISPATCH_STATUSES.map((s) => (
            <option key={s} value={s}>{statusLabel(s)}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading || !token}
          className="rounded-md border border-slate-700 bg-surface px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500 disabled:opacity-50"
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </PanelHeader>

      <StatusBanner tone="danger">{error}</StatusBanner>

      {loading && dispatches.length === 0 ? (
        <EmptyState title="Loading packets..." />
      ) : dispatches.length === 0 ? (
        <EmptyState
          title="No packets yet"
          description="Packets appear here once resumes or cover letters are prepared for your saved jobs."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-800 bg-surface">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-surface-sub text-[11px] font-medium uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Job</th>
                <th className="px-4 py-3">Format / Channel</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Checks</th>
                <th className="px-4 py-3">Receipt</th>
                <th className="px-4 py-3">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {dispatches.map((d) => (
                <tr key={d.dispatch_id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-100">{d.company_name ?? 'Unlinked job'}</div>
                    <div className="text-slate-400">{d.role_title ?? d.queue_id}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-300">
                    <div>{d.template_id}</div>
                    <div className="text-[11px] text-slate-500">{d.delivery_channel}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={statusTone(d.dispatch_status)}>{statusLabel(d.dispatch_status)}</Badge>
                    {d.error_message && (
                      <div className="mt-1 max-w-xs truncate text-[11px] text-rose-300">
                        {d.error_message}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[11px]">
                    <div className={d.pdftotext_verified ? 'text-emerald-300' : 'text-slate-500'}>
                      PDF text: {d.pdftotext_verified ? 'Verified' : 'Pending'}
                    </div>
                    <div className={d.ntfy_notified ? 'text-cyan-300' : 'text-slate-500'}>
                      Alert: {d.ntfy_notified ? 'Sent' : 'None'}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-400">
                    <div>PDF: {shortHash(d.pdf_sha256)}</div>
                    <div>Receipt: {shortHash(d.receipt_sha256)}</div>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-slate-400">
                    {new Date(d.dispatched_at ?? d.updated_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}