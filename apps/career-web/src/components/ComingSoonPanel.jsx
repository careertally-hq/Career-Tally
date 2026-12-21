import React from 'react';

export function ComingSoonPanel({ title, description, roadmapNote }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-surface p-8 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-sm font-semibold text-amber-300">
        Soon
      </div>
      <h2 className="mt-4 text-base font-semibold text-slate-100">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-400">{description}</p>
      {roadmapNote && (
        <p className="mx-auto mt-3 max-w-md rounded-md border border-slate-800 bg-obsidian px-3 py-2 text-[11px] text-slate-500">
          {roadmapNote}
        </p>
      )}
    </div>
  );
}