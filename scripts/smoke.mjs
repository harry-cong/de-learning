// 헤드리스 Chrome 스모크 테스트 (외부 의존성 없음, Node 20+ / Chrome 필요).
// 실행: ./scripts/build-site.sh && node scripts/smoke.mjs        (Chrome 경로: CHROME=/path/to/chrome)
// _site/를 GitHub Pages와 같은 하위 경로(/de-learning/)로 띄우고, 각 페이지·실습 시나리오(?s=)를 실제로 실행해
//  ① 콘솔 메시지 0건(CSP 위반·JS 오류 포함) ② 오류 토스트 없음 ③ 기대한 결과 문구/값이 화면에 있는지 확인한다.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';

const SITE=path.join(path.dirname(new URL(import.meta.url).pathname),'..','_site');
const CHROME=process.env.CHROME||'google-chrome';
const PREFIX='/de-learning/';
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};

const nonEmpty=id=>new RegExp(`id="${id}"[^>]*>\\s*<?[^<\\s]`);   // 렌더 후 내용이 채워진 요소
const atLeast=(re,n)=>({test:s=>(s.match(re)||[]).length>=n,toString:()=>`${re} ≥ ${n}개`});
const DOCS=['index','m1-event-model','m2-kafka','m3-stream','m4-storage','m5-batch','m6-ads','m7-ops','gcp','tools'];
const CASES=[
  ...DOCS.map(d=>[`${d}.html`,[/<nav class="top"/,atLeast(/class="term"/g,d==='index'?3:50)]]),
  ['glossary.html',[atLeast(/class="card"/g,150)]],
  ['lab/',[atLeast(/class="card"/g,8)]],
  ['lab/lab1.html?s=1',['이중 과금']],['lab/lab1.html?s=2',['placement는 impression에만']],
  ['lab/lab1.html?s=3',['25%가 request_id']],['lab/lab1.html?s=4',['비정규화']],
  ['lab/lab2.html?s=hot',['트래픽의 60%']],['lab/lab2.html?s=crash',['커밋 전에 c1이 크래시',/중복 과금<\/small><b class="bad">[1-9]/]],
  ['lab/lab2.html?s=fix',['중복 과금이 0']],['lab/lab2.html?s=replay',['되감아']],
  ['lab/lab3.html?s=1',['side output']],['lab/lab3.html?s=2',['allowed lateness 200초']],
  ['lab/lab3.html?s=3',['이중 집계']],['lab/lab3.html?s=4',['upsert(키 = 윈도우)']],
  ['lab/privacy.html?s=A',['80/80건']],['lab/privacy.html?s=B',[/2,000(<\/b>)?개/]],['lab/privacy.html?s=C',[/316<\/b>건/]],
  ['lab/privacy.html?s=D',['배치 후 0행']],['lab/privacy.html?s=E',['k=1']],
  ['lab/lab5.html?s=1',['16열 중 2열']],['lab/lab5.html?s=2',['dt=2026-12-04']],['lab/lab5.html?s=3',['row group']],
  ['lab/lab5.html?s=4',['PK 인덱스']],['lab/lab5.html?s=5',['파일 400개']],
  ['lab/lab6.html?s=A',['1.5배']],['lab/lab6.html?s=B',['overwrite']],['lab/lab6.html?s=C',['두 배']],
  ['lab/lab6.html?s=D',['중복 제거']],['lab/lab6.html?s=E',['백필']],['lab/lab6.html?s=F',['최근 3일']],
  ...['1','2','3','4','5','fasync'].map(s=>[`lab/lab7.html?s=${s}`,[nonEmpty('pv'),nonEmpty('fv'),nonEmpty('av')]]),
  ['lab/lab8.html?s=1',['조용한 장애']],['lab/lab8.html?s=2',['alert fatigue']],['lab/lab8.html?s=3',['6개 장애를 모두']],
  ['lab/lab8.html?s=4',['backtest']],['lab/lab8.html?s=5',['Write-Audit-Publish']],
  // 조작된 딥링크: 오류 없이 무시되어야 함
  ['lab/privacy.html?s=__proto__',[/id="story"/]],['lab/lab2.html?s=x%22%5D%2Cbody%5Bx',[/id="story"/]],
];

// GitHub Pages처럼 서빙: /de-learning/ 하위, 디렉터리 → index.html, 확장자 없는 경로 → .html
const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x');
  if(!u.pathname.startsWith(PREFIX)){res.writeHead(404);return res.end()}
  let rel=decodeURIComponent(u.pathname.slice(PREFIX.length));
  if(rel===''||rel.endsWith('/'))rel+='index.html';else if(!path.extname(rel))rel+='.html';
  const f=path.resolve(SITE,'.'+path.posix.normalize('/'+rel));
  if(!f.startsWith(SITE+path.sep)||!fs.existsSync(f)){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
});

function runChrome(url){
  return new Promise(resolve=>{
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'smoke-'));
    const p=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox','--no-first-run','--disable-extensions',
      `--user-data-dir=${dir}`,'--enable-logging=stderr','--v=0','--virtual-time-budget=10000','--dump-dom',url]);
    let out='',err='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);
    const t=setTimeout(()=>p.kill('SIGKILL'),60000);
    p.on('close',()=>{clearTimeout(t);fs.rmSync(dir,{recursive:true,force:true});resolve({out,err})});
    p.on('error',e=>{clearTimeout(t);resolve({out:'',err:'',spawnError:e.message})});
  });
}

async function runCase(base,[rel,expects]){
  const {out,err,spawnError}=await runChrome(base+rel),problems=[];
  if(spawnError)return [`Chrome 실행 실패: ${spawnError}`];
  if(!out.includes('</html>'))problems.push('DOM을 받지 못함(타임아웃 또는 크래시)');
  for(const line of err.split('\n').filter(l=>l.includes(':CONSOLE')))problems.push('콘솔: '+line.replace(/^.*?CONSOLE[^"]*"/,'').slice(0,160));
  const toast=out.match(/id="toast"[^>]*style="[^"]*display: block[^"]*"[^>]*>([^<]*)/);
  if(toast)problems.push('오류 토스트: '+toast[1]);
  for(const e of expects){const ok=typeof e==='string'?out.includes(e):e.test(out);if(!ok)problems.push('기대값 없음: '+e)}
  return problems;
}

await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}${PREFIX}`;
const CONCURRENCY=+process.env.SMOKE_CONCURRENCY||3;
let next=0,failed=0;const t0=Date.now();
await Promise.all(Array.from({length:CONCURRENCY},async()=>{
  while(next<CASES.length){
    const c=CASES[next++],problems=await runCase(base,c);
    if(problems.length){failed++;console.error(`✗ ${c[0]}\n    `+problems.join('\n    '))}else console.log(`✓ ${c[0]}`);
  }
}));
server.close();
console.log(`\n스모크 테스트: ${CASES.length-failed}/${CASES.length} 통과 (${((Date.now()-t0)/1000).toFixed(0)}초)`);
process.exit(failed?1:0);
