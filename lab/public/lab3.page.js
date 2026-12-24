// lab3.html 전용 스크립트 (CSP script-src 'self'를 위해 인라인에서 분리)
let st=null;
const cfg=()=>({latePct:+$('late').value,maxDelay:+$('maxd').value,wm:+$('wm').value,lateness:+$('lat').value,side:$('side').checked,ckptEvery:+$('ck').value,sink:$('sink').value});
const P=(p,b)=>api('POST','/api/s/'+p,b);
function render(s){st=s;if(s.empty)return;
 const maxAt=Math.max(...s.points.map(p=>p.at),240),X=t=>50+t/maxAt*830,Y=t=>300-t/240*280;
 const col={ok:'#2563eb','late-updated':'#16a34a','side-output':'#f59e0b',dropped:'#dc2626'};
 let h='';for(let b=0;b<=240;b+=60)h+=`<line x1="50" x2="880" y1="${Y(b)}" y2="${Y(b)}" stroke="#aaa" stroke-dasharray="4"/><text x="4" y="${Y(b)+4}" font-size="11">${b}s</text>`;
 h+=`<line x1="50" y1="300" x2="880" y2="300" stroke="#888"/>`;
 h+=`<line x1="${X(0)}" y1="${Y(0)}" x2="${X(240)}" y2="${Y(240)}" stroke="#bbb" stroke-dasharray="2"/>`;
 s.points.forEach(p=>{h+=`<circle cx="${X(p.at)}" cy="${Y(p.et)}" r="3" fill="${p.status?col[p.status]:'none'}" stroke="${p.status?'none':'#9ca3af'}" opacity=".85"/>`});
 if(s.watermark!==null&&s.watermark>=0)h+=`<line x1="50" x2="880" y1="${Y(s.watermark)}" y2="${Y(s.watermark)}" stroke="#d97706" stroke-width="2"/><text x="884" y="${Y(s.watermark)-4}" font-size="11" text-anchor="end" fill="#d97706" style="fill:#d97706">워터마크 ${s.watermark.toFixed(0)}s</text>`;
 const pts=s.points,ci=s.ckptCursor;
 if(ci>0&&pts.length){const pa=[...pts].sort((a,b)=>a.at-b.at)[Math.min(ci,pts.length)-1];if(pa)h+=`<line x1="${X(pa.at)}" x2="${X(pa.at)}" y1="20" y2="300" stroke="#7c3aed" stroke-width="2"/>`}
 $('plot').innerHTML=h;
 const wmTxt=s.watermark===null?'–':s.watermark.toFixed(0)+'s';
 $('kpis').innerHTML=kpi('처리 진행',`${s.cursor} / ${s.total}`)+kpi('워터마크',wmTxt)+kpi('allowed lateness 갱신',s.lateUpdates)+kpi('side output',s.side)+kpi('버려짐',s.dropped,s.dropped?'bad':'')+kpi('체크포인트 수',s.ckpts)+kpi('크래시 / 재처리 건수',`${s.crashes} / ${s.replayed}`,s.crashes?'bad':'')+kpi('싱크 행 수',s.sinkRows);
 const diff=(a,b)=>a===b?'ok':'bad';
 $('wins').innerHTML=`<div class="tbl"><table><tr><th>윈도우</th><th>상태</th><th>정답(event time 전체)</th><th>엔진 내부 집계</th><th>싱크의 최신 값</th><th>싱크 SUM(count) (단순 합계)</th><th>싱크 행 / 방출 횟수</th></tr>`+
  s.windows.map(w=>`<tr><td>[${w.start}, ${w.end})</td><td>${w.fired?'확정(방출됨)':'열림'}</td><td>${w.truth}</td><td class="${diff(w.count,w.truth)}">${w.count}</td><td class="${w.sinkLatest===null?'':diff(w.sinkLatest,w.truth)}">${w.sinkLatest===null?'–':w.sinkLatest}</td><td class="${w.sinkSum?diff(w.sinkSum,w.truth):''}">${w.sinkSum||'–'}</td><td>${w.rows} / ${w.emits}</td></tr>`).join('')+'</table></div>';
 const lost=s.windows.reduce((a,w)=>a+Math.max(0,w.truth-w.count),0),dbl=s.windows.reduce((a,w)=>a+Math.max(0,w.sinkSum-w.truth),0);
 const done=s.cursor===s.total&&s.windows.every(w=>w.fired);
 let v=[];
 if(!done&&s.cursor>0)v.push(`${s.cursor<s.total?`처리 중입니다(${s.cursor}/${s.total}). 윈도우는 워터마크가 끝 시각을 넘기면 확정·방출됩니다.`:'모든 이벤트를 읽었지만 마지막 윈도우는 워터마크가 더 진행되지 않아 아직 열려 있습니다(실제 스트림이라면 이후 이벤트가 워터마크를 전진시킴). "끝까지 처리" 버튼으로 확정하세요.'}`);
 if(lost&&done)v.push(`엔진 집계가 정답보다 <b class="bad">${lost}건</b> 적습니다(지연 이벤트 누락${s.side?' → side output '+s.side+'건에 보관, 배치로 보정 가능':''}). 워터마크 허용 지연이나 allowed lateness를 늘리면 줄지만 확정이 늦어집니다.`);
 if(dbl)v.push(`싱크 SUM이 정답보다 <b class="bad">${dbl}건</b> 많습니다: append 싱크에 같은 윈도우가 여러 번 쓰여(재방출/복구 재처리) <b>단순 SUM이 이중 집계</b>됩니다. 싱크를 upsert(키=window)로 바꾸거나 읽을 때 최신 행만 쓰도록 해야 합니다.`);
 if(s.crashes&&!dbl&&done)v.push('크래시 후 재처리가 있었지만 싱크 결과가 정확합니다: 체크포인트로 상태와 입력 위치를 함께 복구했고 싱크가 멱등하기 때문입니다.');
 if(!lost&&done&&!dbl&&!s.crashes)v.push('정답과 일치합니다. (허용 지연 ≥ 최대 지연이면 누락이 없습니다)');
 $('verdict').innerHTML=v.length?v.join('<br>'):'처리를 진행해 보세요. 윈도우는 워터마크가 윈도우 끝을 넘으면 확정·방출됩니다.';
 if(s.crashInfo)toast(`크래시! 체크포인트(${s.crashInfo.restoredTo}건 지점)로 복구 — ${s.crashInfo.lost}건을 다시 처리합니다`);
}
async function start(){render(await P('start',cfg()))}
$('start').onclick=()=>start().catch(e=>toast(e.message));
document.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>P('step',{n:+b.dataset.st}).then(render).catch(e=>toast(e.message)));
$('crash').onclick=()=>P('crash').then(render).catch(e=>toast(e.message));
$('fin').onclick=()=>P('finish').then(render).catch(e=>toast(e.message));
const SC={
 1:[{wm:10,lateness:0,side:true,sink:'upsert',ckptEvery:50},async()=>{await start();await P('step',{n:300});await P('finish');},'워터마크 허용 지연이 10초뿐이라, 늦게 도착한 이벤트의 윈도우는 이미 확정(방출)된 뒤였습니다. 주황색 점이 <b>side output</b>(너무 늦음)입니다. 정답과 비교하면 윈도우별로 부족합니다. 허용 지연을 150초로 올리고 다시 시작해 비교해 보세요.'],
 2:[{wm:10,lateness:200,side:true,sink:'upsert',ckptEvery:50},async()=>{await start();await P('step',{n:300});await P('finish');},'허용 지연은 짧게(10초) 두고 <b>allowed lateness 200초</b>를 주었습니다. 윈도우를 일단 빨리 방출하고, 늦은 이벤트가 오면 <b>결과를 갱신(재방출)</b>합니다(초록 점). 싱크가 upsert라 최신 값으로 덮어쓰며 정답에 가까워집니다. 방출 횟수(emits)가 1보다 큰 이유입니다.'],
 3:[{wm:30,lateness:0,side:true,sink:'append',ckptEvery:50},async()=>{await start();await P('step',{n:120});await P('crash');await P('step',{n:300});await P('finish')},'120건 처리 후 크래시 → 마지막 체크포인트(100건 지점)로 복구해 20건을 다시 처리했습니다. 엔진 내부 상태는 정확하지만, <b>이미 방출된 윈도우가 append 싱크에 한 번 더 쓰여</b> 단순 SUM이 이중 집계됩니다("싱크 SUM" 열이 빨간색). 체크포인트가 엔진 내부 exactly-once를 주어도 외부 싱크는 별개라는 뜻입니다.'],
 4:[{wm:30,lateness:0,side:true,sink:'upsert',ckptEvery:50},async()=>{await start();await P('step',{n:120});await P('crash');await P('step',{n:300});await P('finish')},'같은 크래시를 겪었지만 싱크가 <b>upsert(키 = 윈도우)</b>라서 재방출이 같은 행을 덮어쓸 뿐입니다. 결과가 정확합니다. exactly-once = at-least-once 전달 + 멱등 싱크.']};
document.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{const[c,f,t]=SC[b.dataset.s];
 $('wm').value=c.wm;$('lat').value=c.lateness;$('side').checked=c.side;$('sink').value=c.sink;$('ck').value=c.ckptEvery;
 try{await f();render(await api('GET','/api/s/state'));$('story').innerHTML=t}catch(e){toast(e.message)}});
start().catch(e=>toast(e.message));

const _q=new URLSearchParams(location.search).get('s');if(_q)setTimeout(()=>{const b=document.querySelector('[data-s="'+CSS.escape(_q)+'"]');b&&b.click()},400);
