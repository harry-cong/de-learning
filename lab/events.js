// 실습 1: 광고 이벤트 퍼널 생성기 + 리포트 (독립 집계 vs 조인)
const {rng}=require('./rng');
const PLACEMENTS=['app_home','feed','search','video'];
class EventLab{
  generate({n=2000,ctr=3,cvr=10,loss=0,dupPct=0,copyDims=false,seed=7}){
    const r=rng(seed);n=Math.min(50000,Math.max(100,n|0));
    const imps=[],clicks=[],convs=[];let eid=0;
    for(let i=0;i<n;i++){
      const request_id='r-'+i,campaign_id=1+i%3,placement=PLACEMENTS[Math.floor(r()*4)];
      imps.push({event_id:'e'+(++eid),request_id,campaign_id,placement});
      if(r()<ctr/100){
        const lost=r()<loss/100,cid='e'+(++eid);
        const c={event_id:cid,request_id:lost?null:request_id,campaign_id,placement:copyDims?placement:undefined,cost:350000,_true:{request_id,placement}};
        clicks.push(c);
        if(r()<dupPct/100)clicks.push({...c});          // 클라이언트 재전송: 같은 event_id
        if(r()<cvr/100){const l2=r()<loss/100;convs.push({event_id:'e'+(++eid),request_id:l2?null:request_id,campaign_id,_true:{placement}})}
      }
    }
    this.d={imps,clicks,convs,params:{n,ctr,cvr,loss,dupPct,copyDims}};
    return this.summary();
  }
  summary(){const d=this.d;return{impressions:d.imps.length,clicks:d.clicks.length,uniqueClicks:new Set(d.clicks.map(c=>c.event_id)).size,conversions:d.convs.length,sample:[...d.imps.slice(0,2),...d.clicks.slice(0,3).map(({_true,...c})=>c)]}}
  report({by='campaign',mode='agg',dedup=false}){
    const d=this.d;if(!d)throw new Error('먼저 이벤트를 생성하세요');
    const keyImp=i=>by==='campaign'?i.campaign_id:i.placement;
    const impBy={};d.imps.forEach(i=>{const k=keyImp(i);impBy[k]=(impBy[k]||0)+1});
    const impByReq=new Map(d.imps.map(i=>[i.request_id,i]));
    let cl=d.clicks;if(dedup){const s=new Set();cl=cl.filter(c=>!s.has(c.event_id)&&s.add(c.event_id))}
    const trueCl=(()=>{const s=new Set(),o={};d.clicks.forEach(c=>{if(s.has(c.event_id))return;s.add(c.event_id);const k=by==='campaign'?c.campaign_id:c._true.placement;o[k]=(o[k]||0)+1});return o})();
    const clkBy={};let unavailable=false,orphan=0;
    for(const c of cl){
      let k;
      if(mode==='agg'){
        if(by==='campaign')k=c.campaign_id;
        else if(c.placement!==undefined)k=c.placement;
        else{unavailable=true;continue}
      }else{
        const i=c.request_id?impByReq.get(c.request_id):null;
        if(!i){orphan++;continue}
        k=keyImp(i);
      }
      clkBy[k]=(clkBy[k]||0)+1;
    }
    const keys=Object.keys(impBy).sort();
    const rows=keys.map(k=>({key:k,imp:impBy[k],clk:unavailable?null:(clkBy[k]||0),trueClk:trueCl[k]||0,
      ctr:unavailable?null:((clkBy[k]||0)/impBy[k]*100),trueCtr:(trueCl[k]||0)/impBy[k]*100}));
    const billedClicks=cl.length,trueClicks=new Set(d.clicks.map(c=>c.event_id)).size;
    return{rows,unavailable,orphan,billedClicks,trueClicks,rawClicks:d.clicks.length};
  }
}
module.exports={EventLab};
