// 실습 6: 정산 배치와 멱등성 · 재시도 · 지연 도착 · 백필 · 대사
// 7일치 클릭 이벤트가 하루 단위로 "도착"하고, 매일 새벽 스케줄러가 전날(dt) 정산 배치를 실행한다.
// 단순화: 단일 테이블(정산 원장), 캠페인 8개, 하루 약 2,000 클릭, 오케스트레이터 재시도 1회.
const {rng}=require('./rng');
const DT=7,CAMPS=8;
const dtName=d=>'2026-12-'+String(d+1).padStart(2,'0');

class BatchLab{
  constructor(){this.reset({})}
  reset(b){
    const r=rng(+b.seed||11);
    this.cfg={mode:'append',dedup:false,atomic:false,rolling:0,retries:1,...(this.cfg||{}),...pick(b)};
    this.today=0;this.failNext=false;this.runs=[];this.runSeq=0;
    this.events=[];let id=0;
    for(let d=0;d<DT;d++){const n=1800+Math.floor(r()*400);
      for(let i=0;i<n;i++){const camp=1+Math.floor(Math.pow(r(),1.6)*CAMPS),cost=(10+Math.floor(r()*190))*10000000;   // 클릭당 100~2,000원 (micros)
        const u=r();const arr=u<0.97?d:(u<0.99?d+1:d+2);                 // 3%는 다음날 이후 도착
        const e={id:'c'+(id++),dt:d,camp,cost,arr};this.events.push(e);
        if(r()<0.02){const dup={...e,arr:r()<0.6?arr:arr+1,dup:true};this.events.push(dup)}}}  // 2%는 클라이언트 재전송 중복
    this.raw=Array.from({length:DT},()=>[]);this.rt=Array.from({length:DT},()=>new Map());this.rtSeen=new Set();
    this.ledger=[];
    this.arrive(0);
    return this.state();
  }
  config(b){Object.assign(this.cfg,pick(b));if('failNext' in b)this.failNext=!!b.failNext}
  // 오늘 도착한 이벤트를 raw 파티션(dt=사건 날짜)에 적재 + 실시간 카운터(같은 날 중복만 걸러내는 best-effort dedup)
  arrive(t){
    for(const e of this.events)if(e.arr===t){this.raw[e.dt].push(e);
      const k=e.id+'@'+t;if(this.rtSeen.has(k))continue;this.rtSeen.add(k);
      const m=this.rt[e.dt],c=m.get(e.camp)||{clicks:0,cost:0};c.clicks++;c.cost+=e.cost;m.set(e.camp,c)}
  }
  advance(){
    if(this.today>=DT+2)throw new Error('시뮬레이션 마지막 날입니다. 초기화하세요');
    this.today++;this.arrive(this.today);
    const y=this.today-1;const targets=[];
    for(let k=0;k<=this.cfg.rolling;k++){const d=y-k;if(d>=0&&d<DT)targets.push(d)}
    targets.reverse().forEach(d=>this.run(d,'scheduled'));
  }
  // 배치 1회 실행(오케스트레이터 재시도 포함)
  run(d,trigger){
    d=+d;if(!(d>=0&&d<DT))throw new Error('dt 범위 오류');
    if(d>=this.today)throw new Error(dtName(d)+'은 아직 끝나지 않은 날입니다(센서가 _SUCCESS를 기다림)');
    const run={id:++this.runSeq,dt:d,trigger,day:this.today,attempts:[],cfg:{...this.cfg}};
    const input=[...this.raw[d]];
    const rows=this.aggregate(input);
    for(let a=0;a<=this.cfg.retries;a++){
      const fail=this.failNext;this.failNext=false;
      const tasks=[['wait_raw_partition','ok'],['clean_dedup',this.cfg.dedup?'ok':'skip'],['aggregate','ok']];
      const res=this.write(d,rows,run.id,fail);
      tasks.push(['write_ledger',fail?'fail':'ok']);
      if(!fail){tasks.push(['reconcile','ok'],['publish','ok'])}
      run.attempts.push({n:a+1,tasks,written:res,fail});
      if(!fail)break;
    }
    run.inputRows=input.length;run.outRows=rows.length;run.status=run.attempts.at(-1).fail?'failed':'success';
    this.runs.push(run);return run;
  }
  aggregate(input){
    const seen=new Set(),m=new Map();
    for(const e of input){if(this.cfg.dedup){if(seen.has(e.id))continue;seen.add(e.id)}
      const c=m.get(e.camp)||{clicks:0,cost:0};c.clicks++;c.cost+=e.cost;m.set(e.camp,c)}
    return [...m.entries()].sort((a,b)=>a[0]-b[0]).map(([camp,v])=>({camp,...v}));
  }
  write(d,rows,runId,fail){
    const mode=this.cfg.mode,atomic=this.cfg.atomic;
    const n=fail?Math.ceil(rows.length/2):rows.length;            // 실패 시 절반만 쓰고 죽는다
    if(atomic&&fail)return {visible:0,note:'스테이징 테이블에 쓰다 실패 → 본 테이블은 그대로'};
    const part=rows.slice(0,n).map(r=>({dt:d,...r,run:runId}));
    if(mode==='append'){this.ledger.push(...part);return {visible:part.length,note:fail?'절반만 INSERT된 채 실패':'INSERT '+part.length+'행'}}
    if(mode==='overwrite'){const before=this.ledger.length;this.ledger=this.ledger.filter(x=>x.dt!==d);const del=before-this.ledger.length;this.ledger.push(...part);
      return {visible:part.length,note:`DELETE ${del}행 → INSERT ${part.length}행`+(fail?' 중 실패(파티션이 반쯤 빈 상태)':'')}}
    if(mode==='merge'){let up=0,ins=0;for(const p of part){const i=this.ledger.findIndex(x=>x.dt===d&&x.camp===p.camp);if(i>=0){this.ledger[i]=p;up++}else{this.ledger.push(p);ins++}}
      return {visible:part.length,note:`MERGE: UPDATE ${up} / INSERT ${ins}`+(fail?' 중 실패':'')}}
  }
  backfill(from,to){from=+from;to=+to;const out=[];for(let d=from;d<=to;d++)out.push(this.run(d,'backfill'));return out}
  state(){
    const truth=Array.from({length:DT},()=>({clicks:0,cost:0})),arrived=Array.from({length:DT},()=>({clicks:0,cost:0,dups:0,raw:0}));
    const seenA=new Set();
    for(const e of this.events){if(!e.dup){truth[e.dt].clicks++;truth[e.dt].cost+=e.cost}}
    for(let d=0;d<DT;d++)for(const e of this.raw[d]){arrived[d].raw++;if(seenA.has(e.id)){arrived[d].dups++;continue}seenA.add(e.id);arrived[d].clicks++;arrived[d].cost+=e.cost}
    const days=[];
    for(let d=0;d<DT;d++){
      const led=this.ledger.filter(x=>x.dt===d),ls={clicks:0,cost:0,rows:led.length,runs:[...new Set(led.map(x=>x.run))]};led.forEach(x=>{ls.clicks+=x.clicks;ls.cost+=x.cost});
      let rt={clicks:0,cost:0};for(const v of this.rt[d].values()){rt.clicks+=v.clicks;rt.cost+=v.cost}
      const notYet=truth[d].clicks-arrived[d].clicks;
      days.push({d,dt:dtName(d),closed:d<this.today,truth:truth[d],arrived:arrived[d],ledger:ls,rt,notYet,
        diffLedger:ls.clicks-truth[d].clicks,diffRt:rt.clicks-ls.clicks});
    }
    const settled=days.filter(x=>x.ledger.rows>0);   // 비교는 이미 정산된 dt끼리만
    const tot=k=>settled.reduce((a,x)=>a+x[k].cost,0);
    return {today:this.today,todayName:this.today<DT+3?dtName(this.today):'',maxDay:DT+2,cfg:this.cfg,failNext:this.failNext,days,
      totals:{truth:tot('truth'),ledger:tot('ledger'),rt:tot('rt'),settled:settled.length},runs:this.runs.slice(-12).reverse(),dts:Array.from({length:DT},(_,d)=>dtName(d))};
  }
}
function pick(b){const o={};
  if(['append','overwrite','merge'].includes(b.mode))o.mode=b.mode;
  if('dedup' in b)o.dedup=!!b.dedup;if('atomic' in b)o.atomic=!!b.atomic;
  if('rolling' in b)o.rolling=Math.min(3,Math.max(0,+b.rolling||0));if('retries' in b)o.retries=Math.min(3,Math.max(0,+b.retries||0));return o}
module.exports={BatchLab};
