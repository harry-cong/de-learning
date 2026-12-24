const $=id=>document.getElementById(id);
// 실습 API 호출. 브라우저로 옮긴 실습은 core/api.js를 이 페이지 안에서 직접 실행하고(서버 불필요),
// 아직 옮기지 않은 실습만 로컬 서버(/api/*)로 보낸다.
const IN_BROWSER=/^\/api\/(e|k|s)\//;   // 2a단계: 실습 1~3
let _core=null;
async function api(method,path,body){
  const payload=JSON.parse(JSON.stringify(body||{}));   // 서버 호출과 같은 의미(값 복사)를 유지
  if(IN_BROWSER.test(path)){
    const {handle}=await(_core||(_core=import('./core/api.js')));
    return JSON.parse(JSON.stringify(await handle(method,path,payload)));
  }
  let r;
  try{r=await fetch(path,{method,headers:{'Content-Type':'application/json'},body:method==='POST'?JSON.stringify(payload):undefined})}
  catch{throw new Error('실습 서버에 연결할 수 없습니다')}
  if(!(r.headers.get('content-type')||'').includes('application/json'))
    throw new Error('이 실습은 아직 공개 사이트에서 동작하지 않습니다. 로컬 서버(node server.js)에서 실행하세요.');
  const j=await r.json();if(!r.ok)throw new Error(j.error||r.statusText);return j}
function toast(msg){let t=$('toast');if(!t){t=document.createElement('div');t.id='toast';t.setAttribute('role','alert');t.style.cssText='position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:#dc2626;color:#fff;padding:8px 16px;border-radius:8px;z-index:60;max-width:90vw';document.body.appendChild(t)}
  t.textContent=msg;t.style.display='block';clearTimeout(t._h);t._h=setTimeout(()=>t.style.display='none',5000)}
const fmt=n=>n==null?'–':(+n).toLocaleString('ko-KR');
const won=m=>(m/1e6).toFixed(2)+' 원(×10⁶ micros 환산)';
function kpi(label,val,cls){return `<div class="kpi"><small>${label}</small><b class="${cls||''}">${val}</b></div>`}
