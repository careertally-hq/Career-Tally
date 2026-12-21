import React from 'react';
import { Badge } from './ui.jsx';

function healthTone(status) {
  if (status === 'ok') return 'ok';
  if (status === 'degraded' || status === 'skipped') return 'warn';
  return 'danger';
}

export function HealthStrip({ health, healthError }) {
  const checks = health?.checks ?? {};
  const cards = [
    {
      label: 'career-api',
      status: healthError ? 'error' : health?.status ?? 'unknown',
      detail: healthError
        ? healthError
        : health?.timestamp
          ? `checked ${new Date(health.timestamp).toLocaleTimeString()}`
          : 'waiting...'
    },
    {
      label: 'career-postgres',
      status: checks.postgres?.status ?? (healthError ? 'error' : 'unknown'),
      detail: checks.postgres?.status === 'ok' ? 'SELECT 1 verified' : 'database unreachable'
    },
    {
      label: 'pgvector',
      status: checks.pgvector?.status ?? (healthError ? 'error' : 'unknown'),
      detail: checks.pgvector?.version ? `ext v${checks.pgvector.version}` : checks.pgvector?.status ?? 'not checked'
    },
    {
      label: 'career-redis',
      status: checks.redis?.status ?? (healthError ? 'error' : 'unknown'),
      detail:
        checks.redis?.configured === false
          ? 'optional (not configured)'
          : checks.redis?.status === 'ok'
            ? 'PING -> PONG'
            : 'redis unreachable'
    }
  ];

  return (
    <section aria-label="Service telemetry health" className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:grid-cols-2">
      {cards.map((card) => (
        <div key={card.label} className="rounded-lg border border-slate-800/90 bg-surface p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs uppercase tracking-wider text-slate-400">{card.label}</span>
            <Badge tone={healthTone(card.status)} dot pill>{card.status}</Badge>
          </div>
          <p className="mt-2 truncate font-mono text-xs text-slate-300">{card.detail}</p>
        </div>
      ))}

      <div className="rounded-lg border border-emerald-500/25 bg-surface p-3.5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs uppercase tracking-wider text-slate-400">GR-04 Gate</span>
          <Badge tone="ok" pill>enforced</Badge>
        </div>
        <p className="mt-2 font-mono text-xs text-emerald-200/90">human_submit_required: true</p>
      </div>
    </section>
  );
}
