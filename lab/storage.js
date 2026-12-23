// 실습 5: 저장소 레이아웃 비교 (행 저장 vs 컬럼 저장 vs 파티션 vs 정렬+통계)
// 같은 샘플 광고 로그를 4가지 방식으로 "저장"했다고 가정하고, 질의별로 읽어야 하는 바이트·파일·row group을 계산한다.
// 인코딩 크기는 실제 값으로 계산(사전/RLE/델타/plain 중 최소). zstd 같은 범용 압축은 반영하지 않는다.
const {rng}=require('./rng');

const DAYS=14,N=200000,SCALE=5000,BASE=Date.UTC(2026,11,1)/1000;
const dtName=d=>'2026-12-'+String(d+1).padStart(2,'0');
const COLS=[
  // name, kind: id(고정폭 유일값) | hash(고정폭, 반복 있음) | num(정수, 폭) | str(문자열 풀 인덱스)
  {n:'event_id',k:'id',w:16} /* UUID처럼 무작위로 취급: PLAIN만 */,{n:'event_time',k:'num',w:8},{n:'dt',k:'num',w:4},{n:'event_type',k:'str'},
  {n:'campaign_id',k:'num',w:4},{n:'ad_id',k:'num',w:4},{n:'publisher_id',k:'num',w:4},{n:'country',k:'str'},
  {n:'device',k:'str'},{n:'os',k:'str'},{n:'ad_key',k:'hash',w:32},{n:'cost_micros',k:'num',w:8},
  {n:'bid_micros',k:'num',w:8},{n:'request_id',k:'id',w:16},{n:'user_agent',k:'str'},{n:'page_url',k:'str'}];
const CI={};COLS.forEach((c,i)=>CI[c.n]=i);

function buildData(seed){
  const r=rng(seed);
  const zipf=(n,s)=>{const u=r();return Math.min(n,Math.floor(Math.pow(u,s)*n)+1)};
  const pool={
    event_type:['impression','click','conversion'],
    country:['KR','US','JP','TW','VN','TH','ID','DE','GB','FR'],
    device:['mobile','desktop','tablet','ctv'],os:['android','ios','windows','macos','other'],
    user_agent:Array.from({length:400},(_,i)=>'Mozilla/5.0 (Linux; Android 1'+(i%5)+'; SM-'+(1000+i)+') AppleWebKit/537.36 (KHTML, like Gecko) Chrome/12'+(i%10)+'.0 Mobile Safari/537.36'.slice(0,40+(i*7)%60)),
    page_url:Array.from({length:3000},(_,i)=>'https://news.example.com/'+['sports','biz','life','tech','ent'][i%5]+'/article/'+(100000+i*37)+'?ref='+'abcdefghij'.slice(0,i%10)),
  };
  const col=COLS.map(()=>new Float64Array(N));
  let t=BASE;const step=DAYS*86400/N;
  for(let i=0;i<N;i++){
    t+=step*(0.5+r());                                  // 도착 시각(증가)
    let delay=r()<0.03?r()*172800:r()*20;                // 3%는 최대 2일 늦게 도착
    const et=Math.max(BASE,Math.floor(t-delay));
    const d=Math.min(DAYS-1,Math.floor((et-BASE)/86400));
    const typ=r()<0.9?0:(r()<0.92?1:2);
    const camp=zipf(200,2.2);
    const v=col;
    v[0][i]=i;v[1][i]=et;v[2][i]=d;v[3][i]=typ;v[4][i]=camp;v[5][i]=camp*10+Math.floor(r()*6);
    v[6][i]=zipf(5000,2.5);v[7][i]=r()<0.55?0:Math.floor(r()*10);v[8][i]=r()<0.78?0:Math.floor(r()*4);
    v[9][i]=v[8][i]===0?(r()<0.7?0:1):Math.floor(r()*5);v[10][i]=Math.floor(r()*50000);
    v[11][i]=typ===1?(10+Math.floor(r()*190))*10000:0;v[12][i]=(50+Math.floor(r()*450))*10000;
    v[13][i]=i;v[14][i]=Math.floor(Math.pow(r(),1.8)*400);v[15][i]=Math.floor(Math.pow(r(),1.5)*3000);
  }
  return {col,pool};
}

class StorageLab{
  constructor(){this.reset({})}
  reset(b){
    this.seed=+b.seed||7;this.filesPerPart=Math.min(400,Math.max(1,+b.filesPerPart||4));this.rgRows=Math.min(50000,Math.max(500,+b.rgRows||5000));
    if(!this.data||this.data.seed!==this.seed){this.data=buildData(this.seed);this.data.seed=this.seed}
    this.width=COLS.map(c=>c.k==='str'?this.data.pool[c.n].map(s=>s.length):null);
    this.rowBytes=null;this.buildLayouts();
  }
  w(ci,v){const c=COLS[ci];return c.k==='str'?this.width[ci][v]:c.w}
  // 컬럼 청크의 인코딩 크기: plain / dictionary+bitpack / RLE(dict 인덱스) / delta+bitpack 중 최소
  chunkSize(ci,idx){
    const v=this.data.col[ci],n=idx.length,c=COLS[ci];
    let plain=0,runs=0,prev=NaN,maxDelta=0;const seen=new Map();
    for(let j=0;j<n;j++){const x=v[idx[j]];plain+=this.w(ci,x);if(x!==prev)runs++;
      if(j&&c.k!=='str'){const dd=Math.abs(x-prev);if(dd>maxDelta)maxDelta=dd}prev=x;if(!seen.has(x))seen.set(x,1)}
    const d=seen.size,bits=Math.max(1,Math.ceil(Math.log2(Math.max(d,2))));
    let dictW=0;for(const x of seen.keys())dictW+=this.w(ci,x);
    const opts=[['PLAIN',plain]];
    if(c.k!=='id'){opts.push(['DICT',dictW+Math.ceil(n*bits/8)]);opts.push(['RLE',dictW+runs*(Math.ceil(bits/8)+1)])}
    if(c.k==='num'&&c.w>=8){const db=Math.max(1,Math.ceil(Math.log2(maxDelta+2)));opts.push(['DELTA',8+Math.ceil(n*db/8)])}
    let best=opts[0];for(const o of opts)if(o[1]<best[1])best=o;
    // 통계: min/max
    let mn=Infinity,mx=-Infinity;for(let j=0;j<n;j++){const x=v[idx[j]];if(x<mn)mn=x;if(x>mx)mx=x}
    return {bytes:best[1],enc:best[0],plain,min:mn,max:mx};
  }
  makeFile(part,idx){
    const rgs=[];for(let s=0;s<idx.length;s+=this.rgRows){const sub=idx.slice(s,s+this.rgRows);
      rgs.push({rows:sub.length,cols:COLS.map((c,ci)=>this.chunkSize(ci,sub))})}
    return {part,rows:idx.length,rgs};
  }
  buildLayouts(){
    const col=this.data.col,all=Array.from({length:N},(_,i)=>i);
    let rb=0;for(let i=0;i<N;i++){let s=24;for(let ci=0;ci<COLS.length;ci++)s+=this.w(ci,col[ci][i]);rb+=s}
    this.rowBytes=rb;
    const byDay=Array.from({length:DAYS},()=>[]);for(const i of all)byDay[col[2][i]].push(i);
    const split=(arr,k)=>{const out=[],sz=Math.ceil(arr.length/k);for(let s=0;s<arr.length;s+=sz)out.push(arr.slice(s,s+sz));return out};
    // L2: 파티션 없이 도착 순서로 파일 20개
    const l2=split(all,20).map(f=>this.makeFile(null,f));
    // L3: dt 파티션, 파티션 안은 도착 순서
    const l3=[];byDay.forEach((arr,d)=>split(arr,this.filesPerPart).forEach(f=>l3.push(this.makeFile(d,f))));
    // L4: dt 파티션 + (campaign_id, event_time) 정렬
    const l4=[];byDay.forEach((arr,d)=>{const s=[...arr].sort((a,b)=>col[4][a]-col[4][b]||col[1][a]-col[1][b]);split(s,this.filesPerPart).forEach(f=>l4.push(this.makeFile(d,f)))});
    this.layouts={L2:l2,L3:l3,L4:l4};
  }
  info(){
    const foot=k=>{const per=COLS.map(()=>({bytes:0,plain:0,enc:{}}));let rgs=0;
      for(const f of this.layouts[k])for(const rg of f.rgs){rgs++;rg.cols.forEach((c,ci)=>{per[ci].bytes+=c.bytes;per[ci].plain+=c.plain;per[ci].enc[c.enc]=(per[ci].enc[c.enc]||0)+1})}
      return {files:this.layouts[k].length,rowGroups:rgs,total:per.reduce((a,p)=>a+p.bytes,0),cols:per.map((p,ci)=>({name:COLS[ci].n,bytes:p.bytes,plain:p.plain,enc:Object.entries(p.enc).sort((a,b)=>b[1]-a[1])[0][0]}))}};
    return {rows:N,scale:SCALE,days:DAYS,filesPerPart:this.filesPerPart,rgRows:this.rgRows,rowStore:{bytes:this.rowBytes,files:1},L2:foot('L2'),L3:foot('L3'),L4:foot('L4'),cols:COLS.map(c=>c.n),dts:Array.from({length:DAYS},(_,d)=>dtName(d))};
  }
  query(q){
    const col=this.data.col,pool=this.data.pool;
    const sel=q.agg==='rows'?(q.cols||[]).filter(c=>c in CI):[];   // 열 선택은 '행 그대로' 모드에서만 의미가 있다
    const dtFrom=q.dtFrom==null||q.dtFrom===''?0:+q.dtFrom,dtTo=q.dtTo==null||q.dtTo===''?DAYS-1:+q.dtTo;
    const camp=q.campaign===''||q.campaign==null?null:+q.campaign;
    const etype=q.eventType===''||q.eventType==null?null:+q.eventType;
    const eid=q.eventId===''||q.eventId==null?null:+q.eventId;
    const gb=q.groupBy&&q.groupBy in CI?q.groupBy:null,agg=q.agg||'count';
    const hasDt=dtFrom>0||dtTo<DAYS-1;
    const need=new Set(sel);if(hasDt)need.add('dt');if(camp!=null)need.add('campaign_id');if(etype!=null)need.add('event_type');if(eid!=null)need.add('event_id');
    if(gb)need.add(gb);if(agg==='sum_cost')need.add('cost_micros');if(agg!=='rows'&&!need.size)need.add('dt');
    const needI=[...need].map(n=>CI[n]);
    // 결과 계산
    const groups=new Map(),sample=[];let matched=0;
    for(let i=0;i<N;i++){
      const d=col[2][i];if(d<dtFrom||d>dtTo)continue;if(camp!=null&&col[4][i]!==camp)continue;if(etype!=null&&col[3][i]!==etype)continue;if(eid!=null&&col[0][i]!==eid)continue;
      matched++;
      if(agg==='rows'){if(sample.length<10)sample.push(i);continue}
      const g=gb?col[CI[gb]][i]:'_';const cur=groups.get(g)||{cnt:0,cost:0};cur.cnt++;cur.cost+=col[11][i];groups.set(g,cur);
    }
    const disp=(ci,v)=>{const c=COLS[ci];if(c.n==='dt')return dtName(v);if(c.k==='str')return pool[c.n][v];if(c.n==='event_time')return new Date(v*1000).toISOString().slice(0,19).replace('T',' ');
      if(c.n==='ad_key')return 'k_'+(v*2654435761>>>0).toString(16).padStart(8,'0')+'…';if(c.k==='id')return (c.n==='event_id'?'e_':'r_')+v;return v};
    let result;
    if(agg==='rows'){const cs=sel.length?sel:['event_id','event_time','campaign_id','event_type'];result={columns:cs,rows:sample.map(i=>cs.map(n=>disp(CI[n],col[CI[n]][i])))}}
    else{const arr=[...groups.entries()].sort((a,b)=>agg==='sum_cost'?b[1].cost-a[1].cost:b[1].cnt-a[1].cnt).slice(0,12);
      result={columns:[gb||'(전체)',agg==='sum_cost'?'SUM(cost) 원':'COUNT(*)'],rows:arr.map(([g,v])=>[gb?disp(CI[gb],g):'전체',agg==='sum_cost'?Math.round(v.cost/1e6).toLocaleString('ko-KR'):v.cnt]),groupCount:groups.size}}
    // 스캔량 계산
    // 시간 모델: 샘플을 SCALE배(약 10억 행) 규모로 환산. 파일 수는 같고 파일이 SCALE배 크다고 가정.
    const MBPS=400e6,FILE_MS=20,RG_MS=0.2;   // 객체 스토리지에서 파일 하나 열기(목록·footer 읽기) ≈ 20ms
    const plans={};
    if(eid!=null&&!hasDt&&camp==null&&etype==null)plans.row={bytes:4*8192,files:1,rowGroups:0,skippedRG:0,noScale:true,how:'PK(B-tree) 인덱스로 4페이지만 읽음'};
    else plans.row={bytes:this.rowBytes,files:1,rowGroups:0,skippedRG:0,how:'모든 행을 통째로 읽음(필요 없는 열 포함)'};
    const scan=(k,usePart,useStats)=>{let bytes=0,files=0,rgr=0,skip=0,skipFiles=0;
      for(const f of this.layouts[k]){
        if(usePart&&f.part!=null&&(f.part<dtFrom||f.part>dtTo)){skipFiles++;continue}
        let fileTouched=false;
        for(const rg of f.rgs){
          if(useStats){const c=rg.cols;if(camp!=null&&(c[4].min>camp||c[4].max<camp)){skip++;continue}
            if(hasDt&&(c[2].max<dtFrom||c[2].min>dtTo)){skip++;continue}}
          fileTouched=true;rgr++;for(const ci of needI)bytes+=rg.cols[ci].bytes}
        files++; // 통계를 보려면 footer는 읽어야 함
        if(!fileTouched)bytes+=0;
      }
      bytes+=files*1024; // footer
      return {bytes,files,rowGroups:rgr,skippedRG:skip,skippedFiles:skipFiles}};
    plans.L2={...scan('L2',false,false),how:'필요한 열만 읽음(컬럼 프루닝)'};
    plans.L3={...scan('L3',true,false),how:hasDt?'dt 범위 밖 파티션은 파일 목록에서 제외(파티션 프루닝)':'dt 조건이 없어 모든 파티션을 읽음'};
    plans.L4={...scan('L4',true,true),how:'파티션 프루닝 + row group min/max로 건너뛰기(data skipping)'};
    for(const p of Object.values(plans)){p.scaledBytes=p.noScale?5*8192:p.bytes*SCALE;  /* B-tree는 데이터가 5000배여도 깊이가 1단계 정도만 늘어난다 */p.ms=Math.round(p.scaledBytes/MBPS*1000+p.files*FILE_MS+(p.rowGroups||0)*RG_MS)}
    const sql=this.sql(sel,agg,gb,dtFrom,dtTo,hasDt,camp,etype,eid);
    return {matched,result,plans,need:[...need],sql};
  }
  sql(sel,agg,gb,f,t,hasDt,camp,etype,eid){
    const sc=agg==='rows'?(sel.length?sel.join(', '):'event_id, event_time, campaign_id, event_type'):(gb?gb+', ':'')+(agg==='sum_cost'?'SUM(cost_micros)/1e6 AS cost':'COUNT(*) AS cnt');
    const w=[];if(hasDt)w.push(f===t?`dt = '${dtName(f)}'`:`dt BETWEEN '${dtName(f)}' AND '${dtName(t)}'`);if(camp!=null)w.push('campaign_id = '+camp);
    if(etype!=null)w.push(`event_type = '${['impression','click','conversion'][etype]}'`);if(eid!=null)w.push('event_id = '+eid);
    return `SELECT ${sc}\nFROM ad_events${w.length?'\nWHERE '+w.join('\n  AND '):''}${gb&&agg!=='rows'?'\nGROUP BY '+gb+'\nORDER BY 2 DESC':''}${agg==='rows'?'\nLIMIT 10':''};`;
  }
}
module.exports={StorageLab};
