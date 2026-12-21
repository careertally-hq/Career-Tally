import React, { useState } from 'react';
import { ARTIFACT_TYPES, api } from '../api.js';
import { EmptyState, PanelHeader, StatusBanner } from './ui.jsx';

export function ArtifactsPanel({ token }) {
  const [artifactType, setArtifactType] = useState('RESUME');
  const [genericPurpose, setGenericPurpose] = useState('telemetry-review-draft');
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

  if (!token) {
    return (
      <div className="space-y-4">
        <PanelHeader
          title={<>Draft Governed Artifact (<code className="text-cyan-300">app.career_artifact</code>)</>}
          subtitle={
            <>
              Append-only SHA-256 artifact ledger. Claim-linked drafts enforce approved + <code className="text-emerald-300">public_safe</code> claims.
            </>
          }
        />
        <EmptyState
          title="Authentication required"
          description="Enter a Bearer token in the header to draft or approve governed artifacts."
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <form onSubmit={handleDraft} className="space-y-3 rounded-lg border border-slate-800 bg-surface p-4">
        <h2 className="text-sm font-semibold tracking-wide text-slate-100">
          Draft Governed Artifact (<code className="text-cyan-300">app.career_artifact</code>)
        </h2>
        <p className="text-xs text-slate-400">
          Append-only SHA-256 artifact ledger. Claim-linked drafts enforce approved + <code className="text-emerald-300">public_safe</code> claims.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-mono text-[11px] uppercase text-slate-400">Type</label>
            <select
              value={artifactType}
              onChange={(e) => setArtifactType(e.target.value)}
              className="mt-1 w-full rounded border border-slate-700 bg-obsidian px-2.5 py-1.5 font-mono text-xs text-slate-100"
            >
              {ARTIFACT_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-mono text-[11px] uppercase text-slate-400">Queue ID (optional)</label>
            <input
              type="text"
              value={queueId}
              onChange={(e) => setQueueId(e.target.value)}
              placeholder="uuid (overrides generic purpose)"
              className="mt-1 w-full rounded border border-slate-700 bg-obsidian px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600"
            />
          </div>
        </div>

        {!queueId.trim() && (
          <div>
            <label className="block font-mono text-[11px] uppercase text-slate-400">Generic Purpose</label>
            <input
              type="text"
              required
              value={genericPurpose}
              onChange={(e) => setGenericPurpose(e.target.value)}
              className="mt-1 w-full rounded border border-slate-700 bg-obsidian px-2.5 py-1.5 font-mono text-xs text-slate-100"
            />
          </div>
        )}

        <div>
          <label className="block font-mono text-[11px] uppercase text-slate-400">Verified Claim ID (optional)</label>
          <input
            type="text"
            value={claimId}
            onChange={(e) => setClaimId(e.target.value)}
            placeholder="uuid from app.claim"
            className="mt-1 w-full rounded border border-slate-700 bg-obsidian px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600"
          />
        </div>

        <div>
          <label className="block font-mono text-[11px] uppercase text-slate-400">Artifact Content</label>
          <textarea
            rows={4}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste tailored resume bullet or cover note..."
            className="mt-1 w-full rounded border border-slate-700 bg-obsidian px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600"
          />
        </div>

        <StatusBanner tone="danger">{error}</StatusBanner>

        <button
          type="submit"
          disabled={busy || !content.trim()}
          className="w-full rounded-md border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 font-mono text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
        >
          {busy ? 'Hashing & Saving...' : 'Create Append-Only Draft'}
        </button>
      </form>

      <div className="space-y-4 rounded-lg border border-slate-800 bg-surface p-4">
        <h3 className="font-mono text-xs uppercase tracking-wider text-slate-300">
          Exact-Hash Human Approval Gate (GR-04)
        </h3>

        {!draftResult ? (
          <EmptyState
            title="No active draft"
            description="Create a draft on the left to inspect its SHA-256 digests and record human approval."
          />
        ) : (
          <div className="space-y-3">
            <div className="rounded border border-slate-800 bg-obsidian p-3 font-mono text-[11px] text-slate-300">
              <div>artifact_id: <span className="text-cyan-300">{draftResult.artifact_id}</span></div>
              <div>lifecycle: <span className="text-amber-300">{draftResult.lifecycle}</span></div>
              <div className="truncate">content_sha256: {draftResult.content_sha256}</div>
              <div className="truncate">manifest_sha256: {draftResult.manifest_sha256}</div>
            </div>

            <form onSubmit={handleApprove} className="space-y-2.5">
              <label className="block font-mono text-[11px] uppercase text-slate-400">
                Human Reviewer (approved_by)
              </label>
              <input
                type="text"
                required
                value={approvedBy}
                onChange={(e) => setApprovedBy(e.target.value)}
                placeholder="human-reviewer-name"
                className="w-full rounded border border-slate-700 bg-obsidian px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600"
              />
              <button
                type="submit"
                disabled={busy || !approvedBy.trim()}
                className="w-full rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 font-mono text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
              >
                Approve Exact Digest (USER_APPROVED)
              </button>
            </form>

            {approvalResult && (
              <StatusBanner tone="ok" className="text-[11px]">
                <div>status: {approvalResult.lifecycle}</div>
                <div>approved_by: {approvalResult.approved_by}</div>
                <div>human_submit_required: {String(approvalResult.human_submit_required)}</div>
              </StatusBanner>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
