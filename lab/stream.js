// 학습용 미니 스트림 프로세서: 1분 tumbling window 클릭 집계 + 워터마크 + allowed lateness + side output + 체크포인트
const {rng}=require('./rng');
const WIN=60;

function deep(o){return JSON.parse(JSON.stringify(o))}

class StreamRun{
  constructor(cfg){
    this.cfg=Object.assign({n:300,span:240,latePct:20,maxDelay:150,wm:30,lateness:0,side:true,ckptEvery:50,sink:'upsert',seed:42},cfg);
    const c=this.cfg,r=rng(c.seed);
    this.events=[];
    for(let i=0;i<c.n;i++){const et=r()*c.span;const d=r()<c.latePct/100?r()*c.maxDelay:r()*2;this.events.push({id:i,et,at:et+d})}
    this.events.sort((a,b)=>a.at-b.at);
    this.nw=c.span/WIN;
    this.truth=Array(this.nw).fill(0);this.events.forEach(e=>this.truth[Math.min(this.nw-1,Math.floor(e.et/WIN))]++);
    this.sink={rows:[],seq:0};            // 외부 저장소: 크래시에도 유지됨
    this.crashes=0;this.replayed=0;
    this.initState();this.ckpt=null;this.ckpts=0;
  }
  initState(){
    this.st={cursor:0,maxEt:-Infinity,
      windows:Array.from({length:this.nw},(_,w)=>({w,start:w*WIN,end:(w+1)*WIN,count:0,fired:false,emits:0})),
      status:Array(this.events.length).fill(null),lateUpdates:0,side:0,dropped:0};
  }
  wm(){return this.st.maxEt===-Infinity?-Infinity:this.st.maxEt-this.cfg.wm}
  emit(win){
    win.emits++;
    const row={w:win.w,count:win.count,seq:++this.sink.seq};
    if(this.cfg.sink==='upsert'){const i=this.sink.rows.findIndex(x=>x.w===win.w);i>=0?this.sink.rows[i]=row:this.sink.rows.push(row)}
    else this.sink.rows.push(row);
  }
  step(k=1){
    const c=this.cfg,s=this.st;
    for(let q=0;q<k&&s.cursor<this.events.length;q++){
      const ev=this.events[s.cursor];
      const w=Math.min(this.nw-1,Math.floor(ev.et/WIN)),win=s.windows[w];
      const wmBefore=this.wm();
      if(win.fired){
        if(wmBefore<win.end+c.lateness){win.count++;this.emit(win);s.lateUpdates++;s.status[ev.id]='late-updated'}
        else if(c.side){s.side++;s.status[ev.id]='side-output'}
        else{s.dropped++;s.status[ev.id]='dropped'}
      }else{win.count++;s.status[ev.id]='ok'}
      if(ev.et>s.maxEt)s.maxEt=ev.et;
      const wm=this.wm();
      for(const x of s.windows)if(!x.fired&&x.end<=wm){x.fired=true;this.emit(x)}
      s.cursor++;
      if(c.ckptEvery>0&&s.cursor%c.ckptEvery===0){this.ckpt=deep({st:s});this.ckpts++}
    }
  }
  crash(){
    this.crashes++;
    const before=this.st.cursor;
    if(this.ckpt){const d=deep(this.ckpt);this.st=d.st;this.st.maxEt=d.st.maxEt===null?-Infinity:d.st.maxEt}else this.initState();
    this.replayed+=before-this.st.cursor;
    return{lost:before-this.st.cursor,restoredTo:this.st.cursor};
  }
  finish(){
    this.step(this.events.length);
    for(const x of this.st.windows)if(!x.fired){x.fired=true;this.emit(x)}
  }
  state(){
    const s=this.st,rows=this.sink.rows;
    const naiveSum=Array(this.nw).fill(0);rows.forEach(r=>naiveSum[r.w]+=r.count);
    const latest=Array(this.nw).fill(null);rows.forEach(r=>{if(latest[r.w]===null||r.seq>latest[r.w].seq)latest[r.w]=r});
    return{
      cfg:this.cfg,cursor:s.cursor,total:this.events.length,
      maxEt:s.maxEt===-Infinity?null:s.maxEt,watermark:this.wm()===-Infinity?null:this.wm(),
      windows:s.windows.map(w=>({...w,truth:this.truth[w.w],sinkLatest:latest[w.w]?latest[w.w].count:null,sinkSum:naiveSum[w.w],rows:rows.filter(r=>r.w===w.w).length})),
      lateUpdates:s.lateUpdates,side:s.side,dropped:s.dropped,
      crashes:this.crashes,replayed:this.replayed,ckpts:this.ckpts,ckptCursor:this.ckpt?this.ckpt.st.cursor:0,
      sinkRows:rows.length,
      points:this.events.map(e=>({et:e.et,at:e.at,status:s.status[e.id]}))
    };
  }
}
module.exports={StreamRun};
