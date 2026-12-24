// Abertura do Norte: mede se ela fica lisa (celular 390x844 @3x, CPU 4x mais lenta).
// Rastreia o navegador e soma o tempo de pintura e rasterização; falha se a abertura
// voltar a redesenhar a tela a cada quadro. Uso: node tests/navegador/abertura-fluidez.cjs
const { chromium } = require('playwright'); const http=require('http'); const fs=require('fs'); const path=require('path');
const raiz=path.resolve(__dirname,'../..'); const falso=fs.readFileSync(path.join(__dirname,'firebase-falso.mjs'),'utf8');
const TIPOS={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'};
const sv=http.createServer((q,r)=>{let a=path.join(raiz,decodeURIComponent(q.url.split('?')[0]));if(fs.existsSync(a)&&fs.statSync(a).isDirectory())a=path.join(a,'index.html');if(!fs.existsSync(a)){r.writeHead(404);return r.end();}r.writeHead(200,{'Content-Type':TIPOS[path.extname(a)]||'application/octet-stream'});fs.createReadStream(a).pipe(r);}).listen(0);
(async()=>{const b=await chromium.launch({args:['--enable-gpu-rasterization']}); const res=[];
for(let rep=0;rep<2;rep++){
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3});
await ctx.route('https://www.gstatic.com/firebasejs/**',r=>r.fulfill({contentType:'text/javascript',body:falso}));
await require('./taxas-falsas.cjs').taxasFalsas(ctx);
await ctx.addInitScript(()=>{localStorage.setItem('norte:tema','claro');window.__q=[];let ult=performance.now();const f=(t)=>{if(document.querySelector('.abertura'))window.__q.push(t-ult);ult=t;requestAnimationFrame(f)};requestAnimationFrame(f);});
const pg=await ctx.newPage(); const cdp=await ctx.newCDPSession(pg); await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
await b.startTracing(pg,{categories:['devtools.timeline','disabled-by-default-devtools.timeline']});
await pg.goto(`http://localhost:${sv.address().port}/app/`); await pg.waitForTimeout(8000);
const tr=JSON.parse((await b.stopTracing()).toString()).traceEvents;
const soma={}; for(const e of tr){ if(e.ph==='X'&&['Paint','RasterTask','Layout','UpdateLayoutTree','PrePaint','Layerize','UpdateLayer','PaintImage'].includes(e.name)){soma[e.name]=(soma[e.name]||0)+e.dur/1000;} }
const pinturas=tr.filter(e=>e.name==='Paint'&&e.ph==='X').length;
const q=(await pg.evaluate(()=>window.__q)).slice(2).sort((a,b)=>a-b);
res.push({quadros:q.length,p95:+q[Math.floor(q.length*.95)].toFixed(1),max:+q[q.length-1].toFixed(0),acima34ms:q.filter(x=>x>34).length,pinturas,ms:Object.fromEntries(Object.entries(soma).map(([k,v])=>[k,Math.round(v)]))});
await ctx.close();}
console.log(JSON.stringify(res)); await b.close(); sv.close();
const ruim=res.filter(r=>r.ms.RasterTask>600||r.pinturas>120); if(ruim.length){console.error('abertura redesenhando demais',ruim); process.exit(1);} console.log('ok');})();
