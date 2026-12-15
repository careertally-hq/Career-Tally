import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCt4HttpHandler} from '../packages/service/ct4-http.mjs';
import {createCt4TestServer} from '../packages/service/ct4-http-server.mjs';
const claim={claim_id:'c',tenant_id:'t',owner_id:'u',review_stage:'DECIDED',evidence_status:'SUPPORTED',record_status:'CANONICAL',owner_decision:'APPROVED',confidentiality:'public_safe',policy_version:'p',source_refs:['synthetic'],owner_level:'SUPPORTED',maximum_claim_strength:'coordinated',reviewed_by:'fictional',reviewed_at:'2026-01-01T00:00:00Z'};
test('loopback transport enforces fixture auth, tenant scope and JSON checks',async()=>{
 const app=createCt4HttpHandler({sessions:[['s',{id:'u',tenant_id:'t'}],['other',{id:'v',tenant_id:'else'}]],claims:[['c',claim]]});
 const server=createCt4TestServer(app);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try {
  const base='http://127.0.0.1:'+server.address().port;
  const call=(path,token,init={})=>fetch(base+path,{...init,headers:{...(token?{authorization:'Bearer '+token}:{}),...(init.headers??{})}});
  assert.equal((await call('/v1/claims/c',null)).status,401);
  assert.equal((await call('/v1/claims/c','other')).status,404);
  const ok=await call('/v1/claims/c','s');assert.equal(ok.status,200);
  assert.deepEqual(Object.keys(await ok.json()).sort(),['candidate_status','id']);
  const broken=await call('/v1/artifacts/draft','s',{method:'POST',headers:{'content-type':'application/json'},body:'not-json'});
  assert.equal(broken.status,400);
  const tooLarge=await call('/v1/artifacts/draft','s',{method:'POST',body:'x'.repeat(9000)});
  assert.equal(tooLarge.status,413);
  const draft=await call('/v1/artifacts/draft','s',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({claim_id:'c',text:'synthetic draft'})});
  assert.equal(draft.status,201);
  const payload=await draft.json();
  assert.equal(payload.status,'DRAFT');
  assert.match(payload.artifact_sha256,/^[a-f0-9]{64}$/);
 } finally {await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));}
});
