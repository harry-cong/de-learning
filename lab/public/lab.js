const $=id=>document.getElementById(id);
async function api(method,path,body){
  const r=await fetch(path,{method,headers:{'Content-Type':'application/json'},body:method==='POST'?JSON.stringify(body||{}):undefined});
  const j=await r.json();if(!r.ok)throw new Error(j.error||r.statusText);return j}
function toast(msg){let t=$('toast');if(!t){t=document.createElement('div');t.id='toast';t.style.cssText='position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:#dc2626;color:#fff;padding:8px 16px;border-radius:8px;z-index:60';document.body.appendChild(t)}
  t.textContent=msg;t.style.display='block';setTimeout(()=>t.style.display='none',3500)}
const fmt=n=>n==null?'–':(+n).toLocaleString('ko-KR');
const won=m=>(m/1e6).toFixed(2)+' 원(×10⁶ micros 환산)';
function kpi(label,val,cls){return `<div class="kpi"><small>${label}</small><b class="${cls||''}">${val}</b></div>`}
