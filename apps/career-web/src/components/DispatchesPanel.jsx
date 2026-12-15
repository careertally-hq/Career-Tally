import React from 'react';
import { DISPATCH_STATUSES } from '../api.js';

function statusBadge(status) {
  switch (status) {
    case 'DISPATCHED':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
    case 'VALIDATED':
      return 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300';
    case 'COMPILING':
    case 'QUEUED':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-300';
    default:
      return 'border-rose-500/30 bg-rose-500/10 text-rose-300';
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0f131c] p-4">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-slate-100">
            Packet Dispatches (<code className="text-cyan-300">ops.packet_dispatch</code>)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Compiled PDF packet verification (`pdftotext_verified`), delivery channel, and SHA-256 receipts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter dispatches by status"
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="rounded-md border border-slate-700 bg-[#090b10] px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            <option value="">all statuses</option>
            {DISPATCH_STATUSES.map((s) => (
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

      {error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 font-mono text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0f131c]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-[#0b0e16] font-mono text-[11px] uppercase tracking-wider text-slate-400">
              <th className="px-3 py-2.5">Opportunity</th>
              <th className="px-3 py-2.5">Template / Channel</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5">Checks</th>
              <th className="px-3 py-2.5">Digests (PDF / Receipt)</th>
              <th className="px-3 py-2.5">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {dispatches.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center font-mono text-xs text-slate-500">
                  {token ? 'No packet dispatches recorded for tenant.' : 'Provide a Bearer token above to load dispatches.'}
                </td>
              </tr>
            ) : (
              dispatches.map((d) => (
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
                    <span className={`inline-block rounded border px-2 py-0.5 font-mono text-[11px] ${statusBadge(d.dispatch_status)}`}>
                      {d.dispatch_status}
                    </span>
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
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
