// lab7.html 전용 스크립트 (CSP script-src 'self'를 위해 인라인에서 분리)
const A=(p,b)=>api('POST','/api/ad/'+p,b);const wonN=n=>Math.round(n).toLocaleString('ko-KR')+'원';
// pacing
function pRender(r){const W=820,H=240,X=t=>60+t/287*W,max=Math.max(r.budget*1.35,...r.spend),Y=v=>260-v/max*H;
 const maxO=Math.max(...r.opp),YO=v=>260-v/maxO*70;
 const line=(arr,col,dash)=>`<polyline fill="none" stroke="${col}" stroke-width="2" ${dash?'stroke-dasharray="5 4"':''} points="${arr.map((v,t)=>v==null?'':X(t)+','+Y(v)).join(' ')}"/>`;
 let h=`<polygon fill="#a78bfa" opacity=".3" points="${X(0)},260 ${r.opp.map((v,t)=>X(t)+','+YO(v)).join(' ')} ${X(287)},260"/>`;
 for(let k=0;k<=24;k+=3)h+=`<line x1="${X(k*12)}" x2="${X(k*12)}" y1="20" y2="260" stroke="#ccc" stroke-dasharray="2"/><text x="${X(k*12)}" y="276" text-anchor="middle" font-size="11">${k}시</text>`;
 h+=`<line x1="60" x2="${60+W}" y1="${Y(r.budget)}" y2="${Y(r.budget)}" stroke="#dc2626" stroke-width="1.5"/><text x="56" y="${Y(r.budget)+4}" text-anchor="end" font-size="11">예산</text>`;
 if(r.target[0]!=null)h+=line(r.target,'#9ca3af',true);
 h+=line(r.observed,'#f59e0b',true)+line(r.spend,'#2563eb');
 h+=`<polyline fill="none" stroke="#16a34a" stroke-width="1.2" opacity=".8" points="${r.p.map((v,t)=>X(t)+','+(260-v*60)).join(' ')}"/><text x="${60+W+4}" y="204" font-size="10" fill="#16a34a" style="fill:#16a34a">p=1</text>`;
 h+=`<text x="60" y="14" font-size="11" class="mut">세로: 누적 지출(원) · 아래 보라 영역: 시간대별 노출 기회 · 초록선: 스로틀 p(0~1)</text>`;
 $('pchart').innerHTML=h;const S=r.summary;
 $('pk').innerHTML=kpi('최종 지출',wonN(S.spend))+kpi('예산 초과',S.over?wonN(S.over)+` (${S.overPct}%)`:'없음',S.over>r.budget*0.02?'bad':'ok')+kpi('예산 소진 시각',S.exhaust||'소진 안 됨')+kpi('저녁 18~22시 노출 점유',S.peakShare+'%')+kpi('노출 수',fmt(S.imps));
 const v=[];
 if(r.mode==='asap')v.push(`ASAP는 아침 <b>${S.exhaust}</b>에 예산을 다 써서 사용자가 가장 많은 저녁에는 광고가 하나도 나가지 않습니다. 광고주는 보통 하루 전체에 고르게 노출되기를 원합니다.`);
 if(S.over>r.budget*0.02)v.push(`예산을 <b class="bad">${S.overPct}%</b> 초과했습니다. 컨트롤러가 <b>${r.lagMin}분 전 누적 지출</b>을 보고 판단하기 때문에, 예산을 다 쓴 뒤에도 그 사실을 알 때까지 계속 입찰합니다. 초과분은 보통 플랫폼이 떠안습니다(광고주에게는 예산까지만 청구).`);
 if(r.lagMin&&r.mode!=='asap'&&!r.compensate)v.push('초록선(p)이 크게 출렁이는 것은 <b>지연된 피드백 때문에 생기는 진동</b>입니다: 덜 쓴 것처럼 보여 p를 올리고 → 나중에 많이 쓴 것을 보고 p를 0으로 내립니다.');
 if(r.compensate)v.push('보정을 켜면 컨트롤러가 "최근 지연 구간 동안 내가 내린 스로틀 결정 × 예측 트래픽"으로 아직 집계되지 않은 지출을 추정해 더합니다. 광고 서버가 자기 결정을 알고 있다는 점을 이용한 것이고, 실제로는 노드별 예산 할당(lease)과 함께 씁니다.');
 if(r.mode!=='asap'&&!S.over&&S.exhaust==='23:55')v.push('목표 곡선을 잘 따라가며 하루 끝에 예산을 정확히 소진했습니다.');
 if(+$('psur').value>0&&r.mode!=='asap')v.push(`저녁 트래픽이 예측보다 ${$('psur').value}% 많았습니다. 컨트롤러는 예측 기준으로 p를 정했으므로 저녁에 생각보다 빨리 써 버렸고, 피드백으로 p를 낮춰 예산은 지켰지만 저녁 기회 중 점유율이 낮아졌습니다. pacing의 정확도는 결국 <b>트래픽 예측</b>(같은 요일·시간대의 과거 데이터)과 <b>피드백 지연</b>에 달려 있습니다.`);
 $('pv').innerHTML=v.join('<br>');}
const pcfg=()=>({mode:$('pm').value,lagMin:+$('plag').value,compensate:$('pcomp').checked,surprise:+$('psur').value,budget:+$('pbud').value});
const prun=()=>A('pacing',pcfg()).then(pRender).catch(e=>toast(e.message));$('prun').onclick=prun;
const PS={1:{pm:'asap',plag:0,pcomp:false,psur:0},2:{pm:'shaped',plag:0,pcomp:false,psur:0},3:{pm:'shaped',plag:60,pcomp:false,psur:0},4:{pm:'shaped',plag:60,pcomp:true,psur:0},5:{pm:'shaped',plag:30,pcomp:true,psur:100}};
document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{const o=PS[b.dataset.p];for(const k in o){if(k==='pcomp')$(k).checked=o[k];else $(k).value=o[k]}prun()});
// freq cap
function fRender(r){const keys=Object.keys(r.hist).sort((a,b)=>parseInt(a)-parseInt(b));const max=Math.max(...Object.values(r.hist));const bw=Math.min(70,820/keys.length-6);
 let h='';keys.forEach((k,i)=>{const v=r.hist[k],x=60+i*(bw+6),hh=v/max*160;const over=parseInt(k)>r.K;
  h+=`<rect x="${x}" y="${190-hh}" width="${bw}" height="${hh}" fill="${over?'#dc2626':'#2563eb'}" rx="3"/><text x="${x+bw/2}" y="${185-hh}" text-anchor="middle" font-size="11">${v}</text><text x="${x+bw/2}" y="206" text-anchor="middle" font-size="11">${k}회</text>`});
 h+=`<text x="60" y="224" font-size="11" class="mut">가로: 사용자 1명이 하루에 본 노출 수 · 세로: 사용자 수 · 빨강: 한도(K=${r.K}) 초과</text>`;$('fchart').innerHTML=h;
 $('fk2').innerHTML=kpi('광고 요청',fmt(r.requests))+kpi('노출',fmt(r.imps))+kpi('한도 초과 노출',fmt(r.over)+` (${r.overPct}%)`,r.over?'bad':'ok')+kpi('한도 넘긴 사용자',fmt(r.usersOver))+kpi('한도로 막은 요청',fmt(r.blocked));
 const v={atomic:'모든 노드가 같은 Redis 키(<code>fc:{ad_key}:{campaign}:{날짜}</code>)에서 "읽고 비교하고 증가"를 한 번에(Lua 스크립트) 하므로 한도를 정확히 지킵니다. 대가는 요청마다 Redis 왕복(약 1ms)과 Redis 장애 시 정책(차단할지 허용할지)입니다.',
  async:`노출 이벤트가 파이프라인을 거쳐 ${r.L}초 뒤에 카운터에 반영됩니다. 피드 스크롤처럼 <b>몇 초 사이에 요청이 몰리면</b> 카운터가 아직 0이라 연속으로 통과합니다. 지연을 0~5초로 줄여 비교해 보세요. 현실 해법은 "요청 시점에 원자적으로 예약 증가 + 이벤트로 보정"입니다.`,
  local:`노드 ${r.M}대가 각자 세기 때문에 한 사용자가 최대 K×N = ${r.K*r.M}번까지 볼 수 있습니다. 같은 사용자의 요청을 같은 노드로 보내는 <b>sticky 라우팅</b>(ad_key 해시)이면 로컬로도 정확해지지만 노드 장애·재배치 때 카운트를 잃습니다.`};
 $('fv').innerHTML=v[r.mode];}
const frun=()=>A('freqcap',{mode:$('fm').value,cap:+$('fk').value,nodes:+$('fn').value,lagSec:+$('fl').value}).then(fRender).catch(e=>toast(e.message));$('frun').onclick=frun;
// attribution
const MN={last_click:'라스트 클릭',first_click:'퍼스트 클릭',linear:'선형(클릭 균등 분배)',last_touch_vt:'라스트 터치(뷰스루 포함)'};
function aRender(r){
 $('ak').innerHTML=kpi('리포트에 잡힌 포스트백',fmt(r.totalConv))+kpi('집계한 전환',fmt(r.used))+kpi('제거한 중복',fmt(r.dupCount))+kpi('기여 못 받은 전환(라스트 클릭)',fmt(r.unattr.last_click));
 $('atbl').innerHTML='<table><tr><th>모델</th>'+r.campaigns.map(c=>`<th>${c}</th>`).join('')+'<th>미기여</th></tr>'+Object.keys(r.models).map(m=>`<tr><td>${MN[m]}</td>${r.campaigns.map(c=>`<td>${r.models[m][c]||0}</td>`).join('')}<td class="mut">${r.unattr[m]}</td></tr>`).join('')+'</table>';
 const max=Math.max(...r.lagHist);let h='';r.lagHist.forEach((v,i)=>{const x=60+i*74,hh=v/max*120;h+=`<rect x="${x}" y="${140-hh}" width="60" height="${hh}" fill="#7c3aed" rx="3"/><text x="${x+30}" y="${135-hh}" text-anchor="middle" font-size="11">${v}</text><text x="${x+30}" y="156" text-anchor="middle" font-size="11">${i<10?i+'일':'10일+'}</text>`});
 h+='<text x="60" y="174" font-size="11" class="mut">전환이 마지막 접점(노출·클릭) 후 며칠 만에 들어왔는가 → 리포트 숫자가 며칠 동안 계속 바뀌는 이유</text>';$('achart').innerHTML=h;
 const v=[`같은 전환인데 모델에 따라 캠페인별 숫자가 다릅니다. 뷰스루를 포함하면 클릭이 적은 <b>A(브랜딩형)</b>의 기여가 크게 늘어납니다. 라스트 클릭은 마지막에 잡는 <b>E(리타게팅)</b>에 유리합니다.`];
 if(+r.after<30)v.push(`캠페인 종료 후 ${r.after}일 시점이라 아직 들어오지 않은 전환이 많습니다. 리포트는 "<b>N일 후 확정</b>"이라고 표시해야 합니다.`);
 if(!r.dedup)v.push('<b class="bad">중복 제거를 끄자</b> 같은 order_id의 포스트백이 두 번 집계되었습니다. MMP·광고주 서버는 재시도 때 같은 전환을 다시 보내므로 order_id(또는 transaction_id)로 걸러야 합니다.');
 $('av').innerHTML=v.join('<br>');}
const arun=()=>A('attribution',{clickWin:+$('acw').value,viewWin:+$('avw').value,after:+$('aaf').value,dedup:$('adp').checked}).then(aRender).catch(e=>toast(e.message));$('arun').onclick=arun;
// ivt
const KN={normal:'정상',heavy:'정상(헤비 유저)',datacenter:'봇: 데이터센터',flood:'봇: 클릭 폭탄',injection:'봇: 클릭 인젝션',sophisticated:'봇: 정교한(SIVT)'};
function iRender(r){
 $('ik').innerHTML=kpi('정밀도(잡은 것 중 진짜 봇)',r.precision+'%')+kpi('재현율(봇 중 잡은 비율)',r.recall+'%')+kpi('막은 부정 비용',wonN(r.blockedBad))+kpi('잘못 막은 정상 비용',wonN(r.blockedGood),r.blockedGood?'bad':'ok')+kpi('놓친 봇 클릭',fmt(r.fn),r.fn?'bad':'ok');
 $('itbl').innerHTML='<table><tr><th>유형</th><th>클릭</th><th>무효 처리</th><th>비율</th></tr>'+Object.entries(r.kinds).map(([k,v])=>`<tr><td>${KN[k]}</td><td>${fmt(v.total)}</td><td>${fmt(v.flagged)}</td><td class="${v.bad?(v.flagged/v.total>0.9?'ok':'bad'):(v.flagged?'bad':'ok')}">${(v.flagged/v.total*100).toFixed(0)}%</td></tr>`).join('')+'</table>';
 const v=['규칙을 조이면 재현율은 오르지만 헤비 유저·오클릭 같은 <b>정상 클릭까지 무효</b>가 되어 매체(퍼블리셔) 수익을 깎습니다. 그래서 실시간 규칙은 확실한 것(데이터센터 IP, 봇 UA)만 막고, 애매한 것은 <b>정산 전 배치 분석</b>에서 판정해 청구에서 빼는 2단 구조를 씁니다.'];
 if(r.kinds.sophisticated&&r.kinds.sophisticated.flagged/r.kinds.sophisticated.total<0.2)v.push('<b>정교한 봇</b>은 단순 규칙으로 거의 잡히지 않습니다. 기기·IP·매체 간 그래프 분석, 전환 품질(설치 후 활동이 없음), ML 모델이 필요한 영역입니다.');
 $('iv').innerHTML=v.join('<br>');}
const irun=()=>A('ivt',{dc:$('idc').checked,ua:$('iua').checked,freq:+$('ifr').value,fast:+$('ifa').value}).then(iRender).catch(e=>toast(e.message));$('irun').onclick=irun;
prun();frun();arun();irun();
const q=new URLSearchParams(location.search).get('s');if(q){setTimeout(()=>{const b=document.querySelector('[data-p="'+CSS.escape(q)+'"]');if(b)b.click();else if(q[0]==='f'){$('fm').value=q.slice(1)||'async';frun()}},300)}
