
import {POLICY_FILES} from './policy-files.mjs';
const m=new Map();for(const f of POLICY_FILES)for(const s of [...f.steps.map(x=>x.source),...f.changed.flatMap(c=>c.sources)])m.set(s.url,f.id);
await Promise.all([...m].map(async([u,id])=>{let r;for(let i=0;i<2;i++){try{const q=await fetch(u,{headers:{'user-agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36'},signal:AbortSignal.timeout(20000)});r=q.status;if(q.ok)break}catch(e){r=e.cause?.code||e.name}}if(r!==200)console.log('LINK',r,id,u)}));console.log('LINKS checked',m.size);process.exit(0);
