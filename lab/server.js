// 로컬 개발 서버: 외부 의존성 없음. 실행: node server.js  (기본 http://localhost:3000)
// 공개 사이트(GitHub Pages)와 같은 URL 구조로 서빙한다.
//   /            → ../docs   (학습 문서)
//   /lab/        → public    (실습 화면)
//   /lab/core/   → core      (실습 모형 ES 모듈: 브라우저가 직접 불러와 실행)
//   /api/*       → core/api.js (서버 실행 경로. 실습 화면이 브라우저 실행으로 옮겨 가는 동안 유지)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {handle} from './core/api.js';

const DIR=path.dirname(fileURLToPath(import.meta.url));
const PORT=+process.env.PORT||3000,HOST=process.env.HOST||'127.0.0.1';
const MOUNTS=[['/lab/core/',path.join(DIR,'core')],['/lab/',path.join(DIR,'public')],['/',path.join(DIR,'..','docs')]];
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json; charset=utf-8'};
const BASE_HEADERS={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store'};

function send(res,code,body,type,extra){res.writeHead(code,{...BASE_HEADERS,'Content-Type':type||'application/json; charset=utf-8',...extra});res.end(body)}
function serveFile(res,base,rel){
  const f=path.resolve(base,'.'+path.posix.normalize('/'+rel));
  if(f!==base&&!f.startsWith(base+path.sep))return send(res,403,'forbidden','text/plain; charset=utf-8');
  const type=MIME[path.extname(f)];
  if(!type)return send(res,404,'not found','text/plain; charset=utf-8');   // 알려진 형식만 서빙
  fs.readFile(f,(e,d)=>e?send(res,404,'not found','text/plain; charset=utf-8'):send(res,200,d,type));
}

http.createServer((req,res)=>{
  let url;try{url=new URL(req.url,'http://x')}catch{return send(res,400,'bad request','text/plain; charset=utf-8')}
  const p=url.pathname;
  if(p.startsWith('/api/')){
    if(req.method!=='GET'&&req.method!=='POST')return send(res,405,JSON.stringify({error:'method not allowed'}));
    let buf='';req.setEncoding('utf8');
    req.on('data',c=>{buf+=c;if(buf.length>1e6){send(res,413,JSON.stringify({error:'too large'}));req.destroy()}});
    req.on('end',async()=>{
      try{const body=buf?JSON.parse(buf):{};send(res,200,JSON.stringify(await handle(req.method,p,body)))}
      catch(e){send(res,e.status||400,JSON.stringify({error:e.message}))}
    });
    return;
  }
  if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,'method not allowed','text/plain; charset=utf-8');
  if(p==='/lab')return send(res,301,'','text/plain',{Location:'/lab/'});
  const [prefix,base]=MOUNTS.find(([m])=>p.startsWith(m));
  let rel=decodeURIComponent(p.slice(prefix.length));
  if(rel===''||rel.endsWith('/'))rel+='index.html';
  else if(!path.extname(rel))rel+='.html';   // GitHub Pages처럼 /lab/lab1 → lab1.html
  serveFile(res,base,rel);
}).listen(PORT,HOST,()=>console.log(`로컬 서버 실행 중: http://localhost:${PORT}  (문서 /, 실습 /lab/ · Ctrl+C로 종료)`));
