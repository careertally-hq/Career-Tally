import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { getRuntimeConfig } from './runtimeConfig.js';
import { ArtifactsPanel } from './components/ArtifactsPanel.jsx';
import { DispatchesPanel } from './components/DispatchesPanel.jsx';
import { FeedbackPanel } from './components/FeedbackPanel.jsx';
import { HealthStrip } from './components/HealthStrip.jsx';
import { QueuePanel } from './components/QueuePanel.jsx';
import { ErrorBoundary } from './components/ui.jsx';

const TOKEN_STORAGE_KEY = 'career_tally_token';

const TABS = [
  { id: 'queue', label: 'Opportunity Queue' },
  { id: 'dispatches', label: 'Packet Dispatches' },
  { id: 'artifacts', label: 'Artifact Gate' },
  { id: 'feedback', label: 'Beta Feedback' }
];

function readStoredToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState('queue');
  const [tokenInput, setTokenInput] = useState(readStoredToken);
  const [token, setToken] = useState(readStoredToken);

  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState('');

  const [queueData, setQueueData] = useState(null);
  const [queueStateFilter, setQueueStateFilter] = useState('');
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState('');

  const [dispatches, setDispatches] = useState([]);
  const [dispatchFilter, setDispatchFilter] = useState('');
  const [dispatchLoading, setDispatchLoading] = useState(false);
  const [dispatchError, setDispatchError] = useState('');

  const [feedbackItems, setFeedbackItems] = useState([]);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');

  useEffect(() => {
    const { appTitle } = getRuntimeConfig();
    if (appTitle) document.title = appTitle;
  }, []);

  const loadHealth = useCallback(async () => {
    setHealthError('');
    try {
      const data = await api.getHealth();
      setHealth(data);
    } catch (err) {
      setHealth(err.payload ?? null);
      setHealthError(err.message);
    }
  }, []);

  const loadQueue = useCallback(async () => {
    if (!token) return;
    setQueueLoading(true);
    setQueueError('');
    try {
      const data = await api.getQueue(token, queueStateFilter);
      setQueueData(data);
    } catch (err) {
      setQueueError(err.message);
    } finally {
      setQueueLoading(false);
    }
  }, [token, queueStateFilter]);

  const loadDispatches = useCallback(async () => {
    if (!token) return;
    setDispatchLoading(true);
    setDispatchError('');
    try {
      const data = await api.getDispatches(token, dispatchFilter);
      setDispatches(data.items ?? []);
    } catch (err) {
      setDispatchError(err.message);
    } finally {
      setDispatchLoading(false);
    }
  }, [token, dispatchFilter]);

  const loadFeedback = useCallback(async () => {
    if (!token) return;
    setFeedbackLoading(true);
    setFeedbackError('');
    try {
      const data = await api.getFeedback(token);
      setFeedbackItems(data.items ?? []);
    } catch (err) {
      setFeedbackError(err.message);
    } finally {
      setFeedbackLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  useEffect(() => {
    if (token) {
      loadQueue();
      loadDispatches();
      loadFeedback();
    }
  }, [token, loadQueue, loadDispatches, loadFeedback]);

  function handleConnectToken(e) {
    e.preventDefault();
    const trimmed = tokenInput.trim();
    setToken(trimmed);
    try {
      if (trimmed) window.sessionStorage.setItem(TOKEN_STORAGE_KEY, trimmed);
      else window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }

  function handleClearToken() {
    setTokenInput('');
    setToken('');
    try {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setQueueData(null);
    setDispatches([]);
    setFeedbackItems([]);
    setQueueError('');
    setDispatchError('');
    setFeedbackError('');
  }

  async function handleSubmitFeedback(payload) {
    await api.submitFeedback(token, payload);
    await loadFeedback();
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-obsidian text-slate-100">
        <header className="border-b border-slate-800/90 bg-header">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-md border border-cyan-500/40 bg-cyan-500/10 font-mono text-xs font-bold text-cyan-300">
                CT
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-semibold tracking-wider text-slate-100">
                    CAREER TALLY // OBSIDIAN TELEMETRY
                  </h1>
                  <span className="hidden rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300 sm:inline-block">
                    GR-04: HUMAN SUBMIT ONLY
                  </span>
                </div>
                <p className="font-mono text-[11px] text-slate-400">
                  Evidence-grounded pipeline telemetry • PostgreSQL 18 RLS • Zero auto-apply
                </p>
              </div>
            </div>

            <form onSubmit={handleConnectToken} className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                aria-label="Bearer API token"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste Bearer token..."
                className="w-48 rounded-md border border-slate-700 bg-obsidian px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none sm:w-56"
              />
              <button
                type="submit"
                className="rounded-md border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 font-mono text-xs text-cyan-200 hover:bg-cyan-500/25"
              >
                {token ? 'Update Token' : 'Authenticate'}
              </button>
              {token && (
                <button
                  type="button"
                  onClick={handleClearToken}
                  className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 font-mono text-xs text-slate-300 hover:border-slate-500"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={loadHealth}
                className="rounded-md border border-slate-700 bg-obsidian px-2.5 py-1.5 font-mono text-xs text-slate-300 hover:border-slate-500"
              >
                Ping /healthz
              </button>
            </form>
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
          <HealthStrip health={health} healthError={healthError} />

          <nav aria-label="Telemetry sections" className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-md border px-3 py-1.5 font-mono text-xs transition-colors ${
                    active
                      ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-surface text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {activeTab === 'queue' && (
            <QueuePanel
              token={token}
              queueData={queueData}
              stateFilter={queueStateFilter}
              onStateFilterChange={setQueueStateFilter}
              onRefresh={loadQueue}
              loading={queueLoading}
              error={queueError}
            />
          )}

          {activeTab === 'dispatches' && (
            <DispatchesPanel
              token={token}
              dispatches={dispatches}
              statusFilter={dispatchFilter}
              onStatusFilterChange={setDispatchFilter}
              onRefresh={loadDispatches}
              loading={dispatchLoading}
              error={dispatchError}
            />
          )}

          {activeTab === 'artifacts' && <ArtifactsPanel token={token} />}

          {activeTab === 'feedback' && (
            <FeedbackPanel
              token={token}
              feedbackItems={feedbackItems}
              onSubmitFeedback={handleSubmitFeedback}
              loading={feedbackLoading}
              error={feedbackError}
            />
          )}
        </main>
      </div>
    </ErrorBoundary>
  );
}
