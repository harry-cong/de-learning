/* 공통: 상단 내비 + 용어 자동 주석(호버 툴팁). glossary.js 필요 */
(function(){
const G=window.GLOSSARY||[];
const NAV=[['index.html','홈'],['m1-event-model.html','1 이벤트'],['m2-kafka.html','2 Kafka'],['m3-stream.html','3 스트림'],['m4-storage.html','4 저장소'],['m5-batch.html','5 배치'],['m6-ads.html','6 광고'],['m7-ops.html','7 운영'],['gcp.html','GCP 아키텍처'],['tools.html','도구 사전'],['glossary.html','용어집']];
const base=(document.currentScript&&document.currentScript.dataset.base)||'';
// 실습 위치: 문서와 같은 사이트의 lab/ (GitHub Pages·로컬 서버 모두 /lab/).
// 파일을 더블클릭해 연 경우(file://)만 로컬 서버로 연결한다.
const labHost=document.currentScript&&document.currentScript.dataset.labhost;
const labUrl=labHost==='self'?'.':location.protocol==='file:'?'http://localhost:3000/lab':base+'lab';
window.LAB_URL=labUrl;
const labHref=l=>{const [name,q]=String(l||'').split('?');return labUrl+'/'+(name?name+'.html':'')+(q?'?'+q:'')};
document.addEventListener('DOMContentLoaded',()=>{
  // nav
  const cur=location.pathname.split('/').pop()||'index.html';
  const nav=document.createElement('nav');nav.className='top';
  nav.innerHTML=NAV.map(([h,t])=>`<a href="${base}${h}" class="${h===cur?'cur':''}">${t}</a>`).join('')+`<a href="${labHref('')}" class="lab-btn" target="_blank" rel="noopener">🧪 실습 서비스</a>`;
  document.body.prepend(nav);
  // lab links placeholder
  document.querySelectorAll('[data-lab]').forEach(a=>{a.href=labHref(a.dataset.lab);a.target='_blank';a.rel='noopener'});
  // tooltip
  const tip=document.createElement('div');tip.id='tip';tip.setAttribute('role','tooltip');document.body.appendChild(tip);
  const byKey={};G.forEach(e=>byKey[e.k]=e);
  function show(el){const e=byKey[el.dataset.t];if(!e)return;tip.innerHTML=`<b>${e.t}</b><span class="g">${e.g}</span><p>${e.d}</p>`;tip.style.display='block';
    const r=el.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
    let x=Math.min(Math.max(8,r.left+r.width/2-w/2),innerWidth-w-8),y=r.bottom+8;if(y+h>innerHeight-8)y=Math.max(8,r.top-h-8);
    tip.style.left=x+'px';tip.style.top=y+'px'}
  function hide(){tip.style.display='none'}
  document.addEventListener('mouseover',ev=>{const t=ev.target.closest&&ev.target.closest('.term');if(t)show(t)});
  document.addEventListener('mouseout',ev=>{if(ev.target.closest&&ev.target.closest('.term'))hide()});
  document.addEventListener('focusin',ev=>{const t=ev.target.closest&&ev.target.closest('.term');if(t)show(t)});
  document.addEventListener('focusout',hide);
  document.addEventListener('click',ev=>{const t=ev.target.closest&&ev.target.closest('.term');if(t){tip.style.display==='block'&&tip.dataset.for===t.dataset.t?hide():(show(t),tip.dataset.for=t.dataset.t)}else hide()});
  // auto-annotate: 섹션(h2)마다 용어의 첫 등장만
  const root=document.querySelector('main[data-gloss]');if(!root)return;
  const items=[];G.forEach(e=>e.a.forEach(a=>items.push([a,e.k])));items.sort((x,y)=>y[0].length-x[0].length);
  const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const re=new RegExp(items.map(([a])=>/^[\x00-\x7f]+$/.test(a)?`(?<![A-Za-z0-9_])${esc(a)}(?![A-Za-z0-9_])`:esc(a)).join('|'),'gi');
  const map={};items.forEach(([a,k])=>map[a.toLowerCase()]=k);
  const skip='pre,code,svg,a,h1,h2,h3,script,style,.term,button,input,select,textarea,.no-gloss,summary b,label,.panel,.kpis,.legend,.log,.member,th';
  let seen=new Set();
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  const nodes=[];let n;while(n=walker.nextNode())nodes.push(n);
  nodes.forEach(n=>{
    if(n.nodeType===1){if(n.tagName==='H2')seen=new Set();return}
    if(!n.nodeValue.trim())return;const p=n.parentElement;if(!p||p.closest(skip))return;
    const txt=n.nodeValue;re.lastIndex=0;let m,last=0,out=null;
    while(m=re.exec(txt)){const k=map[m[0].toLowerCase()];if(!k||seen.has(k))continue;seen.add(k);
      out=out||document.createDocumentFragment();out.append(txt.slice(last,m.index));
      const s=document.createElement('span');s.className='term';s.tabIndex=0;s.dataset.t=k;s.textContent=m[0];out.append(s);last=m.index+m[0].length}
    if(out){out.append(txt.slice(last));n.replaceWith(out)}
  });
});
})();
