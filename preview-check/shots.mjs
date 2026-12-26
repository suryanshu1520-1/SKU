import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';
const root=process.argv[2];const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'};
http.createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(root,p);if(!fs.existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});s.end(fs.readFileSync(f))}).listen(8123);
spawn('google-chrome',['--headless=new','--no-sandbox','--remote-debugging-port=9333','--user-data-dir=/tmp/cp','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let t;for(let i=0;i<40;i++){try{t=(await(await fetch('http://127.0.0.1:9333/json')).json()).find(x=>x.type==='page');if(t)break}catch{}await sleep(500)}
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const wait={};
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){wait[m.id]?.(m.result||m.error);return}if(m.method==='Runtime.exceptionThrown')console.log('EXC',m.params.exceptionDetails.exception?.description?.slice(0,400)||m.params.exceptionDetails.text);if(m.method==='Runtime.consoleAPICalled'&&['error','warning'].includes(m.params.type))console.log('CON',m.params.type,m.params.args.map(a=>a.value||a.description).join(' ').slice(0,300))};
const cmd=(method,params={})=>new Promise(r=>{wait[++id]=r;ws.send(JSON.stringify({id,method,params}))});
const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)console.log('EVALERR',JSON.stringify(r.exceptionDetails).slice(0,300));return r.result?.value};
await cmd('Page.enable');await cmd('Runtime.enable');
const shot=async(n,full)=>{const w=await ev(`JSON.stringify({w:innerWidth,sw:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,over:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1&&!e.closest('.brief-navigation,[role=tablist]')}).slice(0,6).map(e=>e.tagName+'.'+String(e.className?.baseVal??e.className).slice(0,60))})`);console.log('SIZE',n,w);
 const o={format:'jpeg',quality:55};if(full){const h=Math.min(JSON.parse(w).h,5200);o.captureBeyondViewport=true;o.clip={x:0,y:0,width:JSON.parse(w).w,height:h,scale:full}}
 const d=(await cmd('Page.captureScreenshot',o)).data||'';for(let i=0;i<d.length;i+=3000)console.log('IMG',n,d.slice(i,i+3000))};
const size=(width,height,mobile)=>cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
const click=l=>ev(`(()=>{const b=[...document.querySelectorAll('button,a')].filter(x=>x.textContent.trim()===${JSON.stringify(l)}).pop();if(!b)return 'none: ${l}';b.click();return 'ok'})()`);

const esc=async()=>{await ev(`document.querySelector('[role=dialog] button[aria-label^=Close]')?.click()`);await sleep(300)};
for(const[k,w,h,m]of[['phone',390,844,true],['wide',1280,900,false]]){await size(w,h,m);await cmd('Page.navigate',{url:'http://127.0.0.1:8123/'});await sleep(6000);
 console.log('HOME off',await ev(`/Support Tark|keep it running/.test(document.getElementById('root').innerText)`));
 await ev(`location.hash='brief'`);await sleep(1500);await ev('scrollTo(0,0)');await shot(k+'-brief');
 console.log('CARDS',await ev(`document.querySelectorAll('.news-signal').length+' cards, buttons visible '+[...document.querySelectorAll('.news-signal__story button')].filter(b=>b.checkVisibility()).length`));
 await ev(`document.querySelector('.news-signal__story button').scrollIntoView({block:'center'})`);await sleep(300);await shot(k+'-card');
 await ev(`document.querySelector('.news-signal__story button').click()`);await sleep(500);await shot(k+'-dialog');await esc();
 console.log(await click('Policy stories'));await sleep(500);await shot(k+'-index');
 const n=await ev(`document.querySelectorAll('.story-index li').length`);console.log('INDEX',n);
 for(let i=0;i<n;i++){await ev(`document.querySelectorAll('.story-index button')[${i}].click()`);await sleep(250);
  console.log('STORY',i,await ev(`(()=>{const d=document.querySelector('[role=dialog]'),s=d.querySelector('.custom-scrollbar');[...d.querySelectorAll('button')].find(b=>b.textContent==='Show the answer').click();return d.querySelector('h2').textContent+' top='+s.scrollTop+' over='+(s.scrollWidth-s.clientWidth)})()`),await ev(`new Promise(r=>setTimeout(()=>r(document.querySelector('.story-answer')?.textContent),100))`));
  if(i===1){await shot(k+'-one')}
  if(i===3){await ev(`document.querySelector('.story-question').scrollIntoView({block:'center'})`);await sleep(200);await shot(k+'-question')}
  await click('All policies');await sleep(200)}
 await esc();console.log('dialogs left',await ev(`document.querySelectorAll('[role=dialog]').length`));
 console.log(await click('Read brief'));await sleep(700);await shot(k+'-reader');
}
process.exit(0);
