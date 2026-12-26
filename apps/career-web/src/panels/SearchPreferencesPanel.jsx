import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Badge, PanelHeader, StatusBanner } from '../components/ui.jsx';

const PORTAL_OPTIONS = [
  'workday',
  'greenhouse',
  'lever',
  'ashby',
  'linkedin',
  'indeed',
  'monster'
];

const PORTAL_HINTS = ['workday', 'greenhouse', 'lever', 'ashby', 'icims', 'other'];

const EMPTY_FORM = {
  remote_enabled: true,
  remote_regions: 'US-Nationwide',
  hybrid_enabled: true,
  onsite_enabled: false,
  home_city: '',
  home_state: '',
  home_postal_code: '',
  home_country: 'US',
  max_commute_minutes: 60,
  max_radius_miles: 50,
  allowed_states: '',
  target_titles: '',
  required_keywords: '',
  excluded_keywords: '',
  excluded_companies: '',
  min_salary_remote: '',
  min_salary_hybrid: '',
  min_salary_onsite: '',
  min_fit_score: 65,
  enabled_portals: ['workday', 'greenhouse', 'lever', 'ashby', 'linkedin', 'indeed'],
  schedule_enabled: true,
  schedule_cron: '0 8 * * *',
  schedule_timezone: 'America/New_York'
};

function listToText(arr) {
  return Array.isArray(arr) ? arr.join(', ') : '';
}

function textToList(str) {
  if (typeof str !== 'string') return [];
  return str
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function toNullableInt(val) {
  if (val === '' || val === null || val === undefined) return null;
  const parsed = Number.parseInt(String(val), 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function profileToForm(profile) {
  return {
    remote_enabled: Boolean(profile.remote_enabled),
    remote_regions: listToText(profile.remote_regions),
    hybrid_enabled: Boolean(profile.hybrid_enabled),
    onsite_enabled: Boolean(profile.onsite_enabled),
    home_city: profile.home_city ?? '',
    home_state: profile.home_state ?? '',
    home_postal_code: profile.home_postal_code ?? '',
    home_country: profile.home_country ?? 'US',
    max_commute_minutes: profile.max_commute_minutes ?? 60,
    max_radius_miles: profile.max_radius_miles ?? 50,
    allowed_states: listToText(profile.allowed_states),
    target_titles: listToText(profile.target_titles),
    required_keywords: listToText(profile.required_keywords),
    excluded_keywords: listToText(profile.excluded_keywords),
    excluded_companies: listToText(profile.excluded_companies),
    min_salary_remote: profile.min_salary_remote ?? '',
    min_salary_hybrid: profile.min_salary_hybrid ?? '',
    min_salary_onsite: profile.min_salary_onsite ?? '',
    min_fit_score: profile.min_fit_score ?? 65,
    enabled_portals: Array.isArray(profile.enabled_portals)
      ? profile.enabled_portals
      : [...EMPTY_FORM.enabled_portals],
    schedule_enabled: Boolean(profile.schedule_enabled),
    schedule_cron: profile.schedule_cron ?? '0 8 * * *',
    schedule_timezone: profile.schedule_timezone ?? 'America/New_York'
  };
}

function formToPayload(form) {
  return {
    remote_enabled: form.remote_enabled,
    remote_regions: textToList(form.remote_regions),
    hybrid_enabled: form.hybrid_enabled,
    onsite_enabled: form.onsite_enabled,
    home_city: form.home_city.trim() || null,
    home_state: form.home_state.trim() || null,
    home_postal_code: form.home_postal_code.trim() || null,
    home_country: form.home_country.trim() || 'US',
    max_commute_minutes: Number.parseInt(String(form.max_commute_minutes), 10) || 60,
    max_radius_miles: Number.parseInt(String(form.max_radius_miles), 10) || 50,
    allowed_states: textToList(form.allowed_states),
    target_titles: textToList(form.target_titles),
    required_keywords: textToList(form.required_keywords),
    excluded_keywords: textToList(form.excluded_keywords),
    excluded_companies: textToList(form.excluded_companies),
    min_salary_remote: toNullableInt(form.min_salary_remote),
    min_salary_hybrid: toNullableInt(form.min_salary_hybrid),
    min_salary_onsite: toNullableInt(form.min_salary_onsite),
    min_fit_score: Number.parseInt(String(form.min_fit_score), 10) || 0,
    enabled_portals: form.enabled_portals,
    schedule_enabled: form.schedule_enabled,
    schedule_cron: form.schedule_cron.trim() || '0 8 * * *',
    schedule_timezone: form.schedule_timezone.trim() || 'America/New_York',
    human_submit_required: true
  };
}

const INPUT_CLASS =
  'mt-1 w-full rounded-md border border-[#1E293B] bg-[#090D16] px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#10B981] focus:outline-none';

const CARD_CLASS = 'rounded-lg border border-[#1E293B] bg-[#111827] p-4 space-y-4';

export function SearchPreferencesPanel({ token }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [watchlist, setWatchlist] = useState([]);
  const [isDefault, setIsDefault] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewQueries, setPreviewQueries] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [newWatch, setNewWatch] = useState({
    display_name: '',
    careers_url: '',
    portal_hint: 'greenhouse',
    routing_mode: 'target_company_learning'
  });
  const [watchBusy, setWatchBusy] = useState(false);

  const loadPreferences = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.getSearchPreferences(token);
      setForm(profileToForm(data.profile ?? EMPTY_FORM));
      setWatchlist(data.watchlist ?? []);
      setIsDefault(Boolean(data.is_default));
    } catch (err) {
      setError(err.message || 'Failed to load search preferences.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function togglePortal(portal) {
    setForm((prev) => {
      const exists = prev.enabled_portals.includes(portal);
      const next = exists
        ? prev.enabled_portals.filter((p) => p !== portal)
        : [...prev.enabled_portals, portal];
      return { ...prev, enabled_portals: next };
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = formToPayload(form);
      const data = await api.saveSearchPreferences(token, payload);
      setForm(profileToForm(data.profile));
      setIsDefault(false);
      setSuccess('Search preferences saved and broadcast to discovery workers.');
    } catch (err) {
      setError(err.message || 'Unable to save search preferences.');
    } finally {
      setSaving(false);
    }
  }

  async function handlePreview() {
    setPreviewLoading(true);
    setError('');
    try {
      const payload = formToPayload(form);
      const data = await api.previewSearchQueries(token, payload);
      setPreviewQueries(data.queries ?? []);
    } catch (err) {
      setError(err.message || 'Failed to preview SearXNG queries.');
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleAddWatchlist(e) {
    e.preventDefault();
    if (!newWatch.display_name.trim()) return;
    setWatchBusy(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.upsertWatchlistItem(token, {
        display_name: newWatch.display_name.trim(),
        careers_url: newWatch.careers_url.trim() || null,
        portal_hint: newWatch.portal_hint || null,
        routing_mode: newWatch.routing_mode,
        enabled: true
      });
      setWatchlist((prev) => {
        const filtered = prev.filter((item) => item.company_key !== res.item.company_key);
        return [...filtered, res.item].sort((a, b) => a.display_name.localeCompare(b.display_name));
      });
      setNewWatch({
        display_name: '',
        careers_url: '',
        portal_hint: 'greenhouse',
        routing_mode: 'target_company_learning'
      });
      setSuccess(`Added ${res.item.display_name} to watchlist.`);
    } catch (err) {
      setError(err.message || 'Failed to save watchlist entry.');
    } finally {
      setWatchBusy(false);
    }
  }

  async function handleRemoveWatchlist(companyKey) {
    setWatchBusy(true);
    setError('');
    setSuccess('');
    try {
      await api.deleteWatchlistItem(token, companyKey);
      setWatchlist((prev) => prev.filter((item) => item.company_key !== companyKey));
      setSuccess(`Removed ${companyKey} from watchlist.`);
    } catch (err) {
      setError(err.message || 'Failed to remove watchlist entry.');
    } finally {
      setWatchBusy(false);
    }
  }

  const showGeography = form.hybrid_enabled || form.onsite_enabled;

  return (
    <div className="space-y-4 rounded-xl bg-[#090D16] p-1">
      <PanelHeader
        title="Automated Search Preferences"
        subtitle="Tenant-scoped discovery rules, target company watchlist, and dry-run SearXNG query preview."
      >
        <Badge
          tone="warn"
          dot
          pill
          className="border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]"
        >
          GR-04 Human Gate Active
        </Badge>
        {isDefault && (
          <Badge tone="neutral" pill>
            Default Profile
          </Badge>
        )}
      </PanelHeader>

      <StatusBanner tone="danger">{error}</StatusBanner>
      <StatusBanner tone="ok">{success}</StatusBanner>

      {loading && (
        <p className="font-mono text-xs text-slate-400">Loading tenant search preferences...</p>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        {/* Section 1: Work Modes & Geography */}
        <section className={CARD_CLASS}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">1. Work Modes & Geography</h3>
              <p className="text-xs text-slate-400">
                Select eligible work arrangements and commute boundaries.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {[
              { key: 'remote_enabled', label: 'Remote' },
              { key: 'hybrid_enabled', label: 'Hybrid' },
              { key: 'onsite_enabled', label: 'Local / Onsite' }
            ].map(({ key, label }) => {
              const active = form[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => updateField(key, !active)}
                  aria-pressed={active}
                  className={`rounded-md border px-3.5 py-1.5 font-mono text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#10B981]'
                      : 'border-[#1E293B] bg-[#090D16] text-slate-400 hover:border-slate-600'
                  }`}
                >
                  {active ? '✓ ' : ''}
                  {label}
                </button>
              );
            })}
          </div>

          {form.remote_enabled && (
            <div>
              <label className="block font-mono text-[11px] uppercase text-slate-400">
                Remote Regions (comma-separated)
              </label>
              <input
                type="text"
                value={form.remote_regions}
                onChange={(e) => updateField('remote_regions', e.target.value)}
                placeholder="US-Nationwide, North America"
                className={INPUT_CLASS}
              />
            </div>
          )}

          {showGeography && (
            <div className="grid grid-cols-1 gap-3 border-t border-[#1E293B] pt-3 sm:grid-cols-3">
              <div>
                <label className="block font-mono text-[11px] uppercase text-slate-400">
                  Home City
                </label>
                <input
                  type="text"
                  value={form.home_city}
                  onChange={(e) => updateField('home_city', e.target.value)}
                  placeholder="Austin"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase text-slate-400">
                  State
                </label>
                <input
                  type="text"
                  value={form.home_state}
                  onChange={(e) => updateField('home_state', e.target.value)}
                  placeholder="TX"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase text-slate-400">
                  Postal Code (ZIP)
                </label>
                <input
                  type="text"
                  value={form.home_postal_code}
                  onChange={(e) => updateField('home_postal_code', e.target.value)}
                  placeholder="78701"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase text-slate-400">
                  Max Commute (min, 10–180)
                </label>
                <input
                  type="number"
                  min={10}
                  max={180}
                  value={form.max_commute_minutes}
                  onChange={(e) => updateField('max_commute_minutes', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase text-slate-400">
                  Max Radius (miles, 5–150)
                </label>
                <input
                  type="number"
                  min={5}
                  max={150}
                  value={form.max_radius_miles}
                  onChange={(e) => updateField('max_radius_miles', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase text-slate-400">
                  Allowed States (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.allowed_states}
                  onChange={(e) => updateField('allowed_states', e.target.value)}
                  placeholder="TX, CO"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}
        </section>

        {/* Section 2: Roles, Compensation & Dealbreakers */}
        <section className={CARD_CLASS}>
          <div className="border-b border-[#1E293B] pb-2">
            <h3 className="text-sm font-semibold text-slate-100">
              2. Roles, Compensation & Dealbreakers
            </h3>
            <p className="text-xs text-slate-400">
              Define target titles, required/excluded terms, salary floors, and minimum fit score.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="block font-mono text-[11px] uppercase text-slate-400">
                Target Titles (required, comma-separated)
              </label>
              <input
                type="text"
                required
                value={form.target_titles}
                onChange={(e) => updateField('target_titles', e.target.value)}
                placeholder="Staff Software Engineer, Platform Engineer"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-slate-400">
                Required Keywords (comma-separated)
              </label>
              <input
                type="text"
                value={form.required_keywords}
                onChange={(e) => updateField('required_keywords', e.target.value)}
                placeholder="PostgreSQL, Kubernetes"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-slate-400">
                Excluded Keywords (comma-separated)
              </label>
              <input
                type="text"
                value={form.excluded_keywords}
                onChange={(e) => updateField('excluded_keywords', e.target.value)}
                placeholder="unpaid, clearance"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-slate-400">
                Excluded Companies (comma-separated)
              </label>
              <input
                type="text"
                value={form.excluded_companies}
                onChange={(e) => updateField('excluded_companies', e.target.value)}
                placeholder="ExampleCorp"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-[#1E293B] pt-3 sm:grid-cols-4">
            <div>
              <label className="block font-mono text-[11px] uppercase text-slate-400">
                Min Salary Remote ($)
              </label>
              <input
                type="number"
                min={0}
                value={form.min_salary_remote}
                onChange={(e) => updateField('min_salary_remote', e.target.value)}
                placeholder="160000"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-slate-400">
                Min Salary Hybrid ($)
              </label>
              <input
                type="number"
                min={0}
                value={form.min_salary_hybrid}
                onChange={(e) => updateField('min_salary_hybrid', e.target.value)}
                placeholder="150000"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-slate-400">
                Min Salary Onsite ($)
              </label>
              <input
                type="number"
                min={0}
                value={form.min_salary_onsite}
                onChange={(e) => updateField('min_salary_onsite', e.target.value)}
                placeholder="145000"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-slate-400">
                Min Fit Score (0–100)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.min_fit_score}
                onChange={(e) => updateField('min_fit_score', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </section>

        {/* Section 3: Discovery Portals & Watchlist */}
        <section className={CARD_CLASS}>
          <div className="border-b border-[#1E293B] pb-2">
            <h3 className="text-sm font-semibold text-slate-100">
              3. Discovery Portals & Watchlist
            </h3>
            <p className="text-xs text-slate-400">
              Choose enabled job boards and manage target company routing rules.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {PORTAL_OPTIONS.map((portal) => {
              const active = form.enabled_portals.includes(portal);
              return (
                <button
                  key={portal}
                  type="button"
                  onClick={() => togglePortal(portal)}
                  aria-pressed={active}
                  className={`rounded-full border px-3 py-1 font-mono text-[11px] uppercase transition-colors ${
                    active
                      ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#10B981]'
                      : 'border-[#1E293B] bg-[#090D16] text-slate-400 hover:border-slate-600'
                  }`}
                >
                  {portal}
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 4: Schedule & SearXNG Query Preview */}
        <section className={CARD_CLASS}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                4. Schedule & SearXNG Query Preview
              </h3>
              <p className="text-xs text-slate-400">
                Configure automated discovery cadence and dry-run generated queries without calling SearXNG.
              </p>
            </div>
            <Badge
              tone="warn"
              dot
              className="border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]"
            >
              human_submit_required: true (locked)
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => updateField('schedule_enabled', !form.schedule_enabled)}
                aria-pressed={form.schedule_enabled}
                className={`w-full rounded-md border px-3 py-1.5 font-mono text-xs font-medium ${
                  form.schedule_enabled
                    ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#10B981]'
                    : 'border-[#1E293B] bg-[#090D16] text-slate-400'
                }`}
              >
                Schedule: {form.schedule_enabled ? 'Enabled' : 'Paused'}
              </button>
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-slate-400">
                Cron Expression
              </label>
              <input
                type="text"
                value={form.schedule_cron}
                onChange={(e) => updateField('schedule_cron', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-slate-400">
                Timezone
              </label>
              <input
                type="text"
                value={form.schedule_timezone}
                onChange={(e) => updateField('schedule_timezone', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md border border-[#10B981]/60 bg-[#10B981]/20 px-4 py-2 font-mono text-xs font-medium text-[#10B981] hover:bg-[#10B981]/30 disabled:opacity-40"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
            <button
              type="button"
              onClick={handlePreview}
              disabled={previewLoading}
              className="rounded-md border border-[#1E293B] bg-[#090D16] px-4 py-2 font-mono text-xs font-medium text-slate-200 hover:border-[#10B981]/50 disabled:opacity-40"
            >
              {previewLoading ? 'Generating...' : 'Preview SearXNG Queries'}
            </button>
          </div>

          {previewQueries !== null && (
            <div className="space-y-2 rounded-md border border-[#1E293B] bg-[#090D16] p-3">
              <p className="font-mono text-[11px] uppercase text-slate-400">
                Dry-Run Queries ({previewQueries.length})
              </p>
              {previewQueries.length === 0 ? (
                <p className="font-mono text-xs text-slate-500">
                  No queries generated. Enable a work mode or add a watchlist company.
                </p>
              ) : (
                <ul className="space-y-2">
                  {previewQueries.map((q, idx) => (
                    <li
                      key={`${q.mode}-${idx}`}
                      className="rounded border border-[#1E293B] bg-[#111827] p-2 font-mono text-[11px]"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={q.mode === 'watchlist' ? 'warn' : 'ok'}>{q.mode}</Badge>
                        {q.display_name && <span className="text-slate-200">{q.display_name}</span>}
                        {q.title && <span className="text-slate-300">{q.title}</span>}
                        {q.routing_mode && (
                          <span className="text-slate-500">({q.routing_mode})</span>
                        )}
                      </div>
                      <p className="mt-1 break-all text-slate-300">{q.query}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </form>

      {/* Inline Watchlist Management (separate form so adding doesn't trigger profile save) */}
      <section className={CARD_CLASS}>
        <div className="border-b border-[#1E293B] pb-2">
          <h3 className="text-sm font-semibold text-slate-100">Company Watchlist</h3>
          <p className="text-xs text-slate-400">
            Route discovered roles directly to the audit queue or target company learning track.
          </p>
        </div>

        <form onSubmit={handleAddWatchlist} className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <div className="sm:col-span-2">
            <label className="block font-mono text-[11px] uppercase text-slate-400">
              Company Name
            </label>
            <input
              type="text"
              required
              value={newWatch.display_name}
              onChange={(e) => setNewWatch((p) => ({ ...p, display_name: e.target.value }))}
              placeholder="Acme Systems"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block font-mono text-[11px] uppercase text-slate-400">
              Portal Hint
            </label>
            <select
              value={newWatch.portal_hint}
              onChange={(e) => setNewWatch((p) => ({ ...p, portal_hint: e.target.value }))}
              className={INPUT_CLASS}
            >
              {PORTAL_HINTS.map((hint) => (
                <option key={hint} value={hint}>
                  {hint}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-mono text-[11px] uppercase text-slate-400">
              Routing Mode
            </label>
            <select
              value={newWatch.routing_mode}
              onChange={(e) => setNewWatch((p) => ({ ...p, routing_mode: e.target.value }))}
              className={INPUT_CLASS}
            >
              <option value="target_company_learning">target_company_learning</option>
              <option value="audit_queue">audit_queue</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={watchBusy || !newWatch.display_name.trim()}
              className="w-full rounded-md border border-[#10B981]/60 bg-[#10B981]/20 px-3 py-1.5 font-mono text-xs font-medium text-[#10B981] hover:bg-[#10B981]/30 disabled:opacity-40"
            >
              + Add
            </button>
          </div>
        </form>

        <div className="space-y-2">
          {watchlist.length === 0 ? (
            <p className="font-mono text-xs text-slate-500">
              No watchlist companies configured for this tenant yet.
            </p>
          ) : (
            watchlist.map((item) => (
              <div
                key={item.company_key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#1E293B] bg-[#090D16] px-3 py-2"
              >
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                  <span className="font-semibold text-slate-100">{item.display_name}</span>
                  <span className="text-slate-500">({item.company_key})</span>
                  {item.portal_hint && <Badge tone="neutral">{item.portal_hint}</Badge>}
                  <Badge tone={item.routing_mode === 'audit_queue' ? 'ok' : 'info'}>
                    {item.routing_mode}
                  </Badge>
                </div>
                <button
                  type="button"
                  disabled={watchBusy}
                  onClick={() => handleRemoveWatchlist(item.company_key)}
                  className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 font-mono text-[11px] text-rose-300 hover:bg-rose-500/20 disabled:opacity-40"
                >
                  Remove
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
