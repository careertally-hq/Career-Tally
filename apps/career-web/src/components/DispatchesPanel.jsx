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

function shortHash(hash) {
  if (!hash) return '—';
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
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
        title={<>Packet Dispatches (<code className="text-cyan-300">ops.packet_dispatch</code>)</>}
        subtitle={
          <>
            Compiled PDF packet verification (<code className="text-cyan-300">pdftotext_verified</code>), delivery channel, and SHA-256 receipts.
          </>
        }
      >
        <select
          aria-label="Filter dispatches by status"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="rounded-md border border-slate-700 bg-obsidian px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
        >
          <option value="">all statuses</option>
          {DISPATCH_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading || !token}
          className="rounded-md border border-slate-700 bg-slate-800/80 px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-slate-500 disabled:opacity-50"
        >
          {loading ? 'syncing...' : 'reload'}
        </button>
      </PanelHeader>

      <StatusBanner tone="danger">{error}</StatusBanner>

      {!token ? (
        <EmptyState
          title="Authentication required"
          description="Enter a Bearer token in the header to load tenant packet dispatches."
        />
      ) : loading && dispatches.length === 0 ? (
        <EmptyState title="Loading packet dispatches..." />
      ) : dispatches.length === 0 ? (
        <EmptyState
          title="No packet dispatches recorded"
          description="Try clearing the status filter or compiling a packet."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-800 bg-surface">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-surface-sub font-mono text-[11px] uppercase tracking-wider text-slate-400">
                <th className="px-3 py-2.5">Opportunity</th>
                <th className="px-3 py-2.5">Template / Channel</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Checks</th>
                <th className="px-3 py-2.5">Digests (PDF / Receipt)</th>
                <th className="px-3 py-2.5">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {dispatches.map((d) => (
                <tr key={d.dispatch_id} className="hover:bg-slate-800/30">
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-slate-100">{d.company_name ?? 'Unlinked queue'}</div>
                    <div className="text-slate-400">{d.role_title ?? d.queue_id}</div>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-300">
                    <div>{d.template_id}</div>
                    <div className="text-[11px] text-slate-500">{d.delivery_channel}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge tone={statusTone(d.dispatch_status)}>{d.dispatch_status}</Badge>
                    {d.error_message && (
                      <div className="mt-1 max-w-xs truncate font-mono text-[11px] text-rose-300">
                        {d.error_message}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px]">
                    <div className={d.pdftotext_verified ? 'text-emerald-300' : 'text-slate-500'}>
                      pdftotext: {d.pdftotext_verified ? 'VERIFIED' : 'pending'}
                    </div>
                    <div className={d.ntfy_notified ? 'text-cyan-300' : 'text-slate-500'}>
                      ntfy: {d.ntfy_notified ? 'sent' : 'none'}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-slate-300">
                    <div>pdf: {shortHash(d.pdf_sha256)}</div>
                    <div className="text-slate-400">rcp: {shortHash(d.receipt_sha256)}</div>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-slate-400">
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
