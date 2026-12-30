import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const source='https://studflow.andruskryabin2008.chatgpt.site/api/'
async function get(path){
 const r=await fetch(source+path,{redirect:'error',signal:AbortSignal.timeout(25000)})
 assert.ok(r.ok&&r.headers.get('x-offline')!=='1',path+' unavailable: '+r.status)
 const data=Buffer.from(await r.arrayBuffer())
 assert.ok(data.length<3_000_000)
 return data
}
async function refresh(){
 const registry=await get('registry')
 const {registry:schools,parts}=JSON.parse(registry)
 assert.ok(schools.length>=1200&&parts===18)
 const blocks=[gzipSync(registry).toString('base64')]
 let tables=0
 for(let first=0;first<parts;first+=3)await Promise.all([0,1,2].map(async off=>{
  const i=first+off
  const pack=await get('pack/'+i)
  const data=JSON.parse(gunzipSync(pack,{maxOutputLength:16*1024*1024}))
  assert.deepEqual(Object.keys(data).sort(),schools.filter(s=>s.part===i).map(s=>s.id).sort())
  for(const entry of Object.values(data))assert.ok(Number.isFinite(entry.t)&&Array.isArray(entry.r)&&entry.r.length>0)
  tables+=Object.keys(data).length
  blocks[1+i]=pack.toString('base64')
 }))
 assert.ok(tables>=450)
 console.log('Вузов и филиалов',schools.length,'таблиц',tables)
 return blocks
}
mkdirSync('dist',{recursive:true})
cpSync('site','dist',{recursive:true})
const html=readFileSync('site/index.html','utf8')
const begin=html.indexOf('["H4sI'),end=html.indexOf('"]',begin)+2
assert.ok(begin>0&&end>begin)
assert.equal(JSON.parse(html.slice(begin,end)).length,19)
if(!process.argv.includes('--snapshot')){
 const blocks=await refresh()
 const date=new Date().toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'})
 const output=html.slice(0,begin)+JSON.stringify(blocks)+html.slice(end).replace(/\d{2}\.\d{2}\.\d{4}/,date)
 writeFileSync('dist/index.html',output)
}
