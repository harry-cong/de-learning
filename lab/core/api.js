// 실습 API 라우터. 실습 화면(lab.js의 api())이 브라우저 안에서 호출한다. 서버 없이 동작.
// - 실습 모형은 접두어별로 처음 쓰일 때만 불러온다(실습 1 화면은 events.js만 받음).
// - 입력값 상한(clamp)은 여기서 한 번만 건다(브라우저가 멈출 만큼 큰 입력 방지).
const loaders={
  e:()=>import('./events.js').then(m=>new m.EventLab()),
  k:()=>import('./kafka.js').then(m=>new m.MiniKafka()),
  s:()=>import('./stream.js').then(m=>({run:null,StreamRun:m.StreamRun})),
  p:()=>import('./privacy.js').then(m=>new m.PrivacyLab()),
  st:()=>import('./storage.js').then(m=>new m.StorageLab()),   // 샘플 20만 행 생성(약 1초)
  b:()=>import('./batch.js').then(m=>new m.BatchLab()),
  ad:()=>import('./ads.js'),
  q:()=>import('./quality.js'),
};
const labs={};   // 접두어 -> Promise<실습 인스턴스> (동시 호출에도 인스턴스는 하나)
const lab=p=>labs[p]||(labs[p]=loaders[p]());

const clamp=(v,lo,hi,d)=>{v=+v;return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d};
function needRun(L){if(!L.run)throw new Error('먼저 스트림을 시작하세요');return L.run}

const routes={
  'POST /api/e/generate':(L,b)=>L.generate(b),
  'POST /api/e/report':(L,b)=>L.report(b),
  'GET /api/k/state':L=>L.state(),
  'POST /api/k/reset':(L,b)=>{L.reset(clamp(b.partitions,1,12,3)|0);return L.state()},
  'POST /api/k/config':(L,b)=>{L.config(b);return L.state()},
  'POST /api/k/produce':(L,b)=>({...L.produce({n:clamp(b.n,1,5000,100)|0,keyMode:b.keyMode,skew:clamp(b.skew,0,100,0)/100}),state:L.state()}),
  'POST /api/k/join':(L,b)=>{L.join(String(b.member));return L.state()},
  'POST /api/k/leave':(L,b)=>{L.leave(String(b.member),!!b.graceful);return L.state()},
  'POST /api/k/poll':(L,b)=>({records:L.poll(String(b.member),clamp(b.max,1,500,20)|0),state:L.state()}),
  'POST /api/k/commit':(L,b)=>{L.commit(String(b.member));return L.state()},
  'POST /api/k/seek':(L,b)=>{L.seek(b.to);return L.state()},
  'POST /api/s/start':(L,b)=>{L.run=new L.StreamRun(b);return L.run.state()},
  'GET /api/s/state':L=>L.run?L.run.state():{empty:true},
  'POST /api/s/step':(L,b)=>{needRun(L).step(clamp(b.n,1,500,1)|0);return L.run.state()},
  'POST /api/s/crash':L=>{const r=needRun(L).crash();return{...L.run.state(),crashInfo:r}},
  'POST /api/s/finish':L=>{needRun(L).finish();return L.run.state()},
  'GET /api/p/state':L=>L.state(),
  'POST /api/p/reset':(L,b)=>{L.reset(b);return L.state()},
  'POST /api/p/config':(L,b)=>{L.config(b);return L.state()},
  'POST /api/p/traffic':(L,b)=>{L.traffic({n:clamp(b.n,1,5000,1000)|0,latePct:+b.latePct||0,buggyPct:+b.buggyPct||0});return L.state()},
  'POST /api/p/optoutlate':L=>({n:L.optOutLateUsers(),state:L.state()}),
  'POST /api/p/flush':L=>{L.flushLate();return L.state()},
  'POST /api/p/consent':(L,b)=>{L.setConsent(String(b.member_id),b.field==='member_attr'?'member_attr':'ad_personalization',!!b.value);return L.state()},
  'POST /api/p/lakebatch':L=>({deleted:L.lakeBatch(),state:L.state()}),
  'POST /api/p/attack':L=>({attack:L.attack(),state:L.state()}),
  'POST /api/p/datamap':(L,b)=>L.dataMap(String(b.member_id)),
  'GET /api/st/info':L=>L.info(),
  'POST /api/st/reset':(L,b)=>{L.reset(b);return L.info()},
  'POST /api/st/query':(L,b)=>L.query(b),
  'GET /api/b/state':L=>L.state(),
  'POST /api/b/reset':(L,b)=>L.reset(b),
  'POST /api/b/config':(L,b)=>{L.config(b);return L.state()},
  'POST /api/b/advance':L=>{L.advance();return L.state()},
  'POST /api/b/run':(L,b)=>{L.run(b.dt,'manual');return L.state()},
  'POST /api/b/backfill':(L,b)=>{L.backfill(b.from,b.to);return L.state()},
  'POST /api/ad/pacing':(M,b)=>M.pacing(b),
  'POST /api/ad/freqcap':(M,b)=>M.freqcap(b),
  'POST /api/ad/attribution':(M,b)=>M.attribution(b),
  'POST /api/ad/ivt':(M,b)=>M.ivt(b),
  'POST /api/q/run':(M,b)=>M.quality(b),
};

export class ApiError extends Error{constructor(status,msg){super(msg);this.status=status}}

/** method: 'GET'|'POST', path: '/api/k/state' 형태, body: 평범한 객체. 결과는 JSON으로 바꿀 수 있는 값. */
export async function handle(method,path,body){
  const fn=Object.hasOwn(routes,method+' '+path)?routes[method+' '+path]:null;
  if(!fn)throw new ApiError(404,'없는 API: '+method+' '+path);
  const b=body&&typeof body==='object'&&!Array.isArray(body)?body:{};
  return fn(await lab(path.split('/')[2]),b);
}
