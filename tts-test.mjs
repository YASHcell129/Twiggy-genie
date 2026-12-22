import assert from 'node:assert/strict'
Object.assign(process.env,{PORT:'3378',DB_PATH:':memory:',OTP_MODE:'terminal',SARVAM_API_KEY:'test-only',GEMINI_API_KEY:''})
const real=globalThis.fetch
let last
globalThis.fetch=async(url,options)=>{
 if(!String(url).startsWith('https://api.sarvam.ai/'))return real(url,options)
 assert.equal(options.headers['api-subscription-key'],'test-only')
 last=JSON.parse(options.body)
 if(last.text==='unavailable')return new Response('private upstream body',{status:503})
 if(last.text==='broken')return Response.json({audios:['bad']})
 const wav=Buffer.alloc(9644)
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
 wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
 wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34)
 wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
 return Response.json({audios:[wav.toString('base64')]})
}
await import('./server.mjs')
const base='http://localhost:3378'
const post=(path,data,token)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(data)})
async function test(){
 const {token}=await (await post('/api/eval/token',{city:'Delhi',diet:'veg',budget:5000})).json()
 const data={text:'चिली पनीर',language:'hi-IN'}
 assert.equal((await post('/voice/speak',data)).status,401)
 const speak=body=>post('/voice/speak',{...data,...body},token)
 assert.equal((await speak({speaker:'unknown'})).status,400)
 assert.equal((await speak({text:'x'.repeat(601)})).status,400)
 const r=await speak({})
 assert.match(r.headers.get('content-type'),/audio\/wav/)
 assert.equal(last.speaker,'priya')
 assert.equal(last.language_code,'hi-IN')
 assert.equal(last.text,data.text)
 assert.equal((await speak({text:'hello',language:'en-IN',speaker:'rahul'})).status,200)
 assert.equal(last.speaker,'rahul')
 assert.equal(last.language_code,'en-IN')
 assert.equal((await speak({text:'broken'})).status,502)
 const err=await speak({text:'unavailable'})
 assert.equal(err.status,502)
 assert(!(await err.text()).includes('private'))
 for(let i=0;i<11;i++)assert.equal((await speak({})).status,200)
 assert.equal((await speak({})).status,429)
 console.log('PASS authenticated AI audio, languages, validation, upstream errors and rate cap')
}
test().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
