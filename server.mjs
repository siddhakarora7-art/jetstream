// Play locally: `node server.mjs`, then open http://localhost:5191
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const PORT=+process.env.PORT||5191,root=path.join(import.meta.dirname,'game');
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.json':'application/json','.woff2':'font/woff2','.jpg':'image/jpeg','.txt':'text/plain','.webmanifest':'application/manifest+json'};
http.createServer((q,r)=>{
  let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';
  const f=path.normalize(path.join(root,p));
  if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404);return r.end('not found')}
  r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});
  if(process.env.FAR&&p==='/index.html')return r.end(fs.readFileSync(f,'utf8').replace('data-far=""',`data-far="${process.env.FAR}"`)); // to try the online setup here
  fs.createReadStream(f).pipe(r);
}).listen(PORT,'127.0.0.1',()=>console.log('http://localhost:'+PORT));
