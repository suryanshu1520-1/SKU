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
for(const[k,w,h,m]of[['phone',390,844,true],['wide',1280,900,false]]){await size(w,h,m);await cmd('Page.navigate',{url:'http://127.0.0.1:8123/'});await sleep(6000);
 await ev(`document.querySelector('form')?.scrollIntoView({block:'center'})`);await sleep(400);await shot(k+'-home-support');
 await ev(`document.querySelector('#bar input').click()`);await sleep(400);await shot(k+'-home-off');console.log('FORM when off',await ev(`document.querySelectorAll('form').length+' '+/Support Tark|keep it running/.test(document.getElementById('root').innerText)`));await ev(`document.querySelector('#bar input').click()`);
 await ev(`location.hash='why'`);await sleep(600);await shot(k+'-why',m?.6:.5);
 await ev(`location.hash='brief'`);await sleep(1500);await ev('scrollTo(0,0)');await shot(k+'-brief',.8);
 console.log(await click('The story so far'));await sleep(700);await shot(k+'-story-dialog');
 await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);await ev(`document.activeElement?.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);await sleep(500);
 console.log('dialog left',await ev(`document.querySelectorAll('[role=dialog]').length`));if(await ev(`document.querySelectorAll('[role=dialog]').length`))await ev(`document.querySelector('[role=dialog] button[aria-label^=Close]')?.click()`);await sleep(400);
 console.log(await click('Open the full brief'));await sleep(700);await shot(k+'-full-top');console.log(await click('Story so far'));await sleep(1500);await shot(k+'-full-story');
 await ev(`document.querySelector('.brief-reader').scrollBy(0,900)`);await sleep(500);await shot(k+'-full-story2');
 await ev(`document.querySelector('.story-question').scrollIntoView({block:'center'})`);console.log(await click('Show the answer'));await sleep(500);await shot(k+'-full-question');
 console.log('NAV',await ev(`(()=>{const n=document.querySelector('.brief-navigation');return n.scrollWidth+'/'+n.clientWidth})()`));
}
process.exit(0);
