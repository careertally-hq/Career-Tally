// CT2 synthetic policy evaluator. NOT authentication or production authorization.
// Decisions must be supplied by a trusted, independently implemented boundary.
import {validateClaimView} from '../contracts/validate-claim.mjs';
const roles = new Set(['candidate','reviewer']);
export function authorizeSyntheticClaim({subject,claim,request,approval}={}) {
  const deny = reason => ({allow:false,reason});
  if (!subject || !claim || !request || !approval) return deny('MISSING_INPUT');
  if (!validateClaimView(claim)) return deny('INVALID_CLAIM');
  if (typeof subject.id !== 'string' || !subject.id ||
      typeof subject.tenant_id !== 'string' || !subject.tenant_id ||
      !roles.has(subject.role)) return deny('INVALID_SUBJECT');
  if (typeof claim.tenant_id !== 'string' || !claim.tenant_id ||
      typeof claim.owner_id !== 'string' || !claim.owner_id) return deny('MISSING_SCOPE');
  if (claim.tenant_id !== subject.tenant_id) return deny('CROSS_TENANT');
  if (subject.role === 'candidate' && claim.owner_id !== subject.id) return deny('NOT_OWNER');
  if (subject.role === 'reviewer' && !Array.isArray(subject.assigned_owner_ids) ||
      subject.role === 'reviewer' && !subject.assigned_owner_ids.includes(claim.owner_id))
    return deny('NOT_ASSIGNED');
  if (!['review','external_use'].includes(request.purpose)) return deny('UNKNOWN_PURPOSE');
  if (request.purpose === 'external_use') {
    if (subject.role !== 'candidate') return deny('EXTERNAL_ROLE');
    if (claim.confidentiality !== 'public_safe') return deny('PRIVATE_SOURCE');
    if (claim.owner_decision !== 'APPROVED' || claim.review_stage !== 'DECIDED' ||
      claim.record_status !== 'CANONICAL' ||
      !['VERIFIED','SUPPORTED'].includes(claim.evidence_status)) return deny('CLAIM_NOT_ELIGIBLE');
    if (!approval.exact_artifact_approved || typeof approval.artifact_sha256 !== 'string' ||
      !/^[0-9a-f]{64}$/.test(approval.artifact_sha256) ||
      approval.artifact_sha256 !== request.artifact_sha256 ||
      approval.policy_version !== claim.policy_version ||
      approval.owner_id !== claim.owner_id) return deny('APPROVAL_MISMATCH');
  }
  return {allow:true,reason:'SYNTHETIC_ALLOW'};
}
