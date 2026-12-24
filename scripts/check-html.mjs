// 보안 규칙 검사 (외부 의존성 없음). 실행: node scripts/check-html.mjs
// CSP(script-src 'self')가 실제로 지켜지도록, 규칙을 어기는 HTML이 배포되지 않게 막는다.
import fs from 'node:fs';
import path from 'node:path';

const ROOT=path.join(path.dirname(new URL(import.meta.url).pathname),'..');
const DIRS=['docs','lab/public'];
const CSP_RE=/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/;
const REQUIRED={'default-src':"'none'",'script-src':"'self'",'object-src':"'none'",'base-uri':"'none'",'form-action':"'none'"};

const rules=[
  ['인라인 <script> (src 없음)',/<script(?![^>]*\ssrc=)[^>]*>/i],
  ['인라인 이벤트 핸들러 속성 (on*=)',/<[a-z][^>]*\son[a-z]+\s*=/i],
  ['javascript: URL',/javascript:/i],
  ['외부 스크립트 (http/https)',/<script[^>]*\ssrc="(?:https?:)?\/\//i],
  ['외부 스타일시트 (http/https)',/<link[^>]*\shref="(?:https?:)?\/\//i],
  ['target=_blank에 rel=noopener 없음',/<a(?=[^>]*target="_blank")(?![^>]*rel="[^"]*noopener)[^>]*>/i],
];

let errors=0,files=0;
for(const d of DIRS){
  for(const name of fs.readdirSync(path.join(ROOT,d)).filter(n=>n.endsWith('.html')).sort()){
    const rel=path.join(d,name),html=fs.readFileSync(path.join(ROOT,rel),'utf8');files++;
    const fail=msg=>{errors++;console.error(`✗ ${rel}: ${msg}`)};
    const m=html.match(CSP_RE);
    if(!m)fail('CSP <meta>가 없습니다');
    else{
      const pol=Object.fromEntries(m[1].split(';').map(s=>s.trim().split(/\s+/)).filter(a=>a[0]).map(([k,...v])=>[k,v.join(' ')]));
      for(const [k,v] of Object.entries(REQUIRED))if(pol[k]!==v)fail(`CSP ${k}는 ${v} 이어야 합니다 (현재: ${pol[k]??'없음'})`);
      if(/'unsafe-(inline|eval)'/.test(pol['script-src']||''))fail('CSP script-src에 unsafe-* 금지');
      if(html.indexOf(m[0])>html.search(/<(script|link)\b/i))fail('CSP <meta>는 첫 <script>/<link>보다 앞에 있어야 합니다');
    }
    if(!/<meta name="referrer" content="no-referrer">/.test(html))fail('Referrer-Policy <meta>가 없습니다');
    for(const [msg,re] of rules)if(re.test(html))fail(msg);
  }
}
console.log(errors?`보안 규칙 위반 ${errors}건 (${files}개 파일)`:`보안 규칙 통과: ${files}개 HTML`);
process.exit(errors?1:0);
