import {readdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
async function walk(dir){let files=[];for(const d of await readdir(dir,{withFileTypes:true})){const path=dir+'/'+d.name;if(d.isDirectory())files.push(...await walk(path));else files.push(path)}return files}
const files=(await walk('dist')).filter(p=>!p.endsWith('/sw.js')).sort()
const hash=createHash('sha256');for(const p of files)hash.update(await readFile(p))
const name='applychain-'+hash.digest('hex').slice(0,16)
await writeFile('dist/sw.js',`const CACHE=${JSON.stringify(name)}, ASSETS=${JSON.stringify(['./',...files.map(x=>'./'+x.slice(5))])};self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)))});self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(caches.open(CACHE).then(async c=>{const r=await c.match(e.request);if(r)return r;try{return await fetch(e.request)}catch(err){if(e.request.mode==='navigate')return(await c.match('./index.html'))||Response.error();return Response.error()}}))});`)
