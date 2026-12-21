#!/bin/sh
set -eu

API_UPSTREAM="${API_UPSTREAM:-http://career-api:8000}"
API_BASE_URL="${API_BASE_URL:-}"
APP_TITLE="${APP_TITLE:-Career Tally — Obsidian Telemetry}"
if [ -z "${FEATURE_FLAGS_JSON:-}" ]; then
  FEATURE_FLAGS_JSON='{}'
fi

export API_UPSTREAM
envsubst '${API_UPSTREAM}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf

escape_js() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

cat > /tmp/config.js <<EOF
window.__CAREER_TALLY_CONFIG__ = {
  apiBaseUrl: "$(escape_js "$API_BASE_URL")",
  appTitle: "$(escape_js "$APP_TITLE")",
  features: ${FEATURE_FLAGS_JSON}
};
EOF
