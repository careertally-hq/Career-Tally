import React, { useState } from 'react';
import { api } from '../api.js';
import { StatusBanner } from './ui.jsx';

export function ImportJobsDrawer({ open, onClose, token, onImported }) {
  const [mode, setMode] = useState('single');
  const [url, setUrl] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [workMode, setWorkMode] = useState('unknown');
  const [notes, setNotes] = useState('');
  const [rawJd, setRawJd] = useState('');
  const [showJd, setShowJd] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  if (!open) return null;

  function resetForm() {
    setUrl('');
    setBulkText('');
    setCompanyName('');
    setRoleTitle('');
    setWorkMode('unknown');
    setNotes('');
    setRawJd('');
    setShowJd(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setResult(null);

    try {
      const payload =
        mode === 'single'
          ? {
              url: url.trim(),
              company_name: companyName.trim() || null,
              role_title: roleTitle.trim() || undefined,
              work_mode: workMode,
              notes: notes.trim() || null,
              raw_jd: rawJd.trim() || null
            }
          : {
              raw_text: bulkText.trim(),
              notes: notes.trim() || null
            };

      const data = await api.importQueueLinks(token, payload);
      setResult(data);
      if ((data?.counts?.imported ?? 0) > 0) {
        resetForm();
        await onImported?.();
      }
    } catch (err) {
      setError(err.message || 'Import failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-800 bg-obsidian shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">Add Job / Import Links</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              URLs are cleaned of tracking params and saved as Saved. Nothing auto-applies.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500 hover:text-slate-100"
          >
            Close
          </button>
        </div>

        <div className="border-b border-slate-800 px-5 py-3">
          <div className="inline-flex rounded-md border border-slate-800 bg-surface p-1">
            <button
              type="button"
              onClick={() => { setMode('single'); setError(''); setResult(null); }}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'single' ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Single Job
            </button>
            <button
              type="button"
              onClick={() => { setMode('bulk'); setError(''); setResult(null); }}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'bulk' ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Bulk Import
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <StatusBanner tone="danger">{error}</StatusBanner>

          {result && (
            <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <div className="font-medium">
                {result.counts?.imported ?? 0} imported, {result.counts?.duplicates ?? 0} duplicate skipped,{' '}
                {result.counts?.invalid ?? 0} invalid
              </div>
              {Array.isArray(result.invalid) && result.invalid.length > 0 && (
                <ul className="space-y-1 border-t border-emerald-500/20 pt-2 text-[11px] text-amber-200">
                  {result.invalid.map((item, idx) => (
                    <li key={`${item.url}-${idx}`}>
                      <span className="font-mono">{item.url}</span> ({item.reason})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {mode === 'single' ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300">Job Posting URL</label>
                <input
                  type="url"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://boards.greenhouse.io/company/jobs/123"
                  className="mt-1.5 w-full rounded-md border border-slate-700 bg-surface px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300">Company (optional)</label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Auto-detected from link"
                    className="mt-1.5 w-full rounded-md border border-slate-700 bg-surface px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300">Role Title (optional)</label>
                  <input
                    type="text"
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="Pending enrichment"
                    className="mt-1.5 w-full rounded-md border border-slate-700 bg-surface px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">Work Mode</label>
                <select
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-700 bg-surface px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="unknown">Not specified</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">On-site</option>
                </select>
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Paste Job URLs (one per line, max 100)
              </label>
              <textarea
                rows={8}
                required
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={"https://boards.greenhouse.io/company/jobs/123\nhttps://jobs.lever.co/company/456"}
                className="mt-1.5 w-full rounded-md border border-slate-700 bg-surface px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300">Notes (optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Referral, deadline, or quick context..."
              className="mt-1.5 w-full rounded-md border border-slate-700 bg-surface px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {mode === 'single' && (
            <div className="rounded-md border border-slate-800 bg-surface p-3">
              <button
                type="button"
                onClick={() => setShowJd((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-medium text-slate-300 hover:text-cyan-200"
              >
                <span>Paste Job Description (fallback)</span>
                <span className="text-slate-500">{showJd ? 'Hide' : 'Expand'}</span>
              </button>
              {showJd && (
                <textarea
                  rows={6}
                  value={rawJd}
                  onChange={(e) => setRawJd(e.target.value)}
                  placeholder="Paste full job description text if the site blocks scraping..."
                  className="mt-2.5 w-full rounded-md border border-slate-700 bg-obsidian px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:border-slate-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || (mode === 'single' ? !url.trim() : !bulkText.trim())}
              className="rounded-md border border-cyan-500/50 bg-cyan-500/20 px-4 py-2 text-xs font-medium text-cyan-100 hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {submitting ? 'Importing...' : mode === 'single' ? 'Save Job' : 'Import Links'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}