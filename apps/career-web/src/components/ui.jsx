import React from 'react';

const TONES = {
  ok: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  info: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  accent: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300',
  warn: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  danger: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  neutral: 'border-slate-700 bg-slate-800/70 text-slate-400'
};

const DOTS = {
  ok: 'bg-emerald-400',
  info: 'bg-cyan-400',
  accent: 'bg-indigo-400',
  warn: 'bg-amber-400',
  danger: 'bg-rose-400',
  neutral: 'bg-slate-400'
};

export function Badge({ tone = 'neutral', dot = false, pill = false, children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[11px] ${
        pill ? 'rounded-full uppercase' : 'rounded'
      } ${TONES[tone] ?? TONES.neutral} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOTS[tone] ?? DOTS.neutral}`} />}
      {children}
    </span>
  );
}

export function StatusBanner({ tone = 'danger', children, className = '' }) {
  if (!children) return null;
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`rounded-md border px-3 py-2 font-mono text-xs ${TONES[tone] ?? TONES.danger} ${className}`}
    >
      {children}
    </div>
  );
}

export function EmptyState({ title, description }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-800 bg-surface p-6 text-center">
      <p className="font-mono text-xs font-medium text-slate-300">{title}</p>
      {description && <p className="mt-1 font-mono text-[11px] text-slate-500">{description}</p>}
    </div>
  );
}

export function PanelHeader({ title, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-surface p-4">
      <div>
        <h2 className="text-sm font-semibold tracking-wide text-slate-100">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="mx-auto my-12 max-w-xl space-y-3 rounded-lg border border-rose-500/30 bg-surface p-6">
          <h2 className="font-mono text-sm font-semibold text-rose-300">UI Render Error</h2>
          <p className="font-mono text-xs text-slate-300">{this.state.error.message || 'Unexpected error'}</p>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="rounded-md border border-slate-700 bg-obsidian px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-slate-500"
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
