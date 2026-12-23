// 실습 서비스: 외부 의존성 없는 Node 서버. 실행: node server.js  (기본 http://localhost:3000)
const http=require('http'),fs=require('fs'),path=require('path');
const {MiniKafka}=require('./kafka'),{StreamRun}=require('./stream'),{EventLab}=require('./events'),{PrivacyLab}=require('./privacy');
const {StorageLab}=require('./storage'),{BatchLab}=require('./batch'),ads=require('./ads'),{quality}=require('./quality');
const PORT=+process.env.PORT||3000,HOST=process.env.HOST||'127.0.0.1';
const PUB=path.join(__dirname,'public'),DOCS=path.join(__dirname,'..','docs');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json'};

const kafka=new MiniKafka(),events=new EventLab(),privacy=new PrivacyLab(),batch=new BatchLab();let run=null,storage=null;
const st=()=>storage||(storage=new StorageLab()); // 샘플 20만 행 생성은 첫 요청 때(약 1초)

const routes={
  'POST /api/e/generate':b=>events.generate(b),
  'POST /api/e/report':b=>events.report(b),
  'GET /api/k/state':()=>kafka.state(),
  'POST /api/k/reset':b=>{kafka.reset(Math.min(12,Math.max(1,+b.partitions||3)));return kafka.state()},
  'POST /api/k/config':b=>{kafka.config(b);return kafka.state()},
  'POST /api/k/produce':b=>({...kafka.produce({n:Math.min(5000,+b.n||100),keyMode:b.keyMode,skew:(+b.skew||0)/100}),state:kafka.state()}),
  'POST /api/k/join':b=>{kafka.join(String(b.member));return kafka.state()},
  'POST /api/k/leave':b=>{kafka.leave(String(b.member),!!b.graceful);return kafka.state()},
  'POST /api/k/poll':b=>({records:kafka.poll(String(b.member),Math.min(500,+b.max||20)),state:kafka.state()}),
  'POST /api/k/commit':b=>{kafka.commit(String(b.member));return kafka.state()},
  'POST /api/k/seek':b=>{kafka.seek(b.to);return kafka.state()},
  'POST /api/s/start':b=>{run=new StreamRun(b);return run.state()},
  'GET /api/s/state':()=>run?run.state():{empty:true},
  'POST /api/s/step':b=>{need();run.step(Math.min(500,+b.n||1));return run.state()},
  'POST /api/s/crash':()=>{need();const r=run.crash();return{...run.state(),crashInfo:r}},
  'GET /api/p/state':()=>privacy.state(),
  'POST /api/p/reset':b=>{privacy.reset(b||{});return privacy.state()},
  'POST /api/p/config':b=>{privacy.config(b);return privacy.state()},
  'POST /api/p/traffic':b=>{privacy.traffic({n:Math.min(5000,+b.n||1000),latePct:+b.latePct||0,buggyPct:+b.buggyPct||0});return privacy.state()},
  'POST /api/p/optoutlate':()=>({n:privacy.optOutLateUsers(),state:privacy.state()}),
  'POST /api/p/flush':()=>{privacy.flushLate();return privacy.state()},
  'POST /api/p/consent':b=>{privacy.setConsent(String(b.member_id),b.field==='member_attr'?'member_attr':'ad_personalization',!!b.value);return privacy.state()},
  'POST /api/p/lakebatch':()=>({deleted:privacy.lakeBatch(),state:privacy.state()}),
  'POST /api/p/attack':()=>({attack:privacy.attack(),state:privacy.state()}),
  'POST /api/p/datamap':b=>privacy.dataMap(String(b.member_id)),
  'POST /api/s/finish':()=>{need();run.finish();return run.state()},
  'GET /api/st/info':()=>st().info(),
  'POST /api/st/reset':b=>{st().reset(b||{});return st().info()},
  'POST /api/st/query':b=>st().query(b||{}),
  'GET /api/b/state':()=>batch.state(),
  'POST /api/b/reset':b=>batch.reset(b||{}),
  'POST /api/b/config':b=>{batch.config(b||{});return batch.state()},
  'POST /api/b/advance':()=>{batch.advance();return batch.state()},
  'POST /api/b/run':b=>{batch.run(b.dt,'manual');return batch.state()},
  'POST /api/b/backfill':b=>{batch.backfill(b.from,b.to);return batch.state()},
  'POST /api/ad/pacing':b=>ads.pacing(b||{}),
  'POST /api/ad/freqcap':b=>ads.freqcap(b||{}),
  'POST /api/ad/attribution':b=>ads.attribution(b||{}),
  'POST /api/ad/ivt':b=>ads.ivt(b||{}),
  'POST /api/q/run':b=>quality(b||{}),
};
function need(){if(!run)throw new Error('먼저 스트림을 시작하세요')}

function send(res,code,body,type){res.writeHead(code,{'Content-Type':type||'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(body)}
function serveFile(res,base,rel){
  const f=path.normalize(path.join(base,rel));
  if(!f.startsWith(base))return send(res,403,'forbidden','text/plain');
  fs.readFile(f,(e,d)=>e?send(res,404,'not found','text/plain'):send(res,200,d,MIME[path.extname(f)]||'application/octet-stream'));
}
http.createServer((req,res)=>{
  const url=new URL(req.url,'http://x'),key=req.method+' '+url.pathname;
  if(routes[key]){
    let buf='';req.on('data',c=>{buf+=c;if(buf.length>1e6)req.destroy()});
    req.on('end',()=>{try{send(res,200,JSON.stringify(routes[key](buf?JSON.parse(buf):{})))}catch(e){send(res,400,JSON.stringify({error:e.message}))}});
    return;
  }
  let p=url.pathname;
  if(p.startsWith('/docs/'))return serveFile(res,DOCS,p.slice(6)||'index.html');
  if(p==='/')p='/index.html';else if(!path.extname(p))p+='.html';
  serveFile(res,PUB,p);
}).listen(PORT,HOST,()=>console.log(`실습 서비스 실행 중: http://localhost:${PORT}  (Ctrl+C로 종료)`));
