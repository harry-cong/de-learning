// 실습 7: 광고 특화 시뮬레이터 — pacing / 빈도 제한 / 어트리뷰션 / 부정 클릭(IVT)
// 모두 결정적(시드 고정) 계산이며 상태를 갖지 않는다: 요청마다 입력 설정으로 처음부터 시뮬레이션한다.
const {rng}=require('./rng');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

// ── 1. 예산 pacing (하루 = 5분 tick 288개)
function pacing(b){
  const r=rng(+b.seed||3),T=288;
  const budget=clamp(+b.budget||1000000,10000,1e9),price=clamp(+b.cpm||3000,100,100000)/1000; // 노출당 원
  const lagTicks=Math.round(clamp(+b.lagMin||0,0,120)/5),mode=['asap','even','shaped'].includes(b.mode)?b.mode:'shaped';
  const surprise=clamp(+b.surprise||0,-80,300)/100;               // 18~22시 실제 트래픽이 예측보다 몇 % 많은가
  const dailyOpp=clamp(+b.opp||1500000,10000,1e8);
  const comp=b.compensate===true||b.compensate==='true';           // 지연 보정: 아직 리포트에 안 잡힌 지출을 자기 스로틀 결정으로 추정
  const shape=t=>{const h=t/12;return 0.15+0.85*Math.pow(Math.max(0,Math.sin((h-5)/24*Math.PI*1.25)),1.6)+(h>=19&&h<23?0.25:0)};
  const fw=Array.from({length:T},(_,t)=>shape(t));const fs=fw.reduce((a,x)=>a+x,0);
  const forecast=fw.map(x=>x/fs*dailyOpp);
  const actualOpp=forecast.map((x,t)=>{const h=t/12;return x*(1+(h>=18&&h<22?surprise:0))*(0.9+0.2*r())});
  const cumF=[];let s=0;for(let t=0;t<T;t++){s+=forecast[t];cumF.push(s)}
  const target=t=>mode==='even'?budget*(t+1)/T:budget*cumF[t]/dailyOpp;
  let spend=0,imps=0,stopped=-1,exhaust=-1;const out={spend:[],observed:[],target:[],p:[],opp:[]};const hist=[],planned=[];
  let peakServed=0,peakOpp=0;
  for(let t=0;t<T;t++){
    let observed=t-lagTicks-1>=0?hist[t-lagTicks-1]:0;            // 리포트 지연: lag만큼 과거의 누적 지출만 보임
    if(comp)for(let k=Math.max(0,t-lagTicks-1);k<t;k++)observed+=planned[k];   // 최근 lag 구간은 '예상 지출'로 메움
    let p;
    if(observed>=budget){p=0;if(stopped<0)stopped=t}
    else if(mode==='asap')p=1;
    else{const want=Math.max(0,target(t)-observed);p=clamp(want/(forecast[t]*price+1e-9),0,1)}
    const served=Math.floor(actualOpp[t]*p);spend+=served*price;imps+=served;planned.push(forecast[t]*p*price);
    if(exhaust<0&&spend>=budget)exhaust=t;
    const h=t/12;if(h>=18&&h<22){peakServed+=served;peakOpp+=actualOpp[t]}
    hist.push(spend);out.spend.push(Math.round(spend));out.observed.push(Math.round(observed));out.target.push(mode==='asap'?null:Math.round(target(t)));out.p.push(+p.toFixed(3));out.opp.push(Math.round(actualOpp[t]));
  }
  const fmtT=t=>t<0?null:String(Math.floor(t/12)).padStart(2,'0')+':'+String(t%12*5).padStart(2,'0');
  return {...out,budget,mode,compensate:comp,lagMin:lagTicks*5,summary:{spend:Math.round(spend),over:Math.round(Math.max(0,spend-budget)),overPct:+((spend-budget)/budget*100).toFixed(1),imps,
    exhaust:fmtT(exhaust),stopped:fmtT(stopped),peakShare:peakOpp?+(peakServed/peakOpp*100).toFixed(1):0}};
}

// ── 2. 빈도 제한 (사용자당 하루 K회)
function freqcap(b){
  const r=rng(+b.seed||5),U=2000,K=clamp(+b.cap||3,1,20),M=clamp(+b.nodes||4,1,32),L=clamp(+b.lagSec||0,0,600);
  const mode=['atomic','async','local'].includes(b.mode)?b.mode:'atomic';
  const reqs=[];
  for(let u=0;u<U;u++){
    const sessions=1+Math.floor(-Math.log(1-r()*0.999)*2.5);          // 세션 수(긴 꼬리)
    for(let s=0;s<sessions;s++){const t0=r()*86400,n=1+Math.floor(r()*r()*12);   // 세션 = 몇 초 간격의 연속 요청(피드 스크롤)
      let t=t0;for(let i=0;i<n;i++){t+=1+r()*6;reqs.push({u,t,node:Math.floor(r()*M)})}}}
  reqs.sort((a,b)=>a.t-b.t);
  const served=new Map(),local=new Map();let imps=0,over=0,blocked=0;
  for(const q of reqs){
    const arr=served.get(q.u)||[];let seen;
    if(mode==='atomic')seen=arr.length;
    else if(mode==='async'){seen=0;for(const t of arr)if(t<=q.t-L)seen++}
    else{const k=q.u+':'+q.node;seen=local.get(k)||0}
    if(seen<K){arr.push(q.t);served.set(q.u,arr);imps++;if(arr.length>K)over++;if(mode==='local'){const k=q.u+':'+q.node;local.set(k,(local.get(k)||0)+1)}}
    else blocked++;
  }
  const hist={};let usersOver=0;
  for(let u=0;u<U;u++){const c=(served.get(u)||[]).length;const key=c>K+6?(K+7)+'+':String(c);hist[key]=(hist[key]||0)+1;if(c>K)usersOver++}
  return {mode,K,M,L,requests:reqs.length,imps,over,overPct:+(over/Math.max(1,imps)*100).toFixed(1),usersOver,blocked,hist};
}

// ── 3. 어트리뷰션
function attribution(b){
  const r=rng(+b.seed||9),U=3000,C=['A','B','C','D','E'];
  const cw=clamp(+b.clickWin||7,1,30),vw=clamp(+b.viewWin||1,0,7),dedupConv=b.dedup!==false&&b.dedup!=='false';
  const after=clamp(b.after==null?30:+b.after,0,30);   // 캠페인(30일) 종료 후 며칠 시점의 리포트인가
  const ctrs=[0.004,0.012,0.02,0.008,0.03];      // 캠페인별 클릭률 (E는 클릭은 많지만 리타게팅 성격)
  const conv=[];const users=[];
  for(let u=0;u<U;u++){
    const tp=[];
    for(let c=0;c<5;c++){const nImp=Math.floor(r()*r()*(c===0?40:12));
      for(let i=0;i<nImp;i++){const t=r()*30;tp.push({c,t,type:'view'});if(r()<ctrs[c]*8)tp.push({c,t:t+0.001,type:'click'})}}
    tp.sort((a,b)=>a.t-b.t);users.push(tp);
    const clicks=tp.filter(x=>x.type==='click').length,views=tp.length-clicks;
    const pc=clamp(0.02+clicks*0.12+views*0.004,0,0.85);
    if(r()<pc&&tp.length){const last=tp[tp.length-1];const lag=-Math.log(1-r()*0.999)*2.2;    // 전환은 마지막 접점 뒤 평균 2.2일
      const ct=Math.min(last.t+lag,40);const order='o'+u;conv.push({u,t:ct,order});
      if(r()<0.05)conv.push({u,t:ct+0.01,order,dup:true})}     // 포스트백 중복 5%
  }
  const models={last_click:{},first_click:{},linear:{},last_touch_vt:{}};let unattr={last_click:0,first_click:0,linear:0,last_touch_vt:0};
  const seen=new Set();let used=0,dupCount=0;
  const known=conv.filter(x=>x.t<=30+after);   // 리포트 시점까지 들어온 전환만
  for(const cv of known){
    if(dedupConv){if(seen.has(cv.order)){dupCount++;continue}seen.add(cv.order)}
    used++;
    const tp=users[cv.u].filter(x=>x.t<=cv.t);
    const clicks=tp.filter(x=>x.type==='click'&&cv.t-x.t<=cw);
    const views=tp.filter(x=>x.type==='view'&&cv.t-x.t<=vw);
    const add=(m,c,w)=>{models[m][C[c]]=(models[m][C[c]]||0)+w};
    if(clicks.length){add('last_click',clicks.at(-1).c,1);add('first_click',clicks[0].c,1);clicks.forEach(x=>add('linear',x.c,1/clicks.length));add('last_touch_vt',clicks.at(-1).c,1)}
    else{unattr.last_click++;unattr.first_click++;unattr.linear++;if(views.length)add('last_touch_vt',views.at(-1).c,1);else unattr.last_touch_vt++}
  }
  for(const m in models)for(const c of C)models[m][c]=+(models[m][c]||0).toFixed(1);
  // 전환 지연 분포: 전환이 마지막 접점(노출/클릭) 후 며칠 만에 오는가
  const lagHist=Array(11).fill(0);
  for(const cv of conv){if(cv.dup)continue;const tp=users[cv.u].filter(x=>x.t<=cv.t);if(!tp.length)continue;lagHist[Math.min(10,Math.floor(cv.t-tp.at(-1).t))]++}
  return {campaigns:C,models,unattr,totalConv:known.length,used,dupCount,dedup:dedupConv,clickWin:cw,viewWin:vw,after,lagHist};
}

// ── 4. 부정 클릭(IVT) 탐지 규칙
function ivt(b){
  const r=rng(+b.seed||13);
  const rules={dc:b.dc!==false&&b.dc!=='false',ua:b.ua!==false&&b.ua!=='false',freq:clamp(b.freq==null?20:+b.freq,0,1000),fast:clamp(b.fast==null?1:+b.fast,0,10)};
  const clicks=[];const add=(kind,o)=>clicks.push({kind,bad:kind!=='normal'&&kind!=='heavy',cost:(10+Math.floor(r()*190))*10000000,...o});
  // 정상 사용자: 대부분 하루 1~3클릭, 일부 헤비 유저는 5~15클릭, 오클릭으로 1초 미만 클릭도 일부 있음
  for(let d=0;d<9000;d++){const n=1+Math.floor(r()*r()*3);for(let i=0;i<n;i++)add('normal',{dev:'u'+d,dc:false,headless:false,ttc:r()<0.04?0.3+r()*0.6:1.5+r()*40})}
  for(let d=0;d<120;d++){const n=5+Math.floor(r()*25);for(let i=0;i<n;i++)add('heavy',{dev:'h'+d,dc:false,headless:false,ttc:1+r()*20})}
  // 단순 봇(GIVT): 데이터센터 IP + 헤드리스 UA
  for(let d=0;d<60;d++){const n=10+Math.floor(r()*30);for(let i=0;i<n;i++)add('datacenter',{dev:'b'+d,dc:true,headless:r()<0.7,ttc:0.5+r()*3})}
  // 클릭 폭탄: 소수 기기에서 대량 클릭(주거용 IP)
  for(let d=0;d<8;d++){const n=80+Math.floor(r()*150);for(let i=0;i<n;i++)add('flood',{dev:'f'+d,dc:false,headless:false,ttc:0.8+r()*5})}
  // 클릭 인젝션: 노출 직후 0.1~0.6초에 자동 클릭
  for(let d=0;d<300;d++){const n=1+Math.floor(r()*4);for(let i=0;i<n;i++)add('injection',{dev:'i'+d,dc:false,headless:false,ttc:0.1+r()*0.5})}
  // 정교한 봇(SIVT): 주거용 프록시, 사람 같은 타이밍, 기기당 8~18클릭
  for(let d=0;d<60;d++){const n=8+Math.floor(r()*11);for(let i=0;i<n;i++)add('sophisticated',{dev:'s'+d,dc:false,headless:false,ttc:2+r()*30})}
  const perDev=new Map();for(const c of clicks)perDev.set(c.dev,(perDev.get(c.dev)||0)+1);
  const kinds={};let tp=0,fp=0,fn=0,tn=0,blockedBad=0,blockedGood=0,why={dc:0,ua:0,freq:0,fast:0};
  for(const c of clicks){
    const hit=[];if(rules.dc&&c.dc)hit.push('dc');if(rules.ua&&c.headless)hit.push('ua');if(rules.freq>0&&perDev.get(c.dev)>rules.freq)hit.push('freq');if(rules.fast>0&&c.ttc<rules.fast)hit.push('fast');
    const flag=hit.length>0;hit.forEach(h=>why[h]++);
    const k=kinds[c.kind]=kinds[c.kind]||{total:0,flagged:0,bad:c.bad};k.total++;if(flag)k.flagged++;
    if(flag&&c.bad){tp++;blockedBad+=c.cost}else if(flag){fp++;blockedGood+=c.cost}else if(c.bad)fn++;else tn++;
  }
  return {rules,total:clicks.length,tp,fp,fn,tn,precision:+(tp/Math.max(1,tp+fp)*100).toFixed(1),recall:+(tp/Math.max(1,tp+fn)*100).toFixed(1),
    blockedBad:Math.round(blockedBad/1e6),blockedGood:Math.round(blockedGood/1e6),kinds,why};
}
module.exports={pacing,freqcap,attribution,ivt};
