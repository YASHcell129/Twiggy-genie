import assert from 'node:assert/strict'
Object.assign(process.env,{PORT:'3399',DB_PATH:':memory:',OTP_MODE:'terminal',GEMINI_API_KEY:''})
await import('./server.mjs')
const base='http://localhost:3399'
async function post(path,body,token){
 const r=await fetch(base+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
 assert(r.ok);return r.json()
}
async function test(){
 const user=async(allergens=[],budget=3000)=>(await post('/api/eval/token',{diet:'veg',city:'Delhi',allergens,budget})).token
 let token=await user()
 const turn=(text,handsFree=true)=>post('/chat',{text,handsFree},token)
 for(const text of ['कुछ तुम सजेस्ट करो','why this','something else','panner','tum suggest karo','isse sasta dikhao','why this','add it','mera total kitna hai']){
 const r=await turn(text);console.log(text,r.message,r.items?.length,r.trace)
 assert(!r.failed&&!r.order)
 }
 for(const [n,t] of [[6,'सातवाँ वाला'],[5,'sixth'],[4,'पांचवा'],[6,'option seven']]){
 token=await user()
 const list=await turn('paneer')
 assert.equal(list.items.length,7)
 assert(list.items.every(d=>/paneer/i.test(d.name)))
 const choice=await turn(t)
 assert.equal(choice.cart?.items[0]?.id,list.items[n].id,t+' '+choice.message)
 }
 token=await user(['dairy'],300)
 const rec=await turn('कुछ तुम सजेस्ट करो')
 assert(rec.recommended&&rec.items.every(d=>d.price<=300&&!d.allergens.includes('dairy')&&d.veg_type==='veg'))
 assert.equal(rec.language,'hi-IN')
 const why=await turn('why this')
 assert.equal(why.items[0].id,rec.items[0].id)
 assert.equal(why.language,'en-IN')
 const alt=await turn('something else')
 assert.notEqual(alt.items[0].id,why.items[0].id)
 assert.equal((await post('/api/tools/view_cart',{},token)).total,0)
 const selected=await turn('add it')
 assert.equal(selected.cart?.items[0]?.id,alt.items[0].id)
 token=await user()
 const paneer=await turn('panner',false)
 const best=await turn('kuch tum suggest karo',false)
 assert(best.recommended&&best.items.every(d=>/paneer/i.test(d.name)))
 assert.equal((await turn('add it',false)).cart.items[0].id,best.items[0].id)
 console.log('PASS contextual recommendations, 7 choices, follow-ups and safe selection')
}
test().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
