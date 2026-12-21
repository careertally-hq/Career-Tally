import React from 'react';
import { HealthStrip } from './HealthStrip.jsx';

export function SystemStatusDrawer({ open, onClose, health, healthError, onRefresh }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-800 bg-obsidian shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">System Status</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Live backend health checks and human-review safety controls.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              className="rounded-md border border-slate-700 bg-surface px-2.5 py-1 text-xs text-slate-200 hover:border-slate-500"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500"
            >
              Close
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <HealthStrip health={health} healthError={healthError} />
          <div className="rounded-lg border border-slate-800 bg-surface p-4 text-xs text-slate-300">
            <div className="font-medium text-slate-100">Manual Submission Safeguard (GR-04)</div>
            <p className="mt-1 text-slate-400">
              Career Tally never submits job applications automatically. Moving a job to Applied always requires explicit human confirmation.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}