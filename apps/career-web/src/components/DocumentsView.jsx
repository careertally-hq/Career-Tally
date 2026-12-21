import React, { useState } from 'react';
import { ArtifactsPanel } from './ArtifactsPanel.jsx';
import { ComingSoonPanel } from './ComingSoonPanel.jsx';
import { DispatchesPanel } from './DispatchesPanel.jsx';
import { Badge, EmptyState } from './ui.jsx';

const DOC_TABS = [
  { id: 'resumes', label: 'Resumes' },
  { id: 'cover-letters', label: 'Cover Letters' },
  { id: 'audits', label: 'Audits' },
  { id: 'credentials', label: 'Credentials' },
  { id: 'recommendations', label: 'Recommendations' }
];

export function DocumentsView({
  token,
  queueData,
  dispatches,
  dispatchFilter,
  onDispatchFilterChange,
  onRefreshDispatches,
  dispatchLoading,
  dispatchError
}) {
  const [subTab, setSubTab] = useState('resumes');
  const queueItems = queueData?.items ?? [];

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Document Vaults</p>
        <h1 className="text-xl font-semibold text-slate-100">Documents</h1>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {DOC_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
              subTab === t.id
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-800 bg-surface text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'resumes' && (
        <DispatchesPanel
          token={token}
          dispatches={dispatches}
          statusFilter={dispatchFilter}
          onStatusFilterChange={onDispatchFilterChange}
          onRefresh={onRefreshDispatches}
          loading={dispatchLoading}
          error={dispatchError}
        />
      )}

      {subTab === 'cover-letters' && <ArtifactsPanel token={token} />}

      {subTab === 'audits' && (
        <div className="space-y-3">
          {queueItems.length === 0 && dispatches.length === 0 ? (
            <EmptyState
              title="No audit records yet"
              description="Audit notes, PDF text checks, and human review statuses appear here as jobs progress."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {dispatches.map((d) => (
                <div key={d.dispatch_id} className="rounded-xl border border-slate-800 bg-surface p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-slate-100">{d.company_name ?? 'Job Packet'}</div>
                    <Badge tone={d.pdftotext_verified ? 'ok' : 'warn'}>
                      {d.pdftotext_verified ? 'PDF Verified' : 'Pending Check'}
                    </Badge>
                  </div>
                  <div className="mt-1 text-slate-400">{d.role_title ?? d.queue_id}</div>
                  <div className="mt-2 font-mono text-[11px] text-slate-500">
                    Template: {d.template_id}
                  </div>
                </div>
              ))}
              {queueItems
                .filter((q) => q.audit_summary && Object.keys(q.audit_summary).length > 0)
                .map((q) => (
                  <div key={q.queue_id} className="rounded-xl border border-slate-800 bg-surface p-4 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-slate-100">{q.company_name}</div>
                      <Badge tone="info">{q.queue_state}</Badge>
                    </div>
                    <div className="mt-1 text-slate-400">{q.role_title}</div>
                    {q.audit_summary?.import_notes && (
                      <p className="mt-2 rounded bg-obsidian px-2.5 py-1.5 text-[11px] text-slate-300">
                        {q.audit_summary.import_notes}
                      </p>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'credentials' && (
        <ComingSoonPanel
          title="Certifications & Diplomas"
          description="Store verified degrees, licenses, and credentials to attach cleanly to applications."
          roadmapNote="Next on the build list once document upload storage is wired."
        />
      )}

      {subTab === 'recommendations' && (
        <ComingSoonPanel
          title="Letters of Recommendation"
          description="Organize reference letters and contact notes alongside matching target roles."
          roadmapNote="Next on the build list once document upload storage is wired."
        />
      )}
    </div>
  );
}