// CT4 non-networked synthetic service contract. Not a real API or authentication provider.
import {createHash} from 'node:crypto';
import {createSyntheticBoundary} from '../security/trusted-synthetic-boundary.mjs';
const sha256=b=>createHash('sha256').update(b).digest('hex');
const stable=b=>Buffer.from(JSON.stringify(b),'utf8');
export function createSyntheticCkdService({sessions=[],claims=[],approvals=[]}={}) {
  const sessionMap=new Map(sessions), claimMap=new Map(claims);
  const boundary=createSyntheticBoundary({sessions,claims,approvals});
  const deny=reason=>Object.freeze({ok:false,reason});
  return Object.freeze({
    resolve({session_token,claim_id}={}) {
      const principal=sessionMap.get(session_token);
      if (!principal) return deny('UNAUTHENTICATED');
      const claim=claimMap.get(claim_id);
      if (!claim) return deny('NOT_FOUND');
      const auth=boundary.evaluate({session_token,claim_id,purpose:'review'});
      if (!auth.allow) return deny('NOT_FOUND');
      // Minimal synthetic view; the source body is never returned.
      return {ok:true,claim:{claim_id:claim.claim_id,evidence_status:claim.evidence_status,record_status:claim.record_status}};
    },
    draft({session_token,claim_id,text}={}) {
      const principal=sessionMap.get(session_token);
      if (!principal) return deny('UNAUTHENTICATED');
      if (typeof text!=='string'||!text.trim()||text.length>5000) return deny('INVALID_DRAFT');
      const claim=claimMap.get(claim_id);
      if (!claim) return deny('NOT_FOUND');
      // This proposal is a synthetic draft, NEVER an approved external use.
      const auth=boundary.evaluate({session_token,claim_id,purpose:'review'});
      if (!auth.allow || claim.owner_decision!=='APPROVED'||claim.record_status!=='CANONICAL'
          ||!['VERIFIED','SUPPORTED'].includes(claim.evidence_status)
          ||claim.confidentiality!=='public_safe') return deny('INELIGIBLE');
      const payload=stable({text,claim_id,policy_version:claim.policy_version});
      const manifest=stable({claim_ids:[claim_id],source_refs:claim.source_refs,policy_version:claim.policy_version});
      return {ok:true,status:'DRAFT_NOT_APPROVED',artifact_bytes_sha256:sha256(payload),claim_manifest_sha256:sha256(manifest),byte_length:payload.length};
    }
  });
}
