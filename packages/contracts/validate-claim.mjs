// Proposed boundary validator, not a replacement for CKD policy enforcement.
export const allowed = Object.freeze({
  review_stage: ['DISCOVERED','CANDIDATE','NEEDS_EVIDENCE','UNDER_REVIEW','DECIDED'],
  evidence_status: ['VERIFIED','SUPPORTED','PARTIALLY_SUPPORTED','UNVERIFIED','CONFLICTED','PROHIBITED','NEEDS_REVIEW','SUPERSEDED'],
  owner_decision: ['PENDING','APPROVED','REJECTED','REVOKED'],
  record_status: ['PROPOSED','CANONICAL','SUPERSEDED','DELETION_PENDING','DELETED'],
  confidentiality: ['public_safe','private','restricted']
});
export function validateClaimView(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  for (const [field,values] of Object.entries(allowed)) {
    if (!values.includes(c[field])) return false;
  }
  for (const f of ['claim_id','policy_version','owner_level','maximum_claim_strength']) {
    if (typeof c[f] !== 'string' || !c[f].trim()) return false;
  }
  if (!Array.isArray(c.source_refs) || !c.source_refs.length ||
      !c.source_refs.every(x => typeof x === 'string' && x.trim())) return false;
  if (c.owner_decision === 'APPROVED') {
    if (c.review_stage !== 'DECIDED' || c.record_status !== 'CANONICAL' ||
      typeof c.reviewed_by !== 'string' || !c.reviewed_by.trim() ||
      typeof c.reviewed_at !== 'string' || !Number.isFinite(Date.parse(c.reviewed_at))) return false;
  }
  return true;
}
export function eligibleForProposedUse(c, {authorized = false, humanOutputApproved = false} = {}) {
  if (!validateClaimView(c) || !authorized || !humanOutputApproved) return false;
  if (c.owner_decision !== 'APPROVED' || c.record_status !== 'CANONICAL' ||
      c.review_stage !== 'DECIDED' || !['VERIFIED','SUPPORTED'].includes(c.evidence_status) ||
      c.confidentiality !== 'public_safe') return false;
  return true;
}
