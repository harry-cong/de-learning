// lab6.html 전용 스크립트 (CSP script-src 'self'를 위해 인라인에서 분리)
const P=(p,b)=>api('POST','/api/b/'+p,b);const wonM=m=>Math.round(m/1e6).toLocaleString('ko-KR')+'원';
let S=null;
function render(s){S=s;
 if(!$('rdt').options.length)s.dts.forEach((d,k)=>{$('rdt').add(new Option(d,k));$('bf').add(new Option(d,k));$('bt').add(new Option(d,k))});$('bt').value=6;
 for(const k of ['mode','rolling','retries'])$(k).value=s.cfg[k];$('dedup').checked=s.cfg.dedup;$('atomic').checked=s.cfg.atomic;
 $('fail').textContent=s.failNext?'💥 실패 주입됨 (다음 배치에서 발생)':'💥 다음 배치 실행 중 실패 주입';
 const T=s.totals,d=T.ledger-T.truth;
 $('kpis').innerHTML=kpi('오늘(시뮬레이션)',s.today<=s.maxDay?s.todayName+' 새벽':'끝')+kpi(`청구액(정산된 ${T.settled}일 원장 합계)`,wonM(T.ledger),Math.abs(d)<1?'ok':'bad')+kpi('같은 기간 정답',wonM(T.truth))+kpi('차이',(d>0?'+':'')+wonM(d),Math.abs(d)<1?'ok':'bad')+kpi('같은 기간 실시간 속보',wonM(T.rt));
 const c=(v)=>v===0?'ok':'bad';
 $('days').innerHTML='<table><tr><th>dt</th><th>상태</th><th>정답 클릭</th><th>도착(고유)</th><th>아직 미도착</th><th>raw 행(중복 포함)</th><th>원장 클릭</th><th>원장 행 / 쓴 run</th><th>원장 − 정답</th><th>실시간</th><th>실시간 − 원장</th></tr>'+
  s.days.map(x=>`<tr><td>${x.dt}</td><td>${x.closed?'마감됨':'<span class="mut">진행 중</span>'}</td><td>${fmt(x.truth.clicks)}</td><td>${fmt(x.arrived.clicks)}</td><td>${x.notYet?`<span class="bad">${x.notYet}</span>`:'0'}</td><td>${fmt(x.arrived.raw)}${x.arrived.dups?` <small class="mut">(중복 ${x.arrived.dups})</small>`:''}</td><td>${x.ledger.rows?fmt(x.ledger.clicks):'–'}</td><td>${x.ledger.rows?x.ledger.rows+' / #'+x.ledger.runs.join(',#'):'–'}</td><td class="${x.ledger.rows?c(x.diffLedger):''}">${x.ledger.rows?(x.diffLedger>0?'+':'')+x.diffLedger:'–'}</td><td>${fmt(x.rt.clicks)}</td><td>${x.ledger.rows?(x.diffRt>0?'+':'')+x.diffRt:'–'}</td></tr>`).join('')+'</table>';
 const v=[];
 const over=s.days.filter(x=>x.ledger.rows&&x.diffLedger>0),under=s.days.filter(x=>x.ledger.rows&&x.diffLedger<0);
 for(const x of over){const n=x.ledger.rows/8;
   if(n>1.01)v.push(`<b>${x.dt}</b>: 원장이 <b class="bad">+${x.diffLedger}</b>. 원장 행이 ${x.ledger.rows}개(정상 8개): 같은 dt 결과가 여러 번 append되어(재시도·재실행, run #${x.ledger.runs.join(',#')}) 쌓였습니다 → 이중 과금.`);
   else if(!s.cfg.dedup&&x.arrived.dups)v.push(`<b>${x.dt}</b>: 원장이 <b class="bad">+${x.diffLedger}</b>. 중복 제거를 하지 않아 재전송된 클릭(이 dt에 도착한 중복 ${x.arrived.dups}건)이 과금되었습니다. 배치 이후 도착분 누락과 일부 상쇄되어 순차이는 더 작게 보입니다.`);
   else v.push(`<b>${x.dt}</b>: 원장이 정답보다 +${x.diffLedger}.`)}
 for(const x of under){if(x.notYet===0&&x.arrived.clicks>x.ledger.clicks)v.push(`<b>${x.dt}</b>: 원장이 <b class="bad">${x.diffLedger}</b>. 배치가 돈 뒤에 도착한 클릭이 반영되지 않았습니다 → 이 dt를 <b>백필</b>(재실행)해야 합니다.`);
   else if(x.ledger.rows<8&&x.ledger.rows>0)v.push(`<b>${x.dt}</b>: 원장 행이 ${x.ledger.rows}개뿐(정상 8개). 쓰는 도중 실패해 반쯤 쓰인 파티션이 공개되어 있습니다.`);
   else v.push(`<b>${x.dt}</b>: 원장이 ${x.diffLedger}. 아직 도착하지 않은 클릭 ${x.notYet}건(지연 도착) + 배치 후 도착분이 원인입니다.`)}
 if(!v.length&&s.days.some(x=>x.ledger.rows))v.push('<span class="ok">마감된 dt의 원장이 모두 정답과 같습니다.</span>');
 const rtd=s.days.filter(x=>x.ledger.rows&&x.diffRt!==0);if(rtd.length)v.push(`실시간 − 원장이 0이 아닌 dt가 ${rtd.length}개: 실시간은 <b>날이 바뀌어 다시 온 중복</b>을 못 거르고, 원장은 <b>배치 이후 도착분</b>을 모릅니다. 속보는 참고용, 청구는 원장 기준으로 하는 이유입니다.`);
 $('verdict').innerHTML=v.join('<br>')||'▶ 다음 날로 버튼을 눌러 시간을 진행하세요.';
 $('runs').innerHTML=s.runs.map(r=>`<div><b>#${r.id}</b> dt=${s.dts[r.dt]} <span class="tag">${r.trigger}</span> <span class="tag">${r.cfg.mode}${r.cfg.dedup?'+dedup':''}${r.cfg.atomic?'+atomic':''}</span> 입력 ${r.inputRows}행 → ${r.outRows}행 · <b class="${r.status==='success'?'ok':'bad'}">${r.status}</b>`+
   r.attempts.map(a=>`<br>&nbsp;&nbsp;시도 ${a.n}: `+a.tasks.map(([t,st])=>`<span class="chip ${st}">${t}</span>`).join('→')+` <small class="mut">${a.written.note}</small>`).join('')+'</div>').join('')||'<span class="mut">아직 실행 없음</span>';
}
const cfg=()=>({mode:$('mode').value,dedup:$('dedup').checked,atomic:$('atomic').checked,rolling:+$('rolling').value,retries:+$('retries').value});
const h=p=>p.then(render).catch(e=>toast(e.message));
$('apply').onclick=()=>h(P('config',cfg()));
$('adv').onclick=()=>h(P('advance'));
$('fail').onclick=()=>h(P('config',{failNext:!S.failNext}));
$('runone').onclick=()=>h(P('run',{dt:+$('rdt').value}));
$('bfill').onclick=()=>h(P('backfill',{from:+$('bf').value,to:+$('bt').value}));
$('reset').onclick=()=>h(P('reset',cfg()));
const adv=async n=>{for(let i=0;i<n;i++)await P('advance')};
const SC={
 A:[{mode:'append',dedup:true,atomic:false,rolling:0,retries:1},async()=>{await adv(1);await P('config',{failNext:true});await adv(1)},'12-02 정산 배치가 원장에 절반쯤 쓰다가 죽었고, 오케스트레이터가 <b>자동 재시도</b>했습니다. append 방식이라 1차 시도의 절반 + 2차 시도 전체가 모두 남아 <b>12-02 원장이 약 1.5배</b>가 되었습니다(원장 행 12개). 재시도는 오케스트레이터의 기본 기능이므로, 배치는 <b>몇 번 실행되어도 결과가 같아야</b> 합니다.'],
 B:[{mode:'overwrite',dedup:true,atomic:false,rolling:0,retries:1},async()=>{await adv(1);await P('config',{failNext:true});await adv(1)},'같은 실패를 겪었지만 overwrite는 <b>"이 dt 파티션을 지우고 다시 쓴다"</b>여서 2차 시도가 1차의 흔적을 지우고 다시 썼습니다. 원장이 정확합니다. 다만 원자적 쓰기가 꺼져 있으면 1차 실패 직후~재시도 전 사이에 <b>반쯤 빈 파티션이 리포트에 보일 수 있습니다</b>. "원자적 쓰기"를 켜면 스테이징에 쓰고 성공 시 한 번에 교체하므로 그 틈도 사라집니다.'],
 C:[{mode:'append',dedup:true,atomic:true,rolling:0,retries:1},async()=>{await adv(3);await P('run',{dt:1})},'원자적 쓰기로 "실패 시 흔적 없음"은 해결했지만, 운영자가 "12-02가 이상하니 다시 돌려 보자"며 <b>수동으로 재실행</b>하자 append라서 12-02가 두 배가 되었습니다. 원자성(all-or-nothing)과 멱등성(여러 번 해도 같음)은 <b>다른 성질</b>입니다. 둘 다 필요합니다.'],
 D:[{mode:'overwrite',dedup:false,atomic:true,rolling:0,retries:1},async()=>{await adv(4)},'멱등하게 썼지만 event_id 중복 제거를 하지 않아 클라이언트가 재전송한 클릭(약 2%)이 그대로 과금되었습니다. "배치 재실행의 멱등성"과 "입력 데이터의 중복 제거"는 별개 문제입니다. 중복 제거는 clean(silver) 단계에서 event_id 기준으로 합니다.'],
 E:[{mode:'overwrite',dedup:true,atomic:true,rolling:0,retries:1},async()=>{await adv(9)},'모든 날을 진행했습니다. 각 dt의 배치는 다음날 새벽에 한 번만 돌았기 때문에 그 뒤에 도착한 클릭(약 3%)이 원장에 없습니다(원장 − 정답이 음수, "아직 미도착"은 0). 이제 아래 <b>백필</b> 버튼으로 12-01~12-07을 다시 실행해 보세요. overwrite + dedup이라 몇 번을 돌려도 안전하게 정답과 같아집니다.'],
 F:[{mode:'overwrite',dedup:true,atomic:true,rolling:2,retries:1},async()=>{await adv(9)},'매일 새벽 <b>최근 3일(D-1, D-2, D-3)을 다시 집계</b>하도록 했습니다. 이틀 안에 도착하는 지연분이 자동으로 반영되어 사람이 백필하지 않아도 원장이 정답과 같습니다. 대가는 계산량 3배와 "확정 전까지 숫자가 바뀐다"는 점이라, 보통 <b>D+3 마감</b> 같은 확정 정책을 함께 둡니다. 멱등한 배치가 아니면 이 전략 자체를 쓸 수 없습니다.']};
document.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{const[c,f,t]=SC[b.dataset.s];
 try{await P('reset',c);await f();render(await api('GET','/api/b/state'));$('story').innerHTML=t}catch(e){toast(e.message)}});
api('GET','/api/b/state').then(s=>{render(s);const q=new URLSearchParams(location.search).get('s');if(q){const b=document.querySelector('[data-s="'+CSS.escape(q)+'"]');b&&b.click()}}).catch(e=>toast(e.message));
