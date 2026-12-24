// glossary.html 전용 스크립트 (CSP script-src 'self'를 위해 인라인에서 분리)
const L=document.getElementById('list'),q=document.getElementById('q');
function r(){const s=q.value.trim().toLowerCase();const groups={};
 GLOSSARY.filter(e=>!s||(e.t+e.d+e.a.join(' ')).toLowerCase().includes(s)).forEach(e=>(groups[e.g]=groups[e.g]||[]).push(e));
 L.innerHTML=Object.entries(groups).map(([g,a])=>`<h2>${g}</h2>`+a.map(e=>`<div class="card"><b>${e.t}</b><br>${e.d}</div>`).join('')).join('')||'<p class="mut">검색 결과 없음</p>'}
q.oninput=r;r();
