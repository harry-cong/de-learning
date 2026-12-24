// privacy.html 전용 스크립트 (CSP script-src 'self'를 위해 인라인에서 분리)
let S=null;
const P=(p,b)=>api('POST','/api/p/'+p,b);
const yes=v=>v?'<span class="on">동의</span>':'<span class="off">거부</span>';
function zones(s){
 const c=s.cfg,C=s.C;
 $('zones').innerHTML=`<g class="bt" font-size="12" stroke-width="2">
 <rect x="5" y="5" width="250" height="155" rx="10" fill="#fee2e2" stroke="#dc2626" stroke-dasharray="5"/><text x="130" y="26" text-anchor="middle" font-weight="bold">A. 회원 구역</text>
 <text x="20" y="52">회원 200명 (이름·연락처·생년)</text><text x="20" y="74">member_id, 이메일, 광고 ID</text><text x="20" y="96">동의 상태(CMP)</text>
 <rect x="300" y="5" width="280" height="155" rx="10" fill="#fef3c7" stroke="#d97706" stroke-dasharray="5"/><text x="440" y="26" text-anchor="middle" font-weight="bold">B. 가명처리·동의 구역</text>
 <text x="315" y="52">가명 키: ${c.keyMode==='hmac'?'HMAC(비밀키)':c.keyMode==='sha256'?'SHA-256 (키 없음) ⚠':'원본 ADID ⚠'}</text>
 <text x="315" y="74">필드 allowlist: ${c.allowlist?'켜짐':'꺼짐 ⚠'} · PII 격리: ${c.piiScan?'켜짐':'꺼짐 ⚠'}</text>
 <text x="315" y="96">격리된 이벤트: ${C.quarantine}</text><text x="315" y="118">지연 대기 이벤트: ${s.lateQueued}</text>
 <rect x="625" y="5" width="270" height="155" rx="10" fill="#dcfce7" stroke="#16a34a" stroke-dasharray="5"/><text x="760" y="26" text-anchor="middle" font-weight="bold">C. 광고 구역</text>
 <text x="640" y="52">이벤트(레이크): ${fmt(C.events)}</text><text x="640" y="74">동의 상태 키: ${C.consentKeys} · 속성 키: ${C.attrKeys}</text>
 <text x="640" y="96">Redis 차단 목록: ${C.suppress}</text><text x="640" y="118">레이크 삭제 대기 키: ${C.erasurePending}</text>
 <text x="640" y="140" style="fill:${s.m.piiInC?'#dc2626':'#15803d'}">직접 식별자가 담긴 행: ${s.m.piiInC}</text></g>
 <g stroke="#888" stroke-width="2"><path d="M255 80H298"/><path d="M580 80H623"/></g>`}
function render(s){S=s;const c=s.cfg,m=s.m;
 for(const k of ['keyMode','consentRule'])$(k).value=c[k];for(const k of ['allowlist','piiScan','blockSensitive','segConsumer'])$(k).checked=c[k];$('k').value=c.k;
 zones(s);
 $('kpis').innerHTML=kpi('수집된 원본 이벤트',fmt(m.raw))+kpi('측정·과금 경로',fmt(m.measurement))+kpi('맞춤형 경로',fmt(m.personalization))+kpi('PII로 격리',fmt(m.quarantined))+
  kpi('광고 구역 내 직접 식별자 행',fmt(m.piiInC),m.piiInC?'bad':'ok')+kpi('철회자가 맞춤형으로 간 건수',fmt(m.leak),m.leak?'bad':'ok')+kpi('광고 ID 없음(ATT 거부 등)',fmt(m.dropNoKey))+kpi('지연 대기',fmt(s.lateQueued));
 $('users').innerHTML='<tr><th>member_id</th><th>이름</th><th>전화</th><th>생년/성별</th><th>광고 ID</th><th>ad_key (C에서 보이는 값)</th><th>맞춤형 광고</th><th>회원정보 활용</th><th></th></tr>'+
  s.users.map(u=>`<tr><td>${u.member_id}</td><td>${u.name}</td><td>${u.phone}</td><td>${u.birth}/${u.gender}${u.child?' <span class="off">아동</span>':''}</td><td class="mono">${u.adid}</td><td class="mono">${u.ad_key?u.ad_key.slice(0,14)+'…':'(없음)'}</td>
  <td>${yes(u.consent.ad_personalization)} <button class="b sec" data-c="${u.member_id}" data-f="ad_personalization" data-v="${u.consent.ad_personalization?0:1}">${u.consent.ad_personalization?'철회':'동의'}</button></td>
  <td>${yes(u.consent.member_attr)} <button class="b sec" data-c="${u.member_id}" data-f="member_attr" data-v="${u.consent.member_attr?0:1}">${u.consent.member_attr?'철회':'동의'}</button></td>
  <td><button class="b" data-dm="${u.member_id}">데이터 지도</button></td></tr>`).join('');
 document.querySelectorAll('[data-c]').forEach(b=>b.onclick=async()=>{render(await P('consent',{member_id:b.dataset.c,field:b.dataset.f,value:b.dataset.v==='1'}));dmap(b.dataset.c)});
 document.querySelectorAll('[data-dm]').forEach(b=>b.onclick=()=>dmap(b.dataset.dm));
 $('sample').textContent=s.C.sample.length?s.C.sample.map(e=>JSON.stringify(e)).join('\n'):'(아직 이벤트 없음)';
 $('segs').innerHTML='<tr><th>세그먼트(관심 카테고리)</th><th>고유 ad_key 수</th><th>민감</th><th>발행 상태</th></tr>'+s.segments.map(g=>`<tr><td>${g.category}</td><td>${g.size}</td><td>${g.sensitive?'<span class="off">예</span>':''}</td><td class="${g.status==='발행'?(g.sensitive||g.size<5?'bad':'ok'):'mut'}">${g.status}${g.status==='발행'&&(g.sensitive||g.size<5)?' ⚠ 재식별·민감 위험':''}</td></tr>`).join('');
 $('erasure').innerHTML=`Redis 차단 목록 <b>${s.C.suppress}</b>개 키 · 레이크 삭제 대기 <b class="${s.C.erasurePending?'bad':''}">${s.C.erasurePending}</b>개 키 · 세그먼트 잡 철회 구독: <b>${c.segConsumer?'예':'아니오 ⚠'}</b>`;
 $('log').innerHTML=s.log.map(x=>`<div>${x}</div>`).join('');
}
async function dmap(id){const d=await P('datamap',{member_id:id});$('dmap').innerHTML=dmHtml(d);}
function dmHtml(d){const row=(k,v,bad)=>`<tr><td>${k}</td><td class="${bad?'bad':''}">${v}</td></tr>`;
 return `<div class="card"><b>데이터 지도: ${d.member_id}</b> <span class="mut">(맞춤형 ${d.consent.ad_personalization?'동의':'거부'} · 회원정보 활용 ${d.consent.member_attr?'동의':'거부'})</span><table class="dm">`+
 row('광고 구역의 키(ad_key)',d.ad_key?`<span class="mono">${d.ad_key}</span>`:'없음 (광고 ID 없음)')+
 row('레이크(원시 이벤트) 행 수',d.lakeRows)+
 row('직접 식별자(member_id·원본 광고 ID)가 담긴 행',d.piiRowsInC,d.piiRowsInC>0)+
 row('세그먼트 소속',d.segments.join(', ')||'없음',!d.consent.ad_personalization&&d.segments.length>0)+
 row('빈도 카운터(Redis)',d.freq,!d.consent.ad_personalization&&d.freq>0)+
 row('광고 서버 차단 목록',d.suppressed?'차단됨':'아님')+
 row('회원 속성(연령대·성별)',d.attr?JSON.stringify(d.attr):'없음',!d.consent.member_attr&&!!d.attr)+
 row('레이크 삭제 대기',d.erasurePending?'대기 중 (배치 필요)':'아님',d.erasurePending)+'</table></div>'}
$('apply').onclick=async()=>render(await P('config',{keyMode:$('keyMode').value,allowlist:$('allowlist').checked,piiScan:$('piiScan').checked,consentRule:$('consentRule').value,k:+$('k').value,blockSensitive:$('blockSensitive').checked,segConsumer:$('segConsumer').checked}));
$('reset').onclick=async()=>{$('dmap').innerHTML='';$('atk').innerHTML='';render(await P('reset',{}))};
$('traffic').onclick=async()=>render(await P('traffic',{n:+$('n').value,latePct:+$('late').value,buggyPct:+$('buggy').value}));
$('flush').onclick=async()=>render(await P('flush'));
$('lake').onclick=async()=>{const r=await P('lakebatch');render(r.state);toast(`레이크에서 ${r.deleted}행 삭제`)};
function atkHtml(a){return `<div class="card ${a.matched?'bad-box':'ok-box'}"><b>${a.tried}건 중 <span class="${a.matched?'bad':'ok'}">${a.matched}건</span> 재식별</b>`+
 (a.examples.length?'<br>재식별된 예 (전화번호 → 광고 구역에서 알아낸 관심사):<br>'+a.examples.map(e=>`${e.phone} → ${e.segments.map(x=>/health|religion/.test(x)?`<b class="bad">${x}</b>`:x).join(', ')}`).join('<br>'):'')+'</div>'}
$('attack').onclick=async()=>{const r=await P('attack');render(r.state);$('atk').innerHTML=atkHtml(r.attack)};
const SC={
 A:async()=>{await P('reset',{keyMode:'sha256'});await P('traffic',{n:2000,latePct:0,buggyPct:0});const a1=(await P('attack')).attack;
   await P('reset',{keyMode:'hmac'});await P('traffic',{n:2000,latePct:0,buggyPct:0});const r=await P('attack');render(r.state);$('atk').innerHTML=atkHtml(r.attack);
   return `<b>SHA-256 해시만 썼을 때</b>: 공격자가 유출 데이터의 광고 ID를 똑같이 해시해 <b class="bad">${a1.matched}/${a1.tried}건</b>을 광고 구역 데이터와 연결했습니다. 전화번호와 관심사(민감 카테고리 포함)가 이어집니다.<br><b>HMAC(비밀키)</b>으로 바꾸면 같은 공격이 <b class="ok">${r.attack.matched}건</b>입니다. 비밀키 없이는 같은 키를 계산할 수 없기 때문입니다. 단, 아래 시나리오 B처럼 allowlist가 꺼져 원본 광고 ID가 같이 저장되면 HMAC도 소용없습니다.`},
 B:async()=>{await P('reset',{allowlist:false,piiScan:false});const bad=await P('traffic',{n:2000,latePct:0,buggyPct:3});const a=(await P('attack')).attack;
   const sample=JSON.stringify(bad.C.sample[0],null,1);
   await P('reset',{});const good=await P('traffic',{n:2000,latePct:0,buggyPct:3});render(good);
   return `<b>allowlist·PII 탐지를 끈 경우</b>: 광고 구역에 직접 식별자가 담긴 행이 <b class="bad">${fmt(bad.m.piiInC)}</b>개 저장되었습니다(원본 광고 ID·IP, 일부는 member_id·이메일). 키가 HMAC인데도 원본 광고 ID 때문에 재식별 공격이 <b class="bad">${a.matched}/${a.tried}건</b> 성공합니다.<pre class="mono">${sample.replace(/</g,'&lt;')}</pre>
   <b>둘 다 켠 경우</b>(현재 화면): 직접 식별자 행 <b class="ok">${good.m.piiInC}</b>, 잘못된 SDK 이벤트 <b>${good.m.quarantined}</b>건이 격리되었습니다. 원본 식별자는 게이트웨이를 넘지 못합니다.`},
 C:async()=>{const res={};for(const rule of ['snapshot','restrictive']){await P('reset',{consentRule:rule});await P('traffic',{n:3000,latePct:20,buggyPct:0});const o=await P('optoutlate');res[rule]={n:o.n,s:await P('flush')}}
   render(res.restrictive.s);
   return `지연 이벤트가 아직 오지 않은 사용자 ${res.snapshot.n}명이 맞춤형 광고를 철회한 뒤, 철회 전에 발생한 이벤트들이 도착했습니다.<br><b>이벤트 스냅샷만 보는 규칙</b>: 철회자의 이벤트 <b class="bad">${fmt(res.snapshot.s.m.leak)}</b>건이 맞춤형 경로로 가서 세그먼트에 다시 들어갔습니다.<br><b>더 제한적인 쪽 규칙</b>(현재 화면): <b class="ok">${res.restrictive.s.m.leak}</b>건. 게이트가 키별 최신 동의 상태를 함께 보기 때문입니다(모듈 3 10.1).`},
 D:async()=>{await P('reset',{});const s=await P('traffic',{n:3000,latePct:0,buggyPct:0});const u=s.users.find(x=>x.consent.ad_personalization&&x.ad_key);
   const d1=await P('datamap',{member_id:u.member_id});await P('consent',{member_id:u.member_id,field:'ad_personalization',value:false});const d2=await P('datamap',{member_id:u.member_id});
   const r=await P('lakebatch');const d3=await P('datamap',{member_id:u.member_id});render(r.state);
   $('dmap').innerHTML='<h3>① 철회 전</h3>'+dmHtml(d1)+'<h3>② 철회 직후</h3>'+dmHtml(d2)+'<h3>③ 레이크 삭제 배치 후</h3>'+dmHtml(d3);
   return `${u.member_id}가 맞춤형 광고를 철회했습니다(아래 3단계 데이터 지도). 철회 직후 <b>광고 서버 차단, 세그먼트·빈도 상태 삭제</b>는 즉시 반영되지만, <b>레이크의 원시 이벤트 ${d2.lakeRows}행</b>은 삭제 배치가 돌 때까지 남습니다. 배치 후 0행. "세그먼트 잡이 철회 이벤트 구독"을 끄고 직접 철회해 보면, 세그먼트에 계속 남는 것을 확인할 수 있습니다.`},
 E:async()=>{await P('reset',{k:1,blockSensitive:false});const s1=await P('traffic',{n:3000,latePct:0,buggyPct:0});
   const s2=await P('config',{k:20,blockSensitive:true});render(s2);
   const show=s=>s.segments.map(g=>`${g.category}(${g.size}): ${g.status}`).join(' · ');
   return `<b>k=1, 민감 카테고리 허용</b>: ${show(s1)}<br>→ 건강·종교 같은 민감 세그먼트가 소수 인원으로 발행됩니다. 세그먼트 이름과 광고 노출만으로 특정인의 민감 정보가 드러날 수 있습니다.<br><b>k=20, 민감 차단</b>(현재 화면): ${show(s2)}`}};
document.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{try{$('story').innerHTML='실행 중…';$('atk').innerHTML='';if(b.dataset.s!=='D')$('dmap').innerHTML='';$('story').innerHTML=await SC[b.dataset.s]()}catch(e){toast(e.message)}});
const _q=new URLSearchParams(location.search).get('s');
api('GET','/api/p/state').then(s=>{render(s);if(_q&&Object.hasOwn(SC,_q))setTimeout(()=>document.querySelector('[data-s="'+CSS.escape(_q)+'"]').click(),300)});
