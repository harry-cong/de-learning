// 실습 4(개인정보): 회원 구역(A) → 수집 게이트웨이/동의(B) → 광고 구역(C) 모형.
// 단순화: 단일 프로세스 메모리, 사용자 200명, 이벤트는 즉시 처리(일부만 지연 큐), 법적 판단은 다루지 않음.
import crypto from 'node:crypto';   // 2b단계에서 Web Crypto로 교체 예정
import {rng} from './rng.js';

const ZERO_ADID='00000000-0000-0000-0000-000000000000';
const CATS=[['game',20],['shopping',25],['travel',15],['finance',12],['beauty',12],['sports',12],['health:diabetes',2],['religion',2]];
const SENSITIVE=new Set(['health:diabetes','religion']);
const SUR='김이박최정강조윤장임한오서신권황안송류홍'.split(''),GIV=['민준','서연','도윤','하은','지호','수아','현우','지민','예준','채원','건우','다은','준서','유진','시우','서윤'];
const ALLOWED=['event_id','event_type','event_ts','ad_key','consent','geo','campaign_id','category','cost_micros'];
const PII_RE=[/[\w.+-]+@[\w-]+\.[\w.]+/,/01[016789]-?\d{3,4}-?\d{4}/];

class PrivacyLab{
  constructor(){this.reset()}
  reset(cfg={}){
    this.cfg=Object.assign({keyMode:'hmac',allowlist:true,piiScan:true,consentRule:'restrictive',k:20,blockSensitive:true,segConsumer:true},cfg);
    const r=this.r=rng(2026);
    this.secret='K_ad_2026H2:'+crypto.randomBytes(16).toString('hex');   // KMS에만 있다고 가정
    const uuid=()=>Array.from({length:32},()=>Math.floor(r()*16).toString(16)).join('').replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/,'$1-$2-$3-$4-$5');
    this.users=[];
    for(let i=0;i<200;i++){
      const att=r()<0.2,child=r()<0.03,birth=child?2014+Math.floor(r()*3):1965+Math.floor(r()*40);
      const ints=new Set();const pick=()=>{let t=r()*100,acc=0;for(const[c,w]of CATS){acc+=w;if(t<acc)return c}return 'shopping'};
      const n=1+Math.floor(r()*3);for(let j=0;j<n;j++)ints.add(pick());
      this.users.push({member_id:'m'+String(1001+i),name:SUR[i%SUR.length]+GIV[Math.floor(r()*GIV.length)],
        phone:`010-${1000+Math.floor(r()*9000)}-${1000+Math.floor(r()*9000)}`,email:`user${1001+i}@example.com`,
        birth,gender:r()<0.5?'F':'M',child,adid:att?ZERO_ADID:uuid(),
        consent:{ad_personalization:r()<0.75,member_attr:r()<0.3,os_tracking:att?'denied':'authorized'},interests:[...ints]});
    }
    // C 구역 저장소
    this.C={events:[],consent:new Map(),attr:new Map(),seg:new Map(),freq:new Map(),suppress:new Set(),erasurePending:new Set(),quarantine:0};
    this.late=[];this.seq=0;
    this.m={raw:0,measurement:0,personalization:0,leak:0,quarantined:0,dropNoKey:0,piiInC:0,lateFlushed:0};
    this.log=[];this.note('초기화: 회원 200명, 키 방식='+this.cfg.keyMode);
    // 동의 상태를 C의 consent 토픽에 초기 발행
    for(const u of this.users){const k=this.key(u.adid);if(k){this.C.consent.set(k,{...u.consent});this.publishAttr(u)}}
  }
  note(m){this.log.unshift(m);if(this.log.length>50)this.log.pop()}
  config(c){const keyChanged=c.keyMode&&c.keyMode!==this.cfg.keyMode;Object.assign(this.cfg,c);
    if(keyChanged){const keep={...this.cfg};this.reset(keep);this.note('키 방식이 바뀌어 광고 구역을 초기화했습니다 → '+keep.keyMode)}}
  // ── B 구역: 가명 키
  key(adid){
    if(!adid||adid===ZERO_ADID)return null;
    const m=this.cfg.keyMode,v='adid:'+adid.toLowerCase();
    if(m==='raw')return adid;
    if(m==='sha256')return crypto.createHash('sha256').update(v).digest('hex').slice(0,22);
    return crypto.createHmac('sha256',this.secret).update(v).digest('base64url').slice(0,22);
  }
  ageBand(b){const a=2026-b;return a<14?'child':a<20?'10대':a<30?'20대':a<40?'30대':a<50?'40대':'50대+'}
  publishAttr(u){const k=this.key(u.adid);if(!k)return;
    if(u.consent.member_attr&&!u.child)this.C.attr.set(k,{age_band:this.ageBand(u.birth),gender:u.gender});
    else this.C.attr.delete(k)}   // tombstone
  // ── 트래픽
  traffic({n=1000,latePct=10,buggyPct=3}){
    const r=this.r;let late=0;
    for(let i=0;i<n;i++){
      const u=this.users[Math.floor(r()*this.users.length)];
      const ev={event_id:'e'+(++this.seq),event_type:r()<0.9?'impression':'click',event_ts:Date.now(),adid:u.adid,
        ip:`211.${Math.floor(r()*255)}.${Math.floor(r()*255)}.${Math.floor(r()*255)}`,consent:{...u.consent},
        campaign_id:1+Math.floor(r()*5),category:u.interests[Math.floor(r()*u.interests.length)],cost_micros:200000,_child:u.child,_mid:u.member_id};
      if(r()<buggyPct/100){ev.member_id=u.member_id;ev.debug_query='login '+u.email}   // "디버깅용" 필드가 섞인 잘못된 SDK
      if(r()<latePct/100){this.late.push(ev);late++}else this.ingest(ev);
    }
    this.note(`트래픽 ${n}건 생성 (지연 대기 ${late}건)`);
  }
  flushLate(){const n=this.late.length;const l=this.late;this.late=[];l.forEach(e=>this.ingest(e));this.m.lateFlushed+=n;this.note(`지연 이벤트 ${n}건 도착·처리`)}
  // ── B: 수집 게이트웨이
  ingest(raw){
    this.m.raw++;
    if(this.cfg.piiScan){const txt=JSON.stringify(Object.fromEntries(Object.entries(raw).filter(([k])=>!k.startsWith('_'))));
      if(PII_RE.some(re=>re.test(txt))||raw.member_id){this.C.quarantine++;this.m.quarantined++;return}}
    const ad_key=this.key(raw.adid);
    let ev;
    if(this.cfg.allowlist){ev={};for(const f of ALLOWED)if(f in raw)ev[f]=raw[f];ev.ad_key=ad_key;ev.geo='KR-11'}
    else{ev={...raw,ad_key};delete ev._mid;delete ev._child}   // allowlist 끔: 원본 ADID·IP·member_id 그대로
    Object.defineProperty(ev,'_mid',{value:raw._mid,enumerable:false});Object.defineProperty(ev,'_child',{value:raw._child,enumerable:false});
    this.gate(ev);
  }
  // ── C: 프라이버시 게이트 (스트림)
  gate(ev){
    const C=this.C;C.events.push(ev);this.m.measurement++;
    if(ev.member_id||ev.adid||ev.debug_query)this.m.piiInC++;
    if(!ev.ad_key){this.m.dropNoKey++;return}
    const latest=C.consent.get(ev.ad_key);
    const snap=ev.consent&&ev.consent.ad_personalization;
    const allowed=this.cfg.consentRule==='restrictive'?(snap&&(latest?latest.ad_personalization:snap)):snap;
    if(!allowed||ev._child)return;
    this.m.personalization++;
    const u=this.users.find(x=>x.member_id===ev._mid);
    if(u&&!u.consent.ad_personalization)this.m.leak++;          // 이미 거부한 사용자가 맞춤형 경로로
    if(!C.seg.has(ev.category))C.seg.set(ev.category,new Set());
    C.seg.get(ev.category).add(ev.ad_key);
    C.freq.set(ev.ad_key,(C.freq.get(ev.ad_key)||0)+1);
  }
  // ── A: 동의 변경 (CMP)
  setConsent(member_id,field,value){
    const u=this.users.find(x=>x.member_id===member_id);if(!u)throw new Error('없는 회원');
    u.consent[field]=!!value;const k=this.key(u.adid);
    this.note(`${u.member_id} ${field}=${value?'동의':'거부/철회'}`);
    if(!k){this.note('  (광고 ID 없음: 광고 구역에 반영할 키가 없음)');return}
    this.C.consent.set(k,{...u.consent});
    if(field==='member_attr'){this.publishAttr(u);this.note(value?'  → user-attr 발행(연령대·성별만)':'  → user-attr tombstone');return}
    if(!value){
      this.C.suppress.add(k);this.note('  → Redis 차단 목록 즉시 추가');
      if(this.cfg.segConsumer){for(const s of this.C.seg.values())s.delete(k);this.C.freq.delete(k);this.note('  → erasure 소비: 세그먼트·빈도 상태 삭제')}
      else this.note('  ⚠ 세그먼트 잡이 erasure를 구독하지 않음 → 세그먼트에 남음');
      this.C.attr.delete(k);this.C.erasurePending.add(k);this.note('  → 레이크 삭제는 배치 대기');
    }else{this.C.suppress.delete(k);this.C.erasurePending.delete(k)}
  }
  optOutLateUsers(){   // 지연 이벤트가 아직 도착하지 않은 사용자 중 동의자를 철회시킴 (시나리오용)
    const ids=[...new Set(this.late.map(e=>e._mid))];let n=0;
    for(const id of ids){const u=this.users.find(x=>x.member_id===id);if(u.consent.ad_personalization&&u.adid!==ZERO_ADID){this.setConsent(id,'ad_personalization',false);n++}}
    this.note(`지연 이벤트가 남은 사용자 ${n}명이 맞춤형 광고를 철회`);return n}
  lakeBatch(){const before=this.C.events.length;const P=this.C.erasurePending;
    this.C.events=this.C.events.filter(e=>!P.has(e.ad_key));const del=before-this.C.events.length;
    this.note(`레이크 삭제 배치: ${P.size}개 키, ${del}행 삭제`);P.clear();return del}
  // ── 공격자: 유출된 외부 데이터(ADID+전화번호)로 재식별 시도
  attack(){
    const pool=this.users.filter(u=>u.adid!==ZERO_ADID).slice(0,80);
    const keys=new Map();                    // 공격자가 광고 구역에서 볼 수 있는 식별 값 → ad_key
    for(const e of this.C.events){if(e.ad_key)keys.set(e.ad_key,e.ad_key);if(e.adid&&e.ad_key)keys.set(e.adid,e.ad_key)}
    const segOf=k=>[...this.C.seg.entries()].filter(([,s])=>s.has(k)).map(([c])=>c);
    const hits=[];
    for(const u of pool){
      const tries=[u.adid,crypto.createHash('sha256').update('adid:'+u.adid.toLowerCase()).digest('hex').slice(0,22)];   // 공격자는 비밀키를 모름
      const t=tries.find(t=>keys.has(t)),k=t&&keys.get(t);
      if(k)hits.push({phone:u.phone.replace(/-(\d{4})-/,'-****-'),segments:segOf(k)});
    }
    this.note(`재식별 공격: 외부 데이터 ${pool.length}건 중 ${hits.length}건 매칭`);
    return{tried:pool.length,matched:hits.length,examples:hits.filter(h=>h.segments.length).slice(0,5)};
  }
  segments(){
    return[...this.C.seg.entries()].map(([c,s])=>{const n=[...s].filter(k=>!this.C.suppress.has(k)).length;
      const sens=SENSITIVE.has(c);let status='발행';
      if(sens&&this.cfg.blockSensitive)status='차단(민감)';else if(n<this.cfg.k)status=`차단(k<${this.cfg.k})`;
      return{category:c,size:n,sensitive:sens,status}}).sort((a,b)=>b.size-a.size);
  }
  dataMap(member_id){
    const u=this.users.find(x=>x.member_id===member_id);if(!u)throw new Error('없는 회원');
    const k=this.key(u.adid),C=this.C;
    return{member_id,ad_key:k,consent:u.consent,
      lakeRows:k?C.events.filter(e=>e.ad_key===k).length:0,
      piiRowsInC:C.events.filter(e=>e.member_id===u.member_id||e.adid===u.adid&&u.adid!==ZERO_ADID).length,
      segments:k?[...C.seg.entries()].filter(([,s])=>s.has(k)).map(([c])=>c):[],
      freq:k?(C.freq.get(k)||0):0,suppressed:k?C.suppress.has(k):false,attr:k?C.attr.get(k)||null:null,erasurePending:k?C.erasurePending.has(k):false};
  }
  state(){
    const C=this.C;
    return{cfg:this.cfg,m:this.m,lateQueued:this.late.length,
      users:this.users.slice(0,12).map(u=>({member_id:u.member_id,name:u.name[0]+'*'+u.name.slice(2),phone:u.phone.replace(/-(\d{4})-/,'-****-'),
        birth:u.birth,gender:u.gender,child:u.child,adid:u.adid===ZERO_ADID?'0000…(ATT 거부)':u.adid.slice(0,8)+'…',consent:u.consent,ad_key:this.key(u.adid)})),
      C:{events:C.events.length,consentKeys:C.consent.size,attrKeys:C.attr.size,suppress:C.suppress.size,erasurePending:C.erasurePending.size,quarantine:C.quarantine,
        sample:C.events.slice(-3).map(e=>({...e}))},
      segments:this.segments(),log:this.log};
  }
}
export {PrivacyLab};
