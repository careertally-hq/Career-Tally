import React, { useState } from 'react';
import { ARTIFACT_TYPES, api } from '../api.js';
import { EmptyState, StatusBanner } from './ui.jsx';

export function ArtifactsPanel({ token }) {
  const [artifactType, setArtifactType] = useState('RESUME');
  const [genericPurpose, setGenericPurpose] = useState('general-draft');
  const [queueId, setQueueId] = useState('');
  const [claimId, setClaimId] = useState('');
  const [content, setContent] = useState('');
  const [draftResult, setDraftResult] = useState(null);
  const [approvedBy, setApprovedBy] = useState('');
  const [approvalResult, setApprovalResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleDraft(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setApprovalResult(null);
    try {
      const payload = {
        artifact_type: artifactType,
        content,
        ...(queueId.trim() ? { queue_id: queueId.trim() } : { generic_purpose: genericPurpose.trim() }),
        ...(claimId.trim() ? { claim_id: claimId.trim() } : {})
      };
      const res = await api.createDraft(token, payload);
      setDraftResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleApprove(e) {
    e.preventDefault();
    if (!draftResult) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.approveArtifact(token, {
        artifact_id: draftResult.artifact_id,
        content_sha256: draftResult.content_sha256,
        approved_by: approvedBy.trim()
      });
      setApprovalResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <form onSubmit={handleDraft} className="space-y-3 rounded-lg border border-slate-800 bg-surface p-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Create a Draft for Approval</h2>
          <p className="mt-1 text-xs text-slate-400">
            Save a tailored resume snippet, cover letter, or answer draft before approving it for use.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-300">Document Type</label>
            <select
              value={artifactType}
              onChange={(e) => setArtifactType(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-obsidian px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            >
              {ARTIFACT_TYPES.map((t) => (
                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300">Job ID (optional)</label>
            <input
              type="text"
              value={queueId}
              onChange={(e) => setQueueId(e.target.value)}
              placeholder="Link to a saved job"
              className="mt-1 w-full rounded-md border border-slate-700 bg-obsidian px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        {!queueId.trim() && (
          <div>
            <label className="block text-xs font-medium text-slate-300">Draft Label</label>
            <input
              type="text"
              required
              value={genericPurpose}
              onChange={(e) => setGenericPurpose(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-obsidian px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-300">Claim ID (optional)</label>
          <input
            type="text"
            value={claimId}
            onChange={(e) => setClaimId(e.target.value)}
            placeholder="Optional verified claim reference"
            className="mt-1 w-full rounded-md border border-slate-700 bg-obsidian px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300">Draft Text</label>
          <textarea
            rows={5}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste your tailored resume bullet or cover note..."
            className="mt-1 w-full rounded-md border border-slate-700 bg-obsidian px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <StatusBanner tone="danger">{error}</StatusBanner>

        <button
          type="submit"
          disabled={busy || !content.trim()}
          className="w-full rounded-md border border-cyan-500/50 bg-cyan-500/20 px-3 py-2 text-xs font-medium text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-40"
        >
          {busy ? 'Saving Draft...' : 'Save Draft'}
        </button>
      </form>

      <div className="space-y-4 rounded-lg border border-slate-800 bg-surface p-5">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Human Review & Approval</h3>
          <p className="mt-1 text-xs text-slate-400">
            Approvals lock the exact version of your draft so nothing changes silently afterward.
          </p>
        </div>

        {!draftResult ? (
          <EmptyState
            title="No active draft"
            description="Create a draft on the left to review and approve it here."
          />
        ) : (
          <div className="space-y-3">
            <div className="rounded-md border border-slate-800 bg-obsidian p-3 text-xs text-slate-300">
              <div>Status: <span className="font-medium text-amber-300">{draftResult.lifecycle}</span></div>
              <div className="mt-1 truncate font-mono text-[11px] text-slate-400">ID: {draftResult.artifact_id}</div>
              <div className="mt-1 truncate font-mono text-[11px] text-slate-500">Fingerprint: {draftResult.content_sha256}</div>
            </div>

            <form onSubmit={handleApprove} className="space-y-2.5">
              <label className="block text-xs font-medium text-slate-300">Reviewer Name</label>
              <input
                type="text"
                required
                value={approvedBy}
                onChange={(e) => setApprovedBy(e.target.value)}
                placeholder="Your name or handle"
                className="w-full rounded-md border border-slate-700 bg-obsidian px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !approvedBy.trim()}
                className="w-full rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
              >
                Approve This Draft
              </button>
            </form>

            {approvalResult && (
              <StatusBanner tone="ok">
                Approved by {approvalResult.approved_by}. Manual submission is still required before applying.
              </StatusBanner>
            )}
          </div>
        )}
      </div>
    </div>
  );
}