const $=id=>document.getElementById(id);
// 실습 API 호출: 서버 없이 core/api.js(실습 모형)를 이 페이지 안에서 직접 실행한다.
// 실습 상태는 이 탭의 메모리에만 있으며, 새로고침하면 처음으로 돌아간다.
let _core=null;
async function api(method,path,body){
  const {handle}=await(_core||(_core=import('./core/api.js')));
  const payload=JSON.parse(JSON.stringify(body||{}));            // 호출자 객체와 분리(값 복사)
  return JSON.parse(JSON.stringify(await handle(method,path,payload)));   // 모형 내부 상태와 분리
}
function toast(msg){let t=$('toast');if(!t){t=document.createElement('div');t.id='toast';t.setAttribute('role','alert');t.style.cssText='position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:#dc2626;color:#fff;padding:8px 16px;border-radius:8px;z-index:60;max-width:90vw';document.body.appendChild(t)}
  t.textContent=msg;t.style.display='block';clearTimeout(t._h);t._h=setTimeout(()=>t.style.display='none',5000)}
const fmt=n=>n==null?'–':(+n).toLocaleString('ko-KR');
const won=m=>(m/1e6).toFixed(2)+' 원(×10⁶ micros 환산)';
function kpi(label,val,cls){return `<div class="kpi"><small>${label}</small><b class="${cls||''}">${val}</b></div>`}
