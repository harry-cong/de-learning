// lab8.html 전용 스크립트 (CSP script-src 'self'를 위해 인라인에서 분리)
const RN={vol_total:['행 수(전체) vs 기준선','±%'],vol_seg:['행 수(OS별) vs 기준선','±%'],null:['campaign_id null 비율','> %'],dup:['event_id 중복 비율','> %'],fresh:['파티션 도착 지연','> 시간'],range:['cost 중앙값 vs 지난주','배 이상 차이'],accepted:['country 허용값 위반 비율','> %']};
let R=null,defs=null;
function buildRules(rules){$('rules').innerHTML='<tr><th>켜기</th><th>규칙</th><th>문턱값</th><th>품질 차원</th></tr>'+Object.entries(rules).map(([k,v])=>`<tr><td><input type="checkbox" data-on="${k}" ${v.on?'checked':''}></td><td>${RN[k][0]}</td><td><input type="number" data-th="${k}" value="${v.th}" step="${k==='range'?0.5:1}"> ${RN[k][1]}</td><td class="mut">${{vol_total:'완전성',vol_seg:'완전성',null:'완전성·유효성',dup:'유일성',fresh:'적시성',range:'정확성',accepted:'유효성'}[k]}</td></tr>`).join('')}
function cfg(){const rules={};document.querySelectorAll('[data-on]').forEach(x=>rules[x.dataset.on]={on:x.checked,th:+document.querySelector(`[data-th="${x.dataset.on}"]`).value});
 const inc={};document.querySelectorAll('[data-inc]').forEach(x=>inc[x.dataset.inc]=x.checked);return {rules,inc,baseline:$('base').value,wap:$('wap').checked}}
function render(r){R=r;
 if(!defs){defs=r.incDefs;$('incs').innerHTML=Object.entries(defs).map(([k,n])=>`<label class="chk"><input type="checkbox" data-inc="${k}" checked> ${n}</label>`).join('');buildRules(r.rules)}
 const keys=Object.keys(RN),W=10.8,X=i=>140+i*W;let h='';
 r.hours.forEach((o,i)=>{if(o.bad)h+=`<rect x="${X(i)}" y="18" width="${W}" height="${keys.length*30}" fill="#fecaca" opacity=".55"/>`;if(o.promo)h+=`<rect x="${X(i)}" y="18" width="${W}" height="${keys.length*30}" fill="none" stroke="#2563eb" stroke-width="1.5"/>`;});
 keys.forEach((k,j)=>{const y=18+j*30;h+=`<text x="134" y="${y+19}" text-anchor="end" font-size="11">${RN[k][0].replace(/ vs .*/,'')}</text><line x1="140" x2="${X(72)}" y1="${y+30}" y2="${y+30}" stroke="#ddd"/>`;
   if(!r.rules[k].on){h+=`<text x="${X(36)}" y="${y+19}" text-anchor="middle" font-size="11" class="mut">(꺼짐)</text>`;return}
   r.hours.forEach((o,i)=>{if(o.alerts[k]){const fa=o.falseA.includes(k);h+=`<rect x="${X(i)+1}" y="${y+6}" width="${W-2}" height="18" rx="2" fill="${fa?'#f59e0b':'#16a34a'}"><title>${o.name} ${RN[k][0]}</title></rect>`}})});
 const yb=18+keys.length*30;h+=`<text x="134" y="${yb+16}" text-anchor="end" font-size="11">공개 보류</text>`;r.hours.forEach((o,i)=>{if(o.blocked)h+=`<rect x="${X(i)+1}" y="${yb+4}" width="${W-2}" height="16" fill="#7c3aed"/>`});
 for(let d=0;d<=3;d++)h+=`<text x="${X(d*24)}" y="${yb+40}" font-size="11">12-${String(8+d).padStart(2,'0')} 00시</text><line x1="${X(d*24)}" x2="${X(d*24)}" y1="14" y2="${yb+26}" stroke="#999"/>`;
 $('tl').innerHTML=h;
 const det=r.incidents.filter(x=>x.detected).length;
 $('kpis').innerHTML=kpi('탐지한 장애',det+' / '+r.incidents.length,det===r.incidents.length?'ok':'bad')+kpi('오탐(규칙×시간)',r.falseAlarms,r.falseAlarms?'bad':'ok')+kpi('알림 울린 시간',r.alertHours+'시간')+kpi('틀린 데이터가 공개된 시간',r.badPublished+' / '+r.badHours,r.badPublished?'bad':'ok')+(r.wap?kpi('정상인데 보류된 시간',r.goodBlocked,r.goodBlocked?'bad':'ok'):'');
 $('inctbl').innerHTML='<table><tr><th>장애</th><th>기간</th><th>탐지</th><th>지연</th><th>잡은 규칙</th><th>잡을 수 있는 규칙</th></tr>'+r.incidents.map(x=>`<tr><td>${x.name}</td><td>${x.from} ~ ${x.to}</td><td class="${x.detected?'ok':'bad'}">${x.detected?'탐지':'놓침'}</td><td>${x.delay==null?'–':x.delay+'시간'}</td><td>${x.by.map(b=>RN[b][0]).join(', ')||'–'}</td><td class="mut">${x.catchers.map(b=>RN[b][0]).join(', ')}</td></tr>`).join('')+'</table>';
 const v=[];const miss=r.incidents.filter(x=>!x.detected);
 if(miss.length)v.push('놓친 장애: '+miss.map(x=>`<b>${x.name}</b>`).join(', ')+'. 표의 "잡을 수 있는 규칙"을 켜 보세요.');
 const ios=r.incidents.find(x=>x.k==='ios_drop');if(ios&&!ios.detected&&r.rules.vol_total.on&&!r.rules.vol_seg.on)v.push('iOS 유실은 iOS가 전체의 30%뿐이라 <b>전체 행 수는 약 20%만 줄어</b> ±30% 규칙에 걸리지 않습니다. <b>세그먼트(OS)별</b>로 보면 −65%로 확연합니다.');
 if(r.baseline==='static'&&r.falseAlarms>5)v.push('고정 기준선은 새벽(트래픽 적음)과 저녁(많음)의 차이를 장애로 착각합니다. 광고 트래픽처럼 <b>하루 주기가 뚜렷한 지표</b>는 같은 요일·같은 시각과 비교해야 합니다.');
 const promo=r.hours.find(o=>o.promo);if(promo&&promo.falseA.length)v.push(`${r.promo} 프로모션(+45%)이 오탐을 냈습니다. 마케팅 일정 같은 <b>예정된 이벤트를 알림 시스템에 주석으로 등록</b>해 억제하는 것이 일반적입니다.`);
 if(r.wap)v.push(`WAP를 켜서 규칙이 울린 파티션은 리포트·정산에 공개하지 않았습니다. 틀린 데이터가 공개된 시간이 ${r.badPublished}시간으로 줄었습니다. 대신 <b>오탐이 곧 데이터 지연</b>이 되므로 차단 규칙은 신뢰도 높은 것만 고릅니다.`);
 $('verdict').innerHTML=v.join('<br>')||'<span class="ok">모든 장애를 오탐 없이 잡았습니다.</span>';
}
const go=()=>api('POST','/api/q/run',defs?cfg():{}).then(render).catch(e=>toast(e.message));$('go').onclick=go;
const setR=(o,base,wap)=>{const d={vol_total:[1,30],vol_seg:[0,30],null:[1,1],dup:[1,1],fresh:[1,2],range:[0,3],accepted:[0,1]};Object.assign(d,o);
 for(const k in d){document.querySelector(`[data-on="${k}"]`).checked=!!d[k][0];document.querySelector(`[data-th="${k}"]`).value=d[k][1]}$('base').value=base||'seasonal';$('wap').checked=!!wap};
const SC={1:[{},null,false,'기본 규칙(전체 행 수, null, 중복, 지연)만 켰습니다. null·중복·지연은 즉시 잡지만 <b>iOS 유실, country 표기 변경, 단위 변경</b>은 놓칩니다. 셋 다 "행은 들어오고 null도 아닌" 조용한 장애입니다.'],
 2:[{},'static',false,'기준선을 "지난 7일 전체 중앙값"으로 바꾸자 매일 밤·저녁마다 행 수 규칙이 울립니다. 이런 알림이 며칠 이어지면 담당자는 알림을 무시하게 되고(alert fatigue), 진짜 장애도 묻힙니다.'],
 3:[{vol_seg:[1,30],range:[1,3],accepted:[1,1]},null,false,'OS별 행 수, 비용 중앙값 범위, country 허용값 규칙을 더해 6개 장애를 모두 잡았습니다. 남은 오탐은 프로모션 하나입니다. 규칙은 "<b>무엇이 조용히 틀릴 수 있는가</b>"를 장애 회고에서 하나씩 추가하며 쌓아 갑니다.'],
 4:[{vol_total:[1,10],vol_seg:[1,10],range:[1,3],accepted:[1,1],fresh:[1,1]},null,false,'문턱값을 10%, 지연 1시간으로 조였습니다. 탐지는 같지만 정상 변동과 가끔 있는 정상 지연까지 울려 오탐이 늘었습니다. 문턱값은 과거 데이터에 돌려 보며(backtest) 정합니다.'],
 5:[{vol_seg:[1,30],range:[1,3],accepted:[1,1]},null,true,'Write-Audit-Publish: 배치가 결과를 <b>스테이징에 쓰고(Write) → 검사하고(Audit) → 통과하면 공개(Publish)</b>합니다. 틀린 데이터가 리포트·정산으로 나간 시간이 크게 줄었습니다. 보라색 막대(보류) 중 프로모션 시각은 정상 데이터를 막은 경우입니다.']};
document.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{const[o,base,wap,t]=SC[b.dataset.s];if(!defs)await go();setR(o,base,wap);document.querySelectorAll('[data-inc]').forEach(x=>x.checked=true);await go();$('story').innerHTML=t});
// 스키마 호환성 (Avro 해석 규칙 요약)
const CR={
 add_def:{B:[1,'새 reader(v2)가 옛 데이터(v1)를 읽을 때 os가 없으면 기본값 "unknown"을 씁니다.'],F:[1,'옛 reader(v1)는 모르는 필드 os를 무시합니다.']},
 add_nodef:{B:[0,'새 reader(v2)가 옛 데이터를 읽을 때 os 값이 없고 기본값도 없어 읽을 수 없습니다. → 기본값을 주세요.'],F:[1,'옛 reader는 os를 무시하므로 문제없습니다.']},
 rm_def:{B:[1,'새 reader는 device를 모르므로 옛 데이터의 device를 무시합니다.'],F:[1,'옛 reader(v1)가 새 데이터를 읽을 때 device가 없지만 v1에 기본값 "unknown"이 있어 채웁니다.']},
 rm_nodef:{B:[1,'새 reader는 country를 무시합니다.'],F:[0,'옛 reader(v1)는 country가 필수(기본값 없음)인데 새 데이터에 없어 읽기 실패. 아직 업그레이드 안 된 컨슈머가 전부 깨집니다.']},
 rename:{B:[0,'Avro는 이름으로 필드를 맞춥니다. 새 reader는 campaignId를 찾는데 옛 데이터엔 campaign_id만 있어 실패(aliases를 주면 해결).'],F:[0,'옛 reader는 campaign_id를 찾는데 새 데이터엔 없어 실패. 이름 변경은 "새 필드 추가 → 양쪽 채우기 → 옛 필드 제거"의 여러 단계로 합니다.']},
 widen:{B:[1,'새 reader(long)가 옛 데이터(int)를 읽는 것은 타입 승격으로 허용됩니다.'],F:[0,'옛 reader(int)는 새 데이터(long)를 읽을 수 없습니다(값이 잘릴 수 있음).']},
 tostr:{B:[0,'long → string 승격 규칙은 없습니다.'],F:[0,'string → long도 불가. 타입이 바뀌면 새 필드(cost_text 등)로 추가합니다.']},
 nullable:{B:[1,'새 reader(union)가 옛 데이터(string)를 읽는 것은 union의 string 가지로 해석됩니다.'],F:[0,'옛 reader(string)는 새 데이터의 null을 읽을 수 없습니다. 새 프로듀서가 null을 쓰는 순간 옛 컨슈머가 실패합니다.']}};
$('chk').onclick=()=>{const c=CR[$('chg').value],m=$('cmode').value;const need=m==='FULL'?['B','F']:m==='BACKWARD'?['B']:['F'];const ok=need.every(k=>c[k][0]);
 const dep={BACKWARD:'BACKWARD는 "새 스키마로 옛 데이터를 읽을 수 있다"는 보장이므로 <b>컨슈머를 먼저</b> 배포하고 프로듀서를 나중에 배포합니다.',FORWARD:'FORWARD는 "옛 스키마로 새 데이터를 읽을 수 있다"는 보장이므로 <b>프로듀서를 먼저</b> 배포해도 기존 컨슈머가 깨지지 않습니다.',FULL:'FULL은 양방향이 모두 되므로 배포 순서가 자유롭습니다. 대신 허용되는 변경이 가장 적습니다(기본값 있는 필드의 추가·삭제 정도).'}[m];
 $('cres').innerHTML=`<b class="${ok?'ok':'bad'}">${ok?'✔ 등록 허용':'✘ 등록 거부'}</b> (${m})<br>BACKWARD 관점: ${c.B[0]?'✔':'✘'} ${c.B[1]}<br>FORWARD 관점: ${c.F[0]?'✔':'✘'} ${c.F[1]}<br><span class="mut">${dep}</span>`};
go().then(()=>{const q=new URLSearchParams(location.search).get('s');if(q){const b=document.querySelector('[data-s="'+CSS.escape(q)+'"]');b&&b.click()}});
$('chk').click();
