import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { getRuntimeConfig } from './runtimeConfig.js';
import { DashboardView } from './components/DashboardView.jsx';
import { DocumentsView } from './components/DocumentsView.jsx';
import { IngestView } from './components/IngestView.jsx';
import { JobsView } from './components/JobsView.jsx';
import { SystemStatusDrawer } from './components/SystemStatusDrawer.jsx';
import { ToolkitView } from './components/ToolkitView.jsx';
import { ErrorBoundary, StatusBanner } from './components/ui.jsx';

const TOKEN_STORAGE_KEY = 'career_tally_token';

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'documents', label: 'Documents' },
  { id: 'toolkit', label: 'Toolkit' }
];

function readStoredToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function statusDotClass(health, healthError) {
  if (healthError || health?.status === 'unhealthy') return 'bg-rose-400';
  if (health?.status === 'degraded') return 'bg-amber-400';
  if (health?.status === 'ok') return 'bg-emerald-400';
  return 'bg-slate-500';
}

export default function App() {
  const [activeNav, setActiveNav] = useState('home');
  const [jobsInitialStage, setJobsInitialStage] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [tokenInput, setTokenInput] = useState('');
  const [token, setToken] = useState(readStoredToken);
  const [authError, setAuthError] = useState('');

  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState('');
  const [statusOpen, setStatusOpen] = useState(false);

  const [queueData, setQueueData] = useState(null);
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

  const handleSignOut = useCallback((message = '') => {
    setTokenInput('');
    setToken('');
    setAuthError(message);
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
  }, []);

  const loadQueue = useCallback(async () => {
    if (!token) return;
    setQueueLoading(true);
    setQueueError('');
    try {
      const data = await api.getQueue(token, '');
      setQueueData(data);
    } catch (err) {
      if (err.status === 401) {
        handleSignOut('Invalid or expired access token. Please sign in again.');
        return;
      }
      setQueueError(err.message);
    } finally {
      setQueueLoading(false);
    }
  }, [token, handleSignOut]);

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

  async function handleSignIn(e) {
    e.preventDefault();
    const trimmed = tokenInput.trim();
    if (!trimmed) return;
    setAuthError('');
    try {
      const data = await api.getQueue(trimmed, '');
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, trimmed);
      setToken(trimmed);
      setQueueData(data);
      setTokenInput('');
    } catch (err) {
      if (err.status === 401) {
        setAuthError('Access token was rejected. Double-check your token and try again.');
      } else {
        setAuthError(err.message || 'Unable to sign in.');
      }
    }
  }

  async function handleSubmitFeedback(payload) {
    await api.submitFeedback(token, payload);
    await loadFeedback();
  }

  function handleOpenJobs(stageKey = 'all') {
    setJobsInitialStage(stageKey);
    setActiveNav('jobs');
  }

  if (!token) {
    return (
      <ErrorBoundary>
        <div className="flex min-h-screen items-center justify-center bg-obsidian px-4 text-slate-100">
          <div className="w-full max-w-sm rounded-xl border border-slate-800 bg-surface p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/10 font-mono text-xs font-bold text-cyan-300">
                CT
              </div>
              <div>
                <h1 className="text-base font-semibold text-slate-100">Career Tally</h1>
                <p className="text-xs text-slate-400">Sign in to manage your job pipeline</p>
              </div>
            </div>

            <form onSubmit={handleSignIn} className="mt-6 space-y-4">
              <StatusBanner tone="danger">{authError}</StatusBanner>
              <div>
                <label htmlFor="access-token" className="block text-xs font-medium text-slate-300">
                  Access Token
                </label>
                <input
                  id="access-token"
                  type="password"
                  required
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Enter your access token"
                  className="mt-1.5 w-full rounded-md border border-slate-700 bg-obsidian px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!tokenInput.trim()}
                className="w-full rounded-md border border-cyan-500/50 bg-cyan-500/20 px-4 py-2 text-sm font-medium text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-40"
              >
                Sign In
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-3 text-[11px] text-slate-500">
              <span>Stored in this browser session only</span>
              <button
                type="button"
                onClick={() => setStatusOpen(true)}
                className="inline-flex items-center gap-1.5 text-slate-400 hover:text-slate-200"
              >
                <span className={`h-2 w-2 rounded-full ${statusDotClass(health, healthError)}`} />
                Status
              </button>
            </div>
          </div>
          <SystemStatusDrawer
            open={statusOpen}
            onClose={() => setStatusOpen(false)}
            health={health}
            healthError={healthError}
            onRefresh={loadHealth}
          />
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="flex min-h-screen bg-obsidian text-slate-100">
        <aside className="hidden w-56 shrink-0 flex-col border-r border-slate-800/90 bg-header md:flex">
          <div className="flex items-center gap-2.5 border-b border-slate-800/90 px-4 py-3.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-cyan-500/40 bg-cyan-500/10 font-mono text-xs font-bold text-cyan-300">
              CT
            </div>
            <span className="text-sm font-semibold text-slate-100">Career Tally</span>
          </div>

          <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'jobs') setJobsInitialStage('all');
                    setActiveNav(item.id);
                  }}
                  className={`flex w-full items-center rounded-md border px-3 py-2 text-left text-xs font-medium transition-colors ${
                    active
                      ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                      : 'border-transparent text-slate-400 hover:bg-surface hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="space-y-2 border-t border-slate-800/90 p-3">
            <button
              type="button"
              onClick={() => {
                loadHealth();
                setStatusOpen(true);
              }}
              className="flex w-full items-center gap-2 rounded-md border border-slate-800 bg-surface px-3 py-2 text-xs text-slate-300 hover:border-slate-600"
            >
              <span className={`h-2 w-2 rounded-full ${statusDotClass(health, healthError)}`} />
              <span>System Status</span>
            </button>
            <button
              type="button"
              onClick={() => handleSignOut('')}
              className="w-full rounded-md border border-slate-700 bg-obsidian px-3 py-2 text-xs text-slate-300 hover:border-slate-500"
            >
              Sign Out
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 bg-header px-4 py-3 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <input
                type="search"
                aria-label="Search jobs by company or role"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeNav !== 'jobs') setActiveNav('jobs');
                }}
                placeholder="Search jobs by company or role..."
                className="w-full max-w-md rounded-md border border-slate-700 bg-obsidian px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  loadHealth();
                  setStatusOpen(true);
                }}
                className="hidden items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300 sm:inline-flex"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${statusDotClass(health, healthError)}`} />
                Human Gate Active
              </button>
              <button
                type="button"
                onClick={() => setActiveNav('ingest')}
                className="rounded-md border border-cyan-500/50 bg-cyan-500/20 px-3 py-1.5 text-xs font-medium text-cyan-100 hover:bg-cyan-500/30"
              >
                + Add Job
              </button>
            </div>
          </header>

          <div className="flex gap-1 border-b border-slate-800 bg-surface px-3 py-2 md:hidden">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`rounded px-2.5 py-1 text-xs font-medium ${
                  activeNav === item.id ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
            {activeNav === 'home' && (
              <DashboardView
                queueData={queueData}
                dispatches={dispatches}
                onOpenJobs={handleOpenJobs}
                onOpenIngest={() => setActiveNav('ingest')}
              />
            )}

            {activeNav === 'ingest' && (
              <IngestView
                token={token}
                onImported={loadQueue}
                onGoToJobs={() => handleOpenJobs('saved')}
              />
            )}

            {activeNav === 'jobs' && (
              <JobsView
                key={jobsInitialStage}
                token={token}
                queueData={queueData}
                searchQuery={searchQuery}
                initialStageFilter={jobsInitialStage}
                onRefresh={loadQueue}
                onOpenIngest={() => setActiveNav('ingest')}
                loading={queueLoading}
                error={queueError}
              />
            )}

            {activeNav === 'documents' && (
              <DocumentsView
                token={token}
                queueData={queueData}
                dispatches={dispatches}
                dispatchFilter={dispatchFilter}
                onDispatchFilterChange={setDispatchFilter}
                onRefreshDispatches={loadDispatches}
                dispatchLoading={dispatchLoading}
                dispatchError={dispatchError}
              />
            )}

            {activeNav === 'toolkit' && (
              <ToolkitView
                token={token}
                feedbackItems={feedbackItems}
                onSubmitFeedback={handleSubmitFeedback}
                feedbackLoading={feedbackLoading}
                feedbackError={feedbackError}
              />
            )}
          </main>
        </div>

        <SystemStatusDrawer
          open={statusOpen}
          onClose={() => setStatusOpen(false)}
          health={health}
          healthError={healthError}
          onRefresh={loadHealth}
        />
      </div>
    </ErrorBoundary>
  );
}