// 내부 링크 검사 (외부 의존성 없음). 실행: ./scripts/build-site.sh && node scripts/check-links.mjs
// 배포될 _site/ 기준으로 href·src·import·data-lab이 실제 파일(과 #앵커)을 가리키는지 확인한다.
import fs from 'node:fs';
import path from 'node:path';

const SITE=path.join(path.dirname(new URL(import.meta.url).pathname),'..','_site');
if(!fs.existsSync(SITE)){console.error('_site/가 없습니다. 먼저 ./scripts/build-site.sh 실행');process.exit(1)}

const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const files=walk(SITE);
const idsCache=new Map();
const idsOf=f=>{if(!idsCache.has(f))idsCache.set(f,new Set([...fs.readFileSync(f,'utf8').matchAll(/\sid="([^"]+)"/g)].map(m=>m[1])));return idsCache.get(f)};

let errors=0,checked=0;
const fail=(from,msg)=>{errors++;console.error(`✗ ${path.relative(SITE,from)}: ${msg}`)};

function check(from,ref,kind){
  if(!ref||/^(https?:|mailto:|data:)/i.test(ref))return;          // 외부 링크는 검사하지 않음(외부 사이트 상태에 CI가 좌우되지 않게)
  if(ref.includes('${'))return;                                     // JS 템플릿 안의 동적 링크
  checked++;
  const [p,hash]=ref.split('#'),clean=p.split('?')[0];
  let target=clean?path.resolve(path.dirname(from),decodeURIComponent(clean)):from;
  if(!target.startsWith(SITE))return fail(from,`${kind} "${ref}" → 사이트 밖`);
  if(fs.existsSync(target)&&fs.statSync(target).isDirectory())target=path.join(target,'index.html');
  if(!fs.existsSync(target))return fail(from,`${kind} "${ref}" → 파일 없음`);
  if(hash&&target.endsWith('.html')&&!idsOf(target).has(decodeURIComponent(hash)))fail(from,`${kind} "${ref}" → #${hash} 앵커 없음`);
}

for(const f of files){
  const s=fs.readFileSync(f,'utf8');
  if(f.endsWith('.html')){
    for(const m of s.matchAll(/\s(href|src)="([^"]*)"/g))check(f,m[2],m[1]);
    // data-lab="lab5?s=5" → site.js가 lab/lab5.html?s=5로 바꾼다 (실습 페이지에서는 ./)
    const labBase=path.relative(SITE,path.dirname(f)).startsWith('lab')?'.':path.relative(path.dirname(f),path.join(SITE,'lab'))||'.';
    for(const m of s.matchAll(/\sdata-lab="([^"]*)"/g)){const [n,q]=m[1].split('?');check(f,`${labBase}/${n?n+'.html':''}${q?'?'+q:''}`,'data-lab')}
  }else if(f.endsWith('.js')){
    for(const m of s.matchAll(/(?:\bimport\s*\(|\bfrom\s+)\s*'(\.{1,2}\/[^']+)'/g))check(f,m[1],'import');
  }else if(f.endsWith('.css')){
    for(const m of s.matchAll(/url\(\s*['"]?([^'")#]+)['"]?\s*\)/g))check(f,m[1],'css url');
  }
}
// 실습 화면의 시나리오 딥링크(?s=)가 해당 페이지에 실제 버튼으로 있는지
for(const f of files.filter(f=>f.endsWith('.html')&&!path.relative(SITE,f).startsWith('lab'))){
  for(const m of fs.readFileSync(f,'utf8').matchAll(/\sdata-lab="(lab\d|privacy)\?s=([^"]+)"/g)){
    const page=path.join(SITE,'lab',m[1]+'.html'),html=fs.readFileSync(page,'utf8');checked++;
    const js=fs.existsSync(page.replace(/\.html$/,'.page.js'))?fs.readFileSync(page.replace(/\.html$/,'.page.js'),'utf8'):'';
    const ok=html.includes(`data-s="${m[2]}"`)||html.includes(`data-p="${m[2]}"`)||(m[2][0]==='f'&&js.includes("q[0]==='f'"));
    if(!ok)fail(f,`data-lab "${m[1]}?s=${m[2]}" → ${m[1]}.html에 해당 시나리오 버튼 없음`);
  }
}
console.log(errors?`링크 오류 ${errors}건 (검사 ${checked}개)`:`링크 검사 통과: ${checked}개 (${files.length}개 파일)`);
process.exit(errors?1:0);
