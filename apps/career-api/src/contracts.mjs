import { createHash } from 'node:crypto';

export const HUMAN_SUBMIT_REQUIRED = true;

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const SHA256_RE = /^[0-9a-f]{64}$/;

export const ARTIFACT_TYPES = Object.freeze([
  'RESUME',
  'CV',
  'COVER_LETTER',
  'AUDIT',
  'APPLICATION_ANSWERS',
  'INTERVIEW',
  'STAR',
  'PROFILE',
  'OTHER'
]);

export const QUEUE_STATES = Object.freeze([
  'discovered',
  'audited',
  'queued_for_apply',
  'target_company_learning',
  'apply_prepped',
  'submitted',
  'interview',
  'skipped'
]);

export const DISPATCH_STATUSES = Object.freeze([
  'QUEUED',
  'COMPILING',
  'VALIDATED',
  'DISPATCHED',
  'FAILED'
]);

export function isNonEmptyString(value, maxLen = 500) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;
}

export function isUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

export function sha256Text(value) {
  return createHash('sha256').update(Buffer.from(value, 'utf8')).digest('hex');
}

export function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Mirrors packages/contracts/validate-claim.mjs eligibility rules for PostgreSQL app.claim rows.
 * Only approved + public_safe claims are eligible for external career artifact use.
 */
export function isClaimEligibleForArtifact(claim) {
  if (!claim || typeof claim !== 'object') return false;
  return claim.review_status === 'approved' && claim.confidentiality_level === 'public_safe';
}
