import React, { useState } from 'react';
import { Badge, EmptyState, StatusBanner } from './ui.jsx';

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
      setStatusMsg('Thanks! Your feedback was saved.');
    } catch (err) {
      setSubmitErr(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="rounded-lg border border-slate-800 bg-surface p-5">
        <h2 className="text-sm font-semibold text-slate-100">Share Feedback</h2>
        <p className="mt-1 text-xs text-slate-400">
          Log bugs, friction points, or ideas while testing the app.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300">Area</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-obsidian px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                <option value="intake">Adding Jobs</option>
                <option value="audit">Reviewing Jobs</option>
                <option value="render">Resumes & PDFs</option>
                <option value="review">Overall UI</option>
                <option value="dispatch">Packets</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Rating</label>
              <select
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-obsidian px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n} / 5</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Topic</label>
            <input
              type="text"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-obsidian px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Notes</label>
            <textarea
              rows={4}
              required
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What worked well, or what felt clunky?"
              className="mt-1 w-full rounded-md border border-slate-700 bg-obsidian px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <StatusBanner tone="danger">{submitErr}</StatusBanner>
          <StatusBanner tone="ok">{statusMsg}</StatusBanner>

          <button
            type="submit"
            disabled={submitting || !notes.trim()}
            className="w-full rounded-md border border-cyan-500/50 bg-cyan-500/20 px-3 py-2 text-xs font-medium text-cyan-100 hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? 'Sending...' : 'Send Feedback'}
          </button>
        </form>
      </div>

      <div className="rounded-lg border border-slate-800 bg-surface p-5 lg:col-span-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">Recent Feedback</h3>
          {loading && <span className="text-xs text-cyan-400">Refreshing...</span>}
        </div>

        <StatusBanner tone="danger" className="mt-3">{error}</StatusBanner>

        <div className="mt-3 space-y-2.5">
          {loading && feedbackItems.length === 0 ? (
            <EmptyState title="Loading feedback..." />
          ) : feedbackItems.length === 0 ? (
            <EmptyState
              title="No feedback yet"
              description="Submit your first note using the form on the left."
            />
          ) : (
            feedbackItems.map((item) => (
              <div key={item.feedback_id} className="rounded-md border border-slate-800 bg-obsidian p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2">
                    <Badge tone="info">{item.stage}</Badge>
                    <span className="text-slate-400">{item.category}</span>
                    {item.rating !== null && (
                      <span className="text-amber-300">{item.rating}/5</span>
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