// 학습용 미니 Kafka: 토픽 1개, 컨슈머 그룹 1개("billing").
// 단순화: 단일 브로커(복제 없음), 메모리 저장, range 방식 파티션 할당, 하트비트/세션 타임아웃 없음.
const {rng,hash}=require('./rng');

class MiniKafka{
  constructor(){this.reset(3)}
  reset(np){
    this.np=np;this.parts=Array.from({length:np},()=>[]);
    this.members=new Map();          // id -> {pos:{p:nextOffset}}
    this.assign={};                  // memberId -> [p]
    this.committed={};               // p -> 다음에 읽을 offset (커밋된 값)
    this.generation=0;this.seq=0;this.rr=0;this.rnd=rng(1234);
    this.dedup=false;this.mode='eager';
    this.ledger={charges:0,dup:0,skipped:0,billed:0,truth:0,seen:new Set(),spend:{}};
    this.log=[];this.note('토픽 ad-click 생성: 파티션 '+np+'개');
  }
  note(m){this.log.unshift(m);if(this.log.length>40)this.log.pop()}
  config({dedup,mode}){if(dedup!==undefined)this.dedup=!!dedup;if(mode)this.mode=mode}

  produce({n=100,keyMode='campaign',skew=0.4}){
    const dist=Array(this.np).fill(0);
    for(let i=0;i<n;i++){
      const campaign=this.rnd()<skew?1:2+Math.floor(this.rnd()*29);
      const user='u'+Math.floor(this.rnd()*5000);
      const ev={event_id:'e-'+(++this.seq),campaign_id:campaign,user,cost_micros:100000+Math.floor(this.rnd()*400000)};
      let p;
      if(keyMode==='campaign')p=hash('c'+campaign)%this.np;
      else if(keyMode==='user')p=hash(user)%this.np;
      else p=(this.rr++)%this.np;
      const log=this.parts[p];log.push({offset:log.length,key:keyMode==='campaign'?campaign:keyMode==='user'?user:null,value:ev});
      dist[p]++;
    }
    this.note(`produce ${n}건 (key=${keyMode}) → 파티션별 ${dist.join('/')}`);
    return {dist};
  }

  rebalance(reason){
    this.generation++;
    const ids=[...this.members.keys()].sort();
    const old=this.assign;this.assign={};ids.forEach(id=>this.assign[id]=[]);
    for(let p=0;p<this.np;p++)if(ids.length)this.assign[ids[p%ids.length]].push(p);
    let reset=0;
    for(const id of ids){
      const m=this.members.get(id);
      for(const p of this.assign[id]){
        const kept=(old[id]||[]).includes(p);
        // eager: 모두 반납 후 재할당 → 모든 파티션이 커밋 지점부터 다시 시작
        // cooperative: 소유자가 안 바뀐 파티션은 기존 위치 유지
        if(this.mode==='eager'||!kept){
          const to=this.committed[p]||0;
          if((m.pos[p]||0)!==to)reset+=Math.abs((m.pos[p]||0)-to);
          m.pos[p]=to;
        }
      }
    }
    this.note(`⚖ 리밸런스 #${this.generation} (${reason}, ${this.mode}) 할당: `+(ids.map(id=>id+'='+JSON.stringify(this.assign[id])).join(' ')||'(없음)')+(reset?` — 커밋 이전 위치로 되돌아가 ${reset}건을 다시 읽게 됨`:''));
  }
  join(id){if(this.members.has(id))return;this.members.set(id,{pos:{}});this.rebalance(id+' 참가')}
  leave(id,graceful){
    if(!this.members.has(id))return;
    if(graceful)this.commit(id,true);
    this.members.delete(id);
    this.note(id+(graceful?' 정상 종료(커밋 후)':' 💥 크래시(커밋 없이 종료)'));
    this.rebalance(id+' 이탈');
  }
  charge(ev,from){
    const L=this.ledger;
    if(this.dedup&&L.seen.has(ev.event_id)){L.skipped++;return 'skip'}
    const dup=L.seen.has(ev.event_id);
    L.charges++;L.billed+=ev.cost_micros;
    if(dup)L.dup++;else{L.truth+=ev.cost_micros;L.seen.add(ev.event_id)}
    L.spend[ev.campaign_id]=(L.spend[ev.campaign_id]||0)+ev.cost_micros;
    return dup?'DUP':'ok';
  }
  poll(id,max=20){
    const m=this.members.get(id);if(!m)throw new Error('없는 컨슈머: '+id);
    const out=[];
    for(const p of this.assign[id]||[]){
      const log=this.parts[p];
      while((m.pos[p]||0)<log.length&&out.length<max){
        const r=log[m.pos[p]||0];m.pos[p]=(m.pos[p]||0)+1;
        out.push({p,offset:r.offset,event_id:r.value.event_id,campaign_id:r.value.campaign_id,result:this.charge(r.value)});
      }
    }
    if(out.length)this.note(`${id} poll → ${out.length}건 처리(과금)`+(out.some(o=>o.result==='DUP')?` ⚠ 중복 과금 ${out.filter(o=>o.result==='DUP').length}건`:''));
    return out;
  }
  commit(id,silent){
    const m=this.members.get(id);if(!m)return;
    for(const p of this.assign[id]||[])this.committed[p]=m.pos[p]||0;
    if(!silent)this.note(`${id} offset 커밋: `+(this.assign[id]||[]).map(p=>`P${p}=${this.committed[p]}`).join(' '));
  }
  seek(to){
    for(let p=0;p<this.np;p++)this.committed[p]=to==='beginning'?0:Math.min(this.parts[p].length,Math.max(0,+to));
    for(const m of this.members.values())for(let p=0;p<this.np;p++)m.pos[p]=this.committed[p];
    this.note('⏪ offset 되감기(replay) → '+(to==='beginning'?'처음부터':to));
  }
  state(){
    const owner={};for(const[id,ps]of Object.entries(this.assign))ps.forEach(p=>owner[p]=id);
    const L=this.ledger;
    return{
      np:this.np,generation:this.generation,dedup:this.dedup,mode:this.mode,
      partitions:this.parts.map((l,p)=>({p,end:l.length,committed:this.committed[p]||0,owner:owner[p]||null,lag:l.length-(this.committed[p]||0)})),
      members:[...this.members.entries()].map(([id,m])=>({id,assigned:this.assign[id]||[],
        uncommitted:(this.assign[id]||[]).reduce((s,p)=>s+Math.max(0,(m.pos[p]||0)-(this.committed[p]||0)),0),
        pos:Object.fromEntries((this.assign[id]||[]).map(p=>[p,m.pos[p]||0]))})),
      ledger:{charges:L.charges,unique:L.seen.size,dup:L.dup,skipped:L.skipped,billed:L.billed,truth:L.truth},
      produced:this.parts.reduce((s,l)=>s+l.length,0),log:this.log
    };
  }
}
module.exports={MiniKafka};
