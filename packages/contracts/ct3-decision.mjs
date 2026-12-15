// Proposed CT3 contract-only decision validation: not a production authorization service.
import {validateClaimView} from './validate-claim.mjs';
const SHA=/^[a-f0-9]{64}$/;
export function validateCkdDecision(input) {
  if (!input || typeof input!=='object' || Array.isArray(input)) return {valid:false,reason:'INVALID_INPUT'};
  const {principal,claim,artifact,approval,purpose}=input;
  if (!principal || !claim || !artifact || !approval) return {valid:false,reason:'MISSING_RECORD'};
  if (!validateClaimView(claim)) return {valid:false,reason:'CLAIM_SCHEMA'};
  if (purpose!=='external_use') return {valid:false,reason:'PURPOSE'};
  if (typeof principal.id!=='string'||!principal.id||typeof principal.tenant_id!=='string'||!principal.tenant_id||principal.authenticated!==true) return {valid:false,reason:'PRINCIPAL'};
  if (principal.id!==claim.owner_id||principal.tenant_id!==claim.tenant_id) return {valid:false,reason:'OWNERSHIP'};
  if (claim.confidentiality!=='public_safe'||claim.owner_decision!=='APPROVED'||claim.review_stage!=='DECIDED'||claim.record_status!=='CANONICAL'||!['VERIFIED','SUPPORTED'].includes(claim.evidence_status)) return {valid:false,reason:'CLAIM_INELIGIBLE'};
  if (!SHA.test(artifact.bytes_sha256)||!SHA.test(artifact.manifest_sha256)||!SHA.test(artifact.snapshot_sha256)) return {valid:false,reason:'HASH_FORMAT'};
  if (artifact.tenant_id!==principal.tenant_id||artifact.owner_id!==principal.id||artifact.policy_version!==claim.policy_version) return {valid:false,reason:'ARTIFACT_SCOPE'};
  if (approval.owner_id!==principal.id||approval.artifact_bytes_sha256!==artifact.bytes_sha256||approval.manifest_sha256!==artifact.manifest_sha256||approval.snapshot_sha256!==artifact.snapshot_sha256||approval.policy_version!==claim.policy_version||approval.decision!=='APPROVED') return {valid:false,reason:'APPROVAL_MISMATCH'};
  return {valid:true,reason:'CONTRACT_MATCH_ONLY'};
}
