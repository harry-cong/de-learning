// lab5.html 전용 스크립트 (CSP script-src 'self'를 위해 인라인에서 분리)
const fmtB=b=>b>=1e12?(b/1e12).toFixed(2)+' TB':b>=1e9?(b/1e9).toFixed(2)+' GB':b>=1e6?(b/1e6).toFixed(1)+' MB':b>=1e3?(b/1e3).toFixed(1)+' KB':b+' B';
const fmtMs=ms=>ms>=60000?(ms/60000).toFixed(1)+'분':ms>=1000?(ms/1000).toFixed(1)+'초':ms+'ms';
let info=null;
function renderInfo(i){info=i;
 if(!$('df').options.length){i.dts.forEach((d,k)=>{$('df').add(new Option(d,k));$('dtt').add(new Option(d,k))});$('df').value=0;$('dtt').value=i.days-1;
   $('cols').innerHTML=i.cols.map(c=>`<label class="chk"><input type="checkbox" value="${c}" ${['event_id','event_time','campaign_id','event_type'].includes(c)?'checked':''}>${c}</label>`).join('')}
 $('kpis').innerHTML=kpi('① 행 저장',fmtB(i.rowStore.bytes))+kpi('② 컬럼 파일',fmtB(i.L2.total)+` <small>(${(i.rowStore.bytes/i.L2.total).toFixed(1)}배 작음)</small>`)+kpi('③ +dt 파티션',fmtB(i.L3.total)+` <small>파일 ${i.L3.files}</small>`)+kpi('④ +정렬',fmtB(i.L4.total)+` <small>row group ${i.L4.rowGroups}</small>`);
 $('coltbl').innerHTML='<table><tr><th>열</th><th>인코딩 전(PLAIN)</th><th>저장 크기</th><th>압축비</th><th>주로 쓰인 인코딩</th></tr>'+i.L4.cols.map(c=>`<tr><td>${c.name}</td><td>${fmtB(c.plain)}</td><td>${fmtB(c.bytes)}</td><td>${(c.plain/c.bytes).toFixed(1)}×</td><td>${c.enc}</td></tr>`).join('')+'</table>';
}
const q=()=>({agg:$('agg').value,groupBy:$('gb').value,dtFrom:$('df').value,dtTo:$('dtt').value,campaign:$('camp').value,eventType:$('et').value,eventId:$('eid').value,
  cols:[...document.querySelectorAll('#cols input:checked')].map(x=>x.value)});
function renderQ(r){
 $('sql').textContent=r.sql+`\n-- 필요한 열: ${r.need.join(', ')}  · 조건에 맞는 행: ${fmt(r.matched)}`;
 const P=r.plans,names={row:'① 행 저장',L2:'② 컬럼 파일',L3:'③ + dt 파티션',L4:'④ + 정렬·통계'};
 const max=Math.max(...Object.values(P).map(p=>p.bytes)),lg=b=>Math.max(1,Math.log10(b+1)/Math.log10(max+1)*100);
 $('plans').innerHTML='<tr><th>방식</th><th>읽는 양 (막대는 로그 눈금)</th><th>샘플 기준</th><th>10억 행 환산</th><th>파일</th><th>row group 읽음/건너뜀</th><th>예상 시간</th></tr>'+
  Object.entries(P).map(([k,p])=>`<tr><td><b>${names[k]}</b><br><small class="mut">${p.how}</small></td><td><div class="bar" style="width:${lg(p.bytes)}%;background:${k==='row'?'#dc2626':k==='L4'?'#16a34a':'#2563eb'}"></div></td><td>${fmtB(p.bytes)}</td><td>${fmtB(p.scaledBytes)}</td><td>${fmt(p.files)}${p.skippedFiles?` <small class="mut">(${fmt(p.skippedFiles)}개 제외)</small>`:''}</td><td>${k==='row'?'–':fmt(p.rowGroups)+' / '+fmt(p.skippedRG)}</td><td>${fmtMs(p.ms)}</td></tr>`).join('');
 const best=Object.entries(P).sort((a,b)=>a[1].ms-b[1].ms)[0];
 const v=[`가장 빠른 방식: <b>${names[best[0]]}</b> (${fmtMs(best[1].ms)}).`+(P.row.bytes>P.L2.bytes*2?` 행 저장 대비 컬럼 파일은 읽는 양이 <b>${(P.row.bytes/P.L2.bytes).toFixed(0)}배</b> 적습니다.`:'')];
 if(P.L3.skippedFiles)v.push(`dt 조건 덕분에 ③④는 파일 <b>${P.L3.skippedFiles}개</b>를 아예 열지 않았습니다(파티션 프루닝).`);
 if(P.L4.skippedRG)v.push(`④는 row group min/max를 보고 <b>${P.L4.skippedRG}개</b>를 건너뛰었습니다. 정렬되어 있어서 campaign_id 범위가 row group마다 좁기 때문입니다.`);
 if(P.L3.files>=200){const open=P.L3.files*20;v.push(`<b class="bad">파일이 ${fmt(P.L3.files)}개</b>: 파일을 여는 데만 약 ${fmtMs(open)}가 들고(예상 시간의 ${Math.round(open/P.L3.ms*100)}%), row group이 작아져 인코딩 효율도 떨어졌습니다(작은 파일 문제). 컴팩션으로 파일을 합쳐야 합니다.`)}
 if(P.row.bytes<P.L4.bytes)v.push('이번 질의는 <b>행 저장이 이겼습니다</b>: 키로 한 행을 찾는 일은 B-tree 인덱스가 있는 OLTP의 영역입니다. 컬럼 파일은 event_id가 정렬되어 있지 않아 모든 파일의 event_id 열을 읽어야 합니다(실제로는 블룸 필터로 일부 완화).');
 $('verdict').innerHTML=v.join('<br>');
 const R=r.result;$('result').innerHTML='<table><tr>'+R.columns.map(c=>`<th>${c}</th>`).join('')+'</tr>'+R.rows.map(x=>'<tr>'+x.map(c=>`<td>${c}</td>`).join('')+'</tr>').join('')+'</table>'+(R.groupCount>12?`<p class="mut">상위 12개 / 전체 ${R.groupCount}그룹</p>`:'');
}
const go=()=>api('POST','/api/st/query',q()).then(renderQ).catch(e=>toast(e.message));
$('go').onclick=go;
$('rebuild').onclick=()=>{$('rebuild').disabled=true;api('POST','/api/st/reset',{filesPerPart:+$('fpp').value,rgRows:+$('rg').value}).then(i=>{renderInfo(i);return go()}).catch(e=>toast(e.message)).finally(()=>$('rebuild').disabled=false)};
const set=o=>{const d={agg:'count',gb:'',df:0,dtt:13,camp:'',et:'',eid:''};Object.assign(d,o);for(const k in d)$(k).value=d[k]};
const SC={
 1:[{agg:'sum_cost',gb:'campaign_id'},4,'14일 전체에서 캠페인별 비용 합계입니다. 필요한 열은 <b>campaign_id, cost_micros 두 개</b>뿐이라 컬럼 파일(②)은 16열 중 2열만 읽습니다. 행 저장(①)은 user_agent·page_url 같은 큰 문자열 열까지 전부 읽어야 해서 수십 배 느립니다. 이것이 분석 쿼리에 컬럼 저장을 쓰는 첫 번째 이유입니다.'],
 2:[{agg:'count',gb:'event_type',df:3,dtt:3},4,'하루(12-04)치만 봅니다. ②는 파티션이 없어서 14일치 파일을 전부 열고 dt 열까지 읽어 걸러냅니다. ③④는 <code>dt=2026-12-04/</code> 디렉터리의 파일만 열고 나머지 13일치는 <b>목록에서부터 제외</b>합니다. 파티션 키는 거의 모든 쿼리가 거는 조건(날짜)으로 정합니다.'],
 3:[{agg:'sum_cost',gb:'event_type',df:3,dtt:3,camp:7},4,'하루 + 캠페인 하나입니다. ③은 그날 파일을 전부 읽지만 ④는 파티션 안이 campaign_id 순으로 정렬되어 있어 row group마다 campaign_id의 min~max 범위가 좁고, 7번이 없는 row group은 <b>열지도 않고 건너뜁니다</b>. BigQuery 클러스터링, ClickHouse ORDER BY 키, Iceberg 정렬 순서가 같은 원리입니다.'],
 4:[{agg:'rows',eid:12345},4,'광고 서버가 "이 클릭 이벤트 한 건"을 찾는 질의입니다. 행 저장은 PK 인덱스로 페이지 4개만 읽고 끝나지만, 컬럼 파일은 event_id 열을 전부 훑어야 합니다. <b>한 건 조회·수정은 OLTP, 많은 행의 일부 열 집계는 OLAP</b>. 저장소를 하나로 끝낼 수 없는 이유입니다.'],
 5:[{agg:'count',gb:'event_type',df:3,dtt:3},400,'스트리밍 수집기가 1분마다 파일을 쓰면 하루 수백~수천 개의 작은 파일이 생깁니다. 시나리오 B와 같은 하루치 질의인데 파일 400개를 열어야 해서 <b>파일 여는 비용</b>이 크게 늘었고, 읽는 양도 늘었습니다. 파일 하나에 36행뿐이라 사전(dictionary)이 파일마다 반복되어 인코딩 효율이 떨어졌기 때문입니다(위 KPI의 저장 크기도 커짐). 결국 <b>파티션으로 13일치를 건너뛰고도 파티션이 없는 ②보다 느려졌습니다</b>. 실제로는 쿼리 계획 단계의 파일 목록·메타데이터 처리 부담도 함께 커집니다. 해결은 컴팩션(파일 병합)입니다. 확인한 뒤 파일 수를 4로 돌려 놓으세요.']};
document.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{const[o,f,t]=SC[b.dataset.s];set(o);
 try{if(+$('fpp').value!==f){$('fpp').value=f;renderInfo(await api('POST','/api/st/reset',{filesPerPart:f,rgRows:+$('rg').value}))}await go();$('story').innerHTML=t}catch(e){toast(e.message)}});
api('GET','/api/st/info').then(i=>{renderInfo(i);$('fpp').value=i.filesPerPart;$('rg').value=i.rgRows;
 const s=new URLSearchParams(location.search).get('s');if(s){const b=document.querySelector('[data-s="'+CSS.escape(s)+'"]');b&&b.click()}else go()}).catch(e=>toast(e.message));
