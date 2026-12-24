// lab2.html 전용 스크립트 (CSP script-src 'self'를 위해 인라인에서 분리)
let S=null,seq=0;
function render(s){S=s;
 $('rmode').value=s.mode;$('dedup').checked=s.dedup;
 const maxEnd=Math.max(1,...s.partitions.map(p=>p.end)),W=480,X0=150,H=34;
 const posOf={};s.members.forEach(m=>Object.entries(m.pos).forEach(([p,v])=>posOf[p]=v));
 let h='';s.partitions.forEach((p,i)=>{const y=10+i*H,sc=W/maxEnd,pos=Math.max(p.committed,posOf[p.p]??p.committed);
  h+=`<text x="4" y="${y+14}" font-size="12">P${p.p} ${p.owner?'['+p.owner+']':'[미할당]'}</text>`+
  `<rect x="${X0}" y="${y}" width="${Math.max(1,p.end*sc)}" height="20" fill="#9ca3af" rx="3"/>`+
  `<rect x="${X0}" y="${y}" width="${pos*sc}" height="20" fill="#f59e0b" rx="3"/>`+
  `<rect x="${X0}" y="${y}" width="${p.committed*sc}" height="20" fill="#16a34a" rx="3"/>`+
  `<text x="${X0+p.end*sc+8}" y="${y+14}" font-size="11">end ${p.end} · commit ${p.committed} · lag ${p.lag}</text>`});
 const svg=$('parts');svg.setAttribute('viewBox',`0 0 900 ${10+s.partitions.length*H}`);svg.innerHTML=h;
 const tot=s.produced;
 $('members').innerHTML=s.members.length?s.members.map(m=>`<div class="card member"><b>${m.id}</b> <span class="mut">${m.assigned.length?'P'+m.assigned.join(', P'):'(할당 없음 — 유휴)'}</span><br>
  <small>미커밋 처리: <b class="${m.uncommitted?'bad':''}">${m.uncommitted}</b>건</small><br>
  <button class="b" data-a="poll" data-m="${m.id}">poll(20)</button><button class="b" data-a="poll100" data-m="${m.id}">poll(100)</button>
  <button class="b grn" data-a="commit" data-m="${m.id}">commit</button><br>
  <button class="b sec" data-a="leave" data-m="${m.id}">정상 종료</button><button class="b red" data-a="crash" data-m="${m.id}">💥 크래시</button></div>`).join(''):'<p class="mut">컨슈머가 없습니다. 추가해 주세요.</p>';
 const L=s.ledger,extra=L.billed-L.truth;
 $('ledger').innerHTML=kpi('produce 총 건수',fmt(tot))+kpi('과금 처리 횟수',fmt(L.charges))+kpi('고유 이벤트',fmt(L.unique))+kpi('중복 과금',fmt(L.dup),L.dup?'bad':'ok')+kpi('dedup으로 건너뜀',fmt(L.skipped))+kpi('이중 과금액(micros)',fmt(extra),extra?'bad':'ok');
 $('log').innerHTML=s.log.map(x=>`<div>${x}</div>`).join('');
 document.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>act(b.dataset.a,b.dataset.m));
}
async function act(a,m){try{
 if(a==='poll'||a==='poll100')render((await api('POST','/api/k/poll',{member:m,max:a==='poll'?20:100})).state);
 else if(a==='commit')render(await api('POST','/api/k/commit',{member:m}));
 else if(a==='leave')render(await api('POST','/api/k/leave',{member:m,graceful:true}));
 else if(a==='crash')render(await api('POST','/api/k/leave',{member:m,graceful:false}))}catch(e){toast(e.message)}}
const P=(p,b)=>api('POST','/api/k/'+p,b);
$('reset').onclick=async()=>{seq=0;render(await P('reset',{partitions:+$('np').value}))};
$('prod').onclick=async()=>render((await P('produce',{n:+$('pn').value,keyMode:$('pk').value,skew:+$('skew').value})).state);
$('add').onclick=async()=>render(await P('join',{member:'c'+(++seq)}));
$('dedup').onchange=async()=>render(await P('config',{dedup:$('dedup').checked}));
$('rmode').onchange=async()=>render(await P('config',{mode:$('rmode').value}));
$('replay').onclick=async()=>render(await P('seek',{to:'beginning'}));
const SC={
 hot:async()=>{await P('reset',{partitions:6});seq=0;await P('config',{dedup:false,mode:'eager'});$('pk').value='campaign';$('skew').value=60;
   render((await P('produce',{n:3000,keyMode:'campaign',skew:60})).state);
   return '캠페인 1이 트래픽의 60%인데 키가 campaign_id라 <b>한 파티션이 전체의 절반 이상</b>을 가져갔습니다. 위 그림에서 가장 긴 막대를 보세요. 컨슈머를 아무리 추가해도 그 파티션은 컨슈머 1대만 읽을 수 있어 lag이 줄지 않습니다. 파티션 키를 user_id(또는 null)로 바꿔 같은 시나리오를 다시 실행해 분포를 비교해 보세요(위 "파티션 키" 선택 후 토픽 초기화→produce).'},
 crash:async()=>{await runCrash(false);return '① c1·c2가 각자 일부를 처리하고 <b>커밋</b> ② 이후 더 처리했지만 <b>커밋 전에 c1이 크래시</b> ③ 리밸런스로 c2가 c1의 파티션을 인수 → <b>커밋된 위치부터 다시 읽어</b> 이미 과금된 메시지를 재처리. 원장의 "중복 과금"과 "이중 과금액"이 0이 아닙니다. 이것이 at-least-once의 정체이며, 처리 로직이 멱등이 아니면 곧 이중 과금입니다.'},
 fix:async()=>{await runCrash(true);return '같은 시나리오지만 컨슈머가 <code>event_id</code>로 중복을 걸러냅니다(실제로는 DB unique 제약 + 과금을 한 트랜잭션에서). 재처리된 메시지는 "dedup으로 건너뜀"에 집계되고 <b>중복 과금이 0</b>입니다. 전달은 여전히 at-least-once지만 <b>결과는 exactly-once처럼</b> 보입니다.'},
 replay:async()=>{await runCrash(true);render(await P('seek',{to:'beginning'}));const m=S.members[0];if(m){let r;do{r=await P('poll',{member:m.id,max:500});render(r.state)}while(r.records.length)}
   return 'offset을 처음으로 되감아(replay) 전체를 다시 읽었습니다. dedup이 켜져 있으면 <b>중복 과금 없이</b> 재처리 가능합니다. dedup을 끄고 시나리오 D를 다시 해 보세요(체크박스 해제 후 되감기→poll): 전체가 이중 과금됩니다. "재처리 가능"은 "멱등 처리"가 있어야 안전합니다.'}};
async function runCrash(dedup){
 await P('reset',{partitions:4});seq=0;await P('config',{dedup,mode:'eager'});
 await P('produce',{n:200,keyMode:'campaign',skew:30});await P('join',{member:'c'+(++seq)});await P('join',{member:'c'+(++seq)});
 await P('poll',{member:'c1',max:30});await P('poll',{member:'c2',max:30});await P('commit',{member:'c1'});await P('commit',{member:'c2'});
 await P('poll',{member:'c1',max:40});await P('poll',{member:'c2',max:20});     // 커밋 안 한 처리
 await P('leave',{member:'c1',graceful:false});                                   // 💥 크래시
 let r;do{r=await P('poll',{member:'c2',max:500})}while(r.records.length);render(r.state)}
document.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{try{$('story').innerHTML='실행 중…';$('story').innerHTML=await SC[b.dataset.s]();render(await api('GET','/api/k/state'))}catch(e){toast(e.message)}});
api('GET','/api/k/state').then(render);

const _q=new URLSearchParams(location.search).get('s');if(_q)setTimeout(()=>{const b=document.querySelector('[data-s="'+CSS.escape(_q)+'"]');b&&b.click()},400);
