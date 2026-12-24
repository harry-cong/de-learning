// lab1.html 전용 스크립트 (CSP script-src 'self'를 위해 인라인에서 분리)
const val=id=>$(id).type==='checkbox'?$(id).checked:+$(id).value;
async function gen(){
  const r=await api('POST','/api/e/generate',{n:val('n'),ctr:val('ctr'),cvr:val('cvr'),loss:val('loss'),dupPct:val('dup'),copyDims:val('copy')});
  $('sum').innerHTML=kpi('impression',fmt(r.impressions))+kpi('click(수신, 중복 포함)',fmt(r.clicks))+kpi('click(고유 event_id)',fmt(r.uniqueClicks))+kpi('conversion',fmt(r.conversions));
  await rep()}
async function rep(){
  const r=await api('POST','/api/e/report',{by:$('by').value,mode:$('mode').value,dedup:val('dedup')});
  const inflate=r.billedClicks-r.trueClicks;
  let h=`<div class="kpis">${kpi('과금 대상 클릭 수',fmt(r.billedClicks),inflate>0?'bad':'ok')}${kpi('실제 고유 클릭',fmt(r.trueClicks))}${kpi('이중 과금 건수',fmt(Math.max(0,inflate)),inflate>0?'bad':'ok')}${kpi('조인 실패(고아) 클릭',fmt(r.orphan),r.orphan?'bad':'')}</div>`;
  if(r.unavailable)h+=`<div class="card bad-box"><b>이 조합은 계산할 수 없습니다.</b> placement는 impression에만 있고, 독립 집계에서는 click이 placement를 모릅니다. → <b>request_id 조인</b>을 쓰거나 click 이벤트에 placement를 복사(1단계 체크박스)해야 합니다.</div>`;
  h+=`<div class="tbl"><table><tr><th>${$('by').value}</th><th>impression</th><th>click(리포트)</th><th>click(실제)</th><th>CTR(리포트)</th><th>CTR(실제)</th></tr>`+
   r.rows.map(x=>{const bad=x.clk!==null&&x.clk!==x.trueClk;return `<tr><td>${x.key}</td><td>${fmt(x.imp)}</td><td class="${bad?'bad':''}">${fmt(x.clk)}</td><td>${fmt(x.trueClk)}</td><td class="${bad?'bad':''}">${x.ctr==null?'–':x.ctr.toFixed(2)+'%'}</td><td>${x.trueCtr.toFixed(2)}%</td></tr>`}).join('')+'</table></div>';
  $('out').innerHTML=h}
const S={
 1:[{n:4000,ctr:4,cvr:10,loss:0,dup:15,copy:false},{by:'campaign',mode:'agg',dedup:false},'클릭의 15%가 클라이언트 재전송으로 두 번 수신되었습니다. dedup 없이 COUNT하면 <b>과금 대상 클릭이 실제보다 많습니다</b>(이중 과금). 아래에서 "event_id로 중복 제거"를 체크하고 갱신해 보세요.'],
 2:[{n:4000,ctr:4,cvr:10,loss:0,dup:0,copy:false},{by:'placement',mode:'agg',dedup:false},'placement는 impression에만 있는 차원이라 독립 집계로는 placement별 클릭을 셀 수 없습니다. 방식을 "request_id 조인"으로 바꾸면 계산됩니다.'],
 3:[{n:4000,ctr:4,cvr:10,loss:25,dup:0,copy:false},{by:'placement',mode:'join',dedup:false},'클릭의 25%가 request_id를 잃었습니다. 조인 기반 리포트는 그만큼 클릭을 <b>고아(orphan)</b>로 버려 CTR이 실제보다 낮게 나옵니다. 그런데 방식을 "독립 집계"+campaign 기준으로 바꾸면 영향이 없습니다. 즉 <b>조인이 필요한 분석만 유실에 취약</b>합니다.'],
 4:[{n:4000,ctr:4,cvr:10,loss:25,dup:0,copy:true},{by:'placement',mode:'agg',dedup:false},'click에 placement를 복사해 두면 request_id가 유실되어도 독립 집계로 placement별 클릭을 정확히 셉니다. 자주 쓰는 차원을 이벤트에 복사(비정규화)하면 조인 의존·유실 위험이 줄어듭니다.']};
document.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{const[g,r,t]=S[b.dataset.s];
 $('n').value=g.n;$('ctr').value=g.ctr;$('cvr').value=g.cvr;$('loss').value=g.loss;$('dup').value=g.dup;$('copy').checked=g.copy;
 $('by').value=r.by;$('mode').value=r.mode;$('dedup').checked=r.dedup;$('story').innerHTML=t;
 try{await gen()}catch(e){toast(e.message)}});
$('gen').onclick=()=>gen().catch(e=>toast(e.message));$('rep').onclick=()=>rep().catch(e=>toast(e.message));
['by','mode','dedup'].forEach(i=>$(i).onchange=()=>rep().catch(()=>{}));
gen().catch(e=>toast(e.message));

const _q=new URLSearchParams(location.search).get('s');if(_q)setTimeout(()=>{const b=document.querySelector('[data-s="'+CSS.escape(_q)+'"]');b&&b.click()},400);
