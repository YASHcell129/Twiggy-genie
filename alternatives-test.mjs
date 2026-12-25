import assert from 'node:assert/strict'
Object.assign(process.env,{PORT:'3374',DB_PATH:':memory:',OTP_MODE:'terminal',GEMINI_API_KEY:''})
await import('./server.mjs')
const base='http://localhost:3374'
async function post(path,body,token){
 const r=await fetch(base+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
 assert(r.ok);return r.json()
}
import intents from './data/twiggy_genie_v1/intents.json' with {type:'json'}
async function test(){
 for(const id of [5,6,15,20,29,34]){
 const {text,profile}=intents.find(x=>x.id===id)
 const {token}=await post('/api/eval/token',{budget:5000,...profile})
 const turn=(text,handsFree=false)=>post('/chat',{text,handsFree},token)
 const cart=()=>post('/api/tools/view_cart',{},token)
 const r=await turn(text)
 assert(r.refused&&r.unavailable&&!r.items&&!r.added&&!r.order,r.message)
 assert.equal(r.offer,[6,15,20,29].includes(id))
 assert.equal(r.reason,r.offer?'NO_AVAILABILITY':'BUDGET_CONFLICT')
 const no=await turn('no')
 assert(!no.items&&!no.added&&!no.order)
 assert(!(await turn('yes')).items)
 assert.equal((await cart()).total,0)
 if(!r.offer)continue
 const voice=await turn(text,true)
 assert(voice.offer,voice.message)
 const options=await turn('haan',true)
 assert(options.alternatives&&options.items.length<=7&&options.items.length>0,options.message)
 assert.equal(options.quantity,[15,29].includes(id)?2:1)
 assert(options.items.every(d=>!d.allergens.some(a=>profile.allergens.includes(a))))
 if(id===20)assert(options.items.every(d=>d.price<=150&&d.veg_type==='veg'))
 assert.equal((await cart()).total,0)
 const add=await turn('first')
 assert(add.added&&!add.order&&!add.preview&&add.cart.items[0].quantity===options.quantity)
 console.log('PASS',id,options.items[0].name)
 }
 const {token}=await post('/api/eval/token',{budget:500,diet:'veg',city:'Delhi',allergens:[]})
 const turn=text=>post('/chat',{text},token)
 assert((await turn('biryani')).offer)
 const d=(await post('/api/tools/search_restaurants',{query:'paneer'},token)).items[0]
 await post('/api/tools/add_to_cart',{dish_id:d.id},token)
 const preview=await post('/api/tools/preview_order',{},token)
 const yes=await turn('yes')
 assert(!yes.items&&!yes.added&&!yes.order&&yes.ask&&preview.confirmation_id)
 console.log('PASS all six misses, consent, quantity, diet, budget and stale proposal')
}
test().then(()=>process.exit()).catch(e=>{console.error(e);process.exit(1)})
