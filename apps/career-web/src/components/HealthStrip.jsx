import React from 'react';

function badgeStyle(status) {
  if (status === 'ok') {
    return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
  }
  if (status === 'degraded' || status === 'skipped') {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-300';
  }
  return 'border-rose-500/30 bg-rose-500/10 text-rose-300';
}

function dotStyle(status) {
  if (status === 'ok') return 'bg-emerald-400';
  if (status === 'degraded' || status === 'skipped') return 'bg-amber-400';
  return 'bg-rose-400';
}

export function HealthStrip({ health, healthError }) {
  const checks = health?.checks ?? {};
  const cards = [
    {
      label: 'career-api',
      status: healthError ? 'error' : health?.status ?? 'unknown',
      detail: healthError ? healthError : health?.timestamp ? `checked ${new Date(health.timestamp).toLocaleTimeString()}` : 'waiting...'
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
      detail: checks.redis?.configured === false ? 'optional (not configured)' : checks.redis?.status === 'ok' ? 'PING -> PONG' : 'redis unreachable'
    }
  ];

  return (
    <section aria-label="Service telemetry health" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-lg border border-slate-800/90 bg-[#0f131c] p-3.5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs uppercase tracking-wider text-slate-400">
              {card.label}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] uppercase ${badgeStyle(card.status)}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${dotStyle(card.status)}`} />
              {card.status}
            </span>
          </div>
          <p className="mt-2 truncate font-mono text-xs text-slate-300">{card.detail}</p>
        </div>
      ))}

      <div className="rounded-lg border border-emerald-500/25 bg-[#0f131c] p-3.5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs uppercase tracking-wider text-slate-400">
            GR-04 Gate
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] uppercase text-emerald-300">
            enforced
          </span>
        </div>
        <p className="mt-2 font-mono text-xs text-emerald-200/90">
          human_submit_required: true
        </p>
      </div>
    </section>
  );
}
