// Disposable loopback HTTP transport for synthetic test fixtures only. Not production authentication.
import http from 'node:http';
export function createCt4TestServer(handler) {
  return http.createServer(async(req,res)=>{
    const reply=(status,payload)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(payload));};
    try {
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>8192){reply(413,{error:'BODY_TOO_LARGE'});return;}chunks.push(chunk);}
      let body;
      if(chunks.length){try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{reply(400,{error:'INVALID_JSON'});return;}}
      const url=new URL(req.url,'http://localhost');
      if(url.search){reply(400,{error:'QUERY_NOT_SUPPORTED'});return;}
      const token=req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7):null;
      const result=handler.handle({method:req.method,path:url.pathname,token,body});
      reply(result.status,result.body);
    } catch {reply(500,{error:'REQUEST_FAILURE'});}
  });
}
