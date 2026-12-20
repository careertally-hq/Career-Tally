export function getRuntimeConfig() {
  const cfg = typeof window !== 'undefined' ? window.__CAREER_TALLY_CONFIG__ : undefined;
  const rawBase = typeof cfg?.apiBaseUrl === 'string' ? cfg.apiBaseUrl.trim() : '';
  return {
    apiBaseUrl: rawBase.replace(/\/+$/, ''),
    appTitle:
      typeof cfg?.appTitle === 'string' && cfg.appTitle.trim()
        ? cfg.appTitle.trim()
        : 'Career Tally — Obsidian Telemetry',
    features: cfg?.features && typeof cfg.features === 'object' ? cfg.features : {}
  };
}
