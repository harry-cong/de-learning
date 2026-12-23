// 실습 8: 데이터 품질 규칙과 이상 탐지
// 시간별 파티션 10일치(240개)의 요약 지표를 만들고, 마지막 3일(72시간)에 장애를 심는다.
// 사용자가 켠 품질 규칙을 마지막 3일에 적용해 무엇을 잡고, 무엇을 놓치고, 무엇을 잘못 울리는지 보여준다.
// 단순화: 행 단위 데이터가 아니라 파티션 요약 통계만 다룬다(실제 도구도 결국 이런 지표를 계산한다).
const {rng}=require('./rng');
const H=240,EVAL=168;
const INC={
  ios_drop:{name:'iOS SDK 배포 버그: iOS 이벤트 65% 유실',from:180,to:200,metric:['vol_total','vol_seg']},
  country_case:{name:'웹 수집기 변경: country가 "KR" → "kr"',from:186,to:239,metric:['accepted']},
  null_campaign:{name:'프로듀서 필드명 변경: campaign_id가 12% null',from:195,to:239,metric:['null']},
  dup:{name:'dedup 잡 장애: 중복 6%',from:205,to:209,metric:['dup']},
  late:{name:'업스트림 지연: 파티션이 4시간 늦게 도착',from:214,to:214,metric:['fresh']},
  unit:{name:'단위 변경: cost가 micros → 원(÷1,000,000)',from:222,to:239,metric:['range']},
};
const PROMO=176; // 정상 이벤트: 프로모션으로 트래픽 +45% (장애 아님)
const hourName=h=>`12-${String(Math.floor(h/24)+1).padStart(2,'0')} ${String(h%24).padStart(2,'0')}시`;

function build(seed,on){
  const r=rng(seed),noise=s=>1+(r()+r()+r()-1.5)*s;
  const rows=[];
  for(let h=0;h<H;h++){
    const hr=h%24,diurnal=0.25+0.75*Math.pow(Math.sin(Math.max(0,(hr-4))/20*Math.PI),1.5),wk=(Math.floor(h/24)%7===5||Math.floor(h/24)%7===6)?1.15:1;
    let base=60000*diurnal*wk*(h===PROMO?1.45:1);
    let os={android:base*0.55*noise(0.06),ios:base*0.30*noise(0.06),web:base*0.15*noise(0.08)};
    const act=k=>on[k]&&h>=INC[k].from&&h<=INC[k].to;
    if(act('ios_drop'))os.ios*=0.35;
    const total=os.android+os.ios+os.web;
    rows.push({h,name:hourName(h),total:Math.round(total),os:{android:Math.round(os.android),ios:Math.round(os.ios),web:Math.round(os.web)},
      nullPct:act('null_campaign')?12*noise(0.1):0.05*noise(0.5),
      dupPct:act('dup')?6*noise(0.1):0.1*noise(0.5),
      delayH:act('late')?4.2:0.3*noise(0.4)+(r()<0.02?1.2:0),          // 가끔 1.5시간 정도 늦는 정상 지연
      costMed:act('unit')?0.5*noise(0.05):500000*noise(0.07),
      invalidPct:act('country_case')?0.15*85*noise(0.05):0.08*noise(0.5),  // 웹(15%) 중 KR 비중 85%가 무효값이 됨
    });
  }
  return rows;
}
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)]};

function run(b){
  const on={};for(const k in INC)on[k]=b.inc?b.inc[k]!==false:true;
  const R={vol_total:{on:true,th:30},vol_seg:{on:false,th:30},null:{on:true,th:1},dup:{on:true,th:1},fresh:{on:true,th:2},range:{on:false,th:3},accepted:{on:false,th:1}};
  for(const k in R)if(b.rules&&b.rules[k]){if('on' in b.rules[k])R[k].on=!!b.rules[k].on;if('th' in b.rules[k])R[k].th=Math.max(0,+b.rules[k].th)}
  const baseMode=b.baseline==='static'?'static':'seasonal';
  const wap=b.wap===true||b.wap==='true';
  const rows=build(+b.seed||21,on);
  const out=[];
  for(let h=EVAL;h<H;h++){
    const x=rows[h],prev=[1,2,3,4,5,6,7].map(k=>rows[h-24*k]);
    const bTotal=baseMode==='seasonal'?median(prev.map(p=>p.total)):median(rows.slice(0,EVAL).map(p=>p.total));
    const a={};const det={};
    const vt=(x.total/bTotal-1)*100;det.vol_total=vt;if(R.vol_total.on&&Math.abs(vt)>R.vol_total.th)a.vol_total=true;
    let worst=0,wos='';for(const o of ['android','ios','web']){const bo=baseMode==='seasonal'?median(prev.map(p=>p.os[o])):median(rows.slice(0,EVAL).map(p=>p.os[o]));const d=(x.os[o]/bo-1)*100;if(Math.abs(d)>Math.abs(worst)){worst=d;wos=o}}
    det.vol_seg=worst;det.vol_seg_os=wos;if(R.vol_seg.on&&Math.abs(worst)>R.vol_seg.th)a.vol_seg=true;
    det.null=x.nullPct;if(R.null.on&&x.nullPct>R.null.th)a.null=true;
    det.dup=x.dupPct;if(R.dup.on&&x.dupPct>R.dup.th)a.dup=true;
    det.fresh=x.delayH;if(R.fresh.on&&x.delayH>R.fresh.th)a.fresh=true;
    const cm=median(prev.map(p=>p.costMed)),ratio=x.costMed/cm;det.range=ratio;if(R.range.on&&(ratio>R.range.th||ratio<1/R.range.th))a.range=true;
    det.accepted=x.invalidPct;if(R.accepted.on&&x.invalidPct>R.accepted.th)a.accepted=true;
    const active=Object.keys(INC).filter(k=>on[k]&&h>=INC[k].from&&h<=INC[k].to);
    const truthMetrics=new Set(active.flatMap(k=>INC[k].metric));
    const falseA=Object.keys(a).filter(m=>!truthMetrics.has(m));
    const bad=active.length>0;
    // WAP: 차단 규칙이 울리면 이 파티션은 공개(publish)하지 않는다
    const blocked=wap&&Object.keys(a).length>0;
    out.push({h,name:x.name,total:x.total,base:Math.round(bTotal),alerts:a,det,active,falseA,bad,blocked,promo:h===PROMO});
  }
  const incidents=Object.entries(INC).filter(([k])=>on[k]).map(([k,v])=>{
    let first=null,by=[];for(const o of out){if(o.h<v.from||o.h>v.to)continue;const hit=v.metric.filter(m=>o.alerts[m]);if(hit.length){first=o.h;by=hit;break}}
    return {k,name:v.name,from:hourName(v.from),to:hourName(v.to),hours:v.to-v.from+1,detected:first!=null,delay:first==null?null:first-v.from,by,catchers:v.metric}});
  const falseAlarms=out.reduce((a,o)=>a+o.falseA.length,0),alertHours=out.filter(o=>Object.keys(o.alerts).length).length;
  const badPublished=out.filter(o=>o.bad&&!o.blocked).length,goodBlocked=out.filter(o=>!o.bad&&o.blocked).length;
  return {rules:R,baseline:baseMode,wap,hours:out,incidents,falseAlarms,alertHours,badPublished,goodBlocked,badHours:out.filter(o=>o.bad).length,promo:hourName(PROMO),incDefs:Object.fromEntries(Object.entries(INC).map(([k,v])=>[k,v.name]))};
}
module.exports={quality:run};
