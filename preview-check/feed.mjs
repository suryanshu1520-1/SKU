import zlib from 'node:zlib';
const all=[];let off=0,total=Infinity,limit=100;
while(off<total&&off<3000){const r=await fetch(`https://www.tark.live/api/intelligence/feed?limit=${limit}&offset=${off}`);if(!r.ok){console.log('ERR',r.status,off);break}const j=await r.json();total=j.totalCount;if(!j.items.length)break;for(const i of j.items)all.push({id:i.id,h:i.headline,s:i.source,m:i.ministry,d:i.published_at,c:i.coverage_scope,b:i.summary?.bullets});off+=j.items.length;await new Promise(r=>setTimeout(r,300))}
console.log('COUNT',all.length,total);
const z=zlib.gzipSync(JSON.stringify(all),{level:9}).toString('base64');for(let i=0;i<z.length;i+=3000)console.log('DAT',z.slice(i,i+3000));
