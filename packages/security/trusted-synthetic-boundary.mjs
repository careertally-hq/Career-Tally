// CT2 in-memory trust-boundary demonstration, NOT production authentication.
// Callers may submit only a session token, claim ID, purpose and artifact digest.
// Trusted subject, claim and approval records are retrieved from closed-over fixtures.
import {authorizeSyntheticClaim} from './authorize-claim.mjs';
export function createSyntheticBoundary({sessions,claims,approvals}={}) {
  const ss=new Map(sessions??[]), cc=new Map(claims??[]), aa=new Map(approvals??[]);
  return Object.freeze({
    evaluate(input) {
      const deny=reason=>Object.freeze({allow:false,reason});
      if(!input || typeof input!=='object') return deny('INVALID_REQUEST');
      const {session_token,claim_id,purpose,artifact_sha256}=input;
      if(typeof session_token!=='string'||!session_token) return deny('UNAUTHENTICATED');
      const subject=ss.get(session_token);
      if(!subject) return deny('UNAUTHENTICATED');
      if(typeof claim_id!=='string'||!claim_id) return deny('UNKNOWN_CLAIM');
      const claim=cc.get(claim_id);
      if(!claim) return deny('UNKNOWN_CLAIM');
      if(!['review','external_use'].includes(purpose)) return deny('UNKNOWN_PURPOSE');
      const approval=aa.get(claim_id)??null;
      if(!approval) return deny('NO_TRUSTED_APPROVAL');
      // Never consume caller-provided subject, claim, policy or approval state.
      return Object.freeze(authorizeSyntheticClaim({subject,claim,request:{purpose,artifact_sha256},approval}));
    }
  });
}
