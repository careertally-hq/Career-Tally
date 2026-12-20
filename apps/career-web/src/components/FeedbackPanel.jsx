import React, { useState } from 'react';
import { Badge, EmptyState, PanelHeader, StatusBanner } from './ui.jsx';

export function FeedbackPanel({ token, feedbackItems, onSubmitFeedback, loading, error }) {
  const [stage, setStage] = useState('review');
  const [category, setCategory] = useState('ui');
  const [rating, setRating] = useState(5);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [submitErr, setSubmitErr] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg('');
    setSubmitErr('');
    try {
      await onSubmitFeedback({
        stage,
        category,
        rating: Number(rating),
        notes
      });
      setNotes('');
      setStatusMsg('Beta feedback recorded under RLS tenant scope.');
    } catch (err) {
      setSubmitErr(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <div className="space-y-4">
        <PanelHeader
          title={<>Beta Feedback (<code className="text-cyan-300">ops.beta_feedback</code>)</>}
          subtitle={
            <>
              Tester identity is bound server-side to your Bearer token via <code className="text-emerald-300">app.current_tenant_id</code>.
            </>
          }
        />
        <EmptyState
          title="Authentication required"
          description="Enter a Bearer token in the header to submit or review tenant feedback."
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="rounded-lg border border-slate-800 bg-surface p-4">
        <h2 className="text-sm font-semibold tracking-wide text-slate-100">
          Submit Beta Feedback (<code className="text-cyan-300">ops.beta_feedback</code>)
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Tester identity is bound server-side to your Bearer token via <code className="text-emerald-300">app.current_tenant_id</code>.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] uppercase text-slate-400">Stage</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="mt-1 w-full rounded border border-slate-700 bg-obsidian px-2.5 py-1.5 font-mono text-xs text-slate-100"
              >
                <option value="intake">intake</option>
                <option value="audit">audit</option>
                <option value="render">render</option>
                <option value="review">review</option>
                <option value="dispatch">dispatch</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase text-slate-400">Rating (1-5)</label>
              <select
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className="mt-1 w-full rounded border border-slate-700 bg-obsidian px-2.5 py-1.5 font-mono text-xs text-slate-100"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase text-slate-400">Category</label>
            <input
              type="text"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded border border-slate-700 bg-obsidian px-2.5 py-1.5 font-mono text-xs text-slate-100"
            />
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase text-slate-400">Notes</label>
            <textarea
              rows={4}
              required
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observations, PDF layout defects, or telemetry notes..."
              className="mt-1 w-full rounded border border-slate-700 bg-obsidian px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600"
            />
          </div>

          <StatusBanner tone="danger">{submitErr}</StatusBanner>
          <StatusBanner tone="ok">{statusMsg}</StatusBanner>

          <button
            type="submit"
            disabled={submitting || !notes.trim()}
            className="w-full rounded-md border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 font-mono text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? 'Submitting...' : 'Record Feedback'}
          </button>
        </form>
      </div>

      <div className="rounded-lg border border-slate-800 bg-surface p-4 lg:col-span-2">
        <div className="flex items-center justify-between">
          <h3 className="font-mono text-xs uppercase tracking-wider text-slate-300">
            Recent Tenant Feedback
          </h3>
          {loading && <span className="font-mono text-[11px] text-cyan-400">syncing...</span>}
        </div>

        <StatusBanner tone="danger" className="mt-3">{error}</StatusBanner>

        <div className="mt-3 space-y-2.5">
          {loading && feedbackItems.length === 0 ? (
            <EmptyState title="Loading feedback..." />
          ) : feedbackItems.length === 0 ? (
            <EmptyState
              title="No beta feedback entries yet"
              description="Submit your first observation using the form on the left."
            />
          ) : (
            feedbackItems.map((item) => (
              <div key={item.feedback_id} className="rounded border border-slate-800 bg-obsidian p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                  <div className="flex items-center gap-2">
                    <Badge tone="info">{item.stage}</Badge>
                    <span className="text-slate-400">{item.category}</span>
                    {item.rating !== null && (
                      <span className="text-amber-300">rating: {item.rating}/5</span>
                    )}
                  </div>
                  <span className="text-slate-500">
                    {new Date(item.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-200">{item.notes}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
