// Synthetic test-only HTTP handler, no listener or production auth.
import {createHash} from 'node:crypto';
const digest=v=>createHash('sha256').update(Buffer.from(JSON.stringify(v))).digest('hex');
export function createCt4HttpHandler({sessions=[],claims=[]}={}) {
 const identities=new Map(sessions), rows=new Map(claims), drafts=new Map(), approvals=new Map();
 const fail=(status,code)=>({status,body:{error:code}});
 return Object.freeze({handle({method,path,token,body}={}) {
  const principal=identities.get(token);
  if(!principal) return fail(401,'UNAUTHENTICATED');
  if(typeof path!=='string'||!['GET','POST'].includes(method)) return fail(400,'INVALID_REQUEST');
  if(method==='GET' && /^\/v1\/claims\/[a-z0-9-]+$/.test(path)) {
   const id=path.split('/').at(-1), c=rows.get(id);
   if(!c||c.tenant_id!==principal.tenant_id||c.owner_id!==principal.id) return fail(404,'NOT_FOUND');
   return {status:200,body:{id,candidate_status:c.evidence_status}};
  }
  if(method==='POST' && path==='/v1/artifacts/draft') {
   if(!body||typeof body!=='object'||Array.isArray(body)||typeof body.claim_id!=='string'||typeof body.text!=='string'||!body.text.trim()||body.text.length>5000) return fail(400,'INVALID_BODY');
   const c=rows.get(body.claim_id);
   if(!c||c.tenant_id!==principal.tenant_id||c.owner_id!==principal.id) return fail(404,'NOT_FOUND');
   if(c.owner_decision!=='APPROVED'||c.record_status!=='CANONICAL'||!['SUPPORTED','VERIFIED'].includes(c.evidence_status)||c.confidentiality!=='public_safe') return fail(403,'INELIGIBLE');
   const manifest={claim_id:body.claim_id,policy_version:c.policy_version,source_refs:c.source_refs};
   const bytes={text:body.text,manifest};
   const hash=digest(bytes);
   const id='draft-'+hash; drafts.set(id,{hash,principal_id:principal.id,tenant_id:principal.tenant_id,policy_version:c.policy_version});
   return {status:201,body:{id,status:'DRAFT',artifact_sha256:hash,manifest_sha256:digest(manifest)}};
  }
  if(method==='POST' && path==='/v1/artifacts/approve') {
   if(!body||typeof body.id!=='string'||typeof body.artifact_sha256!=='string') return fail(400,'INVALID_BODY');
   const draft=drafts.get(body.id);
   if(!draft||draft.principal_id!==principal.id||draft.tenant_id!==principal.tenant_id) return fail(404,'NOT_FOUND');
   if(draft.hash!==body.artifact_sha256) return fail(409,'ARTIFACT_CHANGED');
   approvals.set(body.id,{owner_id:principal.id,tenant_id:principal.tenant_id,hash:draft.hash,policy_version:draft.policy_version});
   return {status:200,body:{id:body.id,status:'SYNTHETIC_APPROVED'}};
  }
  if(method==='GET'&&/^\/v1\/artifacts\/draft-[a-f0-9]{64}\/approval$/.test(path)) {
   const id=path.split('/')[3], record=approvals.get(id);
   if(!record||record.tenant_id!==principal.tenant_id||record.owner_id!==principal.id) return fail(404,'NOT_FOUND');
   return {status:200,body:{status:'SYNTHETIC_APPROVED',artifact_sha256:record.hash}};
  }
  return fail(404,'NOT_FOUND');
 }});
}
