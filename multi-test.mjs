import assert from 'node:assert/strict'
Object.assign(process.env,{PORT:'3358',DB_PATH:':memory:',OTP_MODE:'terminal',GEMINI_API_KEY:''})
await import('./server.mjs')
const base='http://localhost:3358'
async function post(path,body,token){
 const r=await fetch(base+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
 assert(r.ok);return r.json()
}
async function test(){
 const user=async(allergens=[],budget=3000)=>(await post('/api/eval/token',{diet:"nonveg",city:'Mumbai',allergens,budget})).token
 let token=await user()
 const turn=(text,handsFree=true)=>post('/chat',{text,handsFree},token)
 const sample='ek masala dosa ek veg thali do paneer tikka salad aur ek leman rais ye add kar do'
 const cart=()=>post('/api/tools/view_cart',{},token)
 for(const [text,voice] of [[sample,true],['एक मसाला डोसा एक वेज थाली दो पनीर टिक्का सलाद और एक लेमन राइस ये ऐड कर दो',true],['add one masala dosa, one veg thali, two paneer tikka salads and one lemon rice',false]]){
 token=await user()
 const r=await turn(text,voice)
 assert(r.added&&!r.order&&!r.preview,r.message)
 assert.equal(r.trace.filter(t=>t==='add_bundle').length,1)
 const basket=await cart()
 assert.deepEqual(basket.items.map(x=>[x.name.split(' (')[0],x.quantity]),[['Masala Dosa',1],['Veg Thali',1],['Paneer Tikka Salad',2],['Lemon Rice',1]])
 console.log(r.message)
 }
 const old=await cart()
 const over=await turn('add two masala dosa and one lemon rice under 500')
 assert(over.refused&&!over.added)
 assert.deepEqual(await cart(),old)
 token=await user([],500)
 assert((await turn(sample)).refused)
 assert.equal((await cart()).total,0)
 token=await user(['dairy'])
 const blocked=await turn(sample)
 assert(blocked.ask&&blocked.missing.some(l=>l.name==='paneer tikka salad'))
 assert.equal((await cart()).total,0)
 token=(await post('/api/eval/token',{diet:'veg',city:'Delhi',allergens:[],budget:3000})).token
 const partial=await turn(sample)
 console.log(partial.message)
 assert(partial.ask&&partial.missing.length===2)
 assert.equal((await cart()).total,0)
 const rest=await turn('baaki add karo')
 assert(rest.added&&rest.cart.items.length===2)
 assert(!(await turn('add the rest')).added)
 token=await user()
 for(const text of ['do dosa aur ek veg thali add mat karo','add zero dosa and two thali','add one dosa or two veg thali','add two masala dosa and one lemonade']){
 const r=await turn(text)
 assert(!r.added&&r.ask,text)
 assert.equal((await cart()).total,0)
 }
 const many=await turn('five people ke liye ek masala dosa do veg thali aur do lemon rice add karo')
 assert(many.added&&many.cart.items.reduce((n,d)=>n+d.quantity,0)===5,many.message)
 const res=await fetch(base+'/api/tools/add_bundle',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({ids:[many.cart.items[0].id,'missing'],limit:3000})})
 assert(!res.ok)
 assert.deepEqual(await cart(),many.cart)
 console.log('PASS multi-dish cart, three languages, budget, allergen, missing item, explicit partial add and rollback')
}
test().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
