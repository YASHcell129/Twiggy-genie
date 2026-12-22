import assert from 'node:assert/strict'
process.env.DB_PATH=':memory:'
process.env.PORT='3291'
delete process.env.GEMINI_API_KEY
await import('./server.mjs')
const {db,state,save}=await import('./commerce.mjs')
let token
async function post(route,body,status=200){
 const r=await fetch('http://127.0.0.1:3291/'+route,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await r.json()
 assert.equal(r.status,status,data.error)
 return data
}
const chat=(text,checkout)=>post('chat',{text,checkout})
async function test(){
 token=(await post('api/eval/token',{city:'Bengaluru',diet:'veg',budget:4000})).token
 const uid=db.prepare('SELECT id FROM users').get().id
 const a=await chat('Bhai mujhe panner aur chinese dikhao')
 assert.match(a.message,/mile/)
 const p=a.items.find(d=>d.name.includes('Paneer')&&d.cuisine!=='Chinese')
 const n=a.items.find(d=>d.name.includes('Noodles'))
 assert.notEqual(p.restaurant_id,n.restaurant_id)
 for(const d of [p,n]){
 const result=await chat(d.id)
 assert(result.added&&!result.preview&&!result.order)
 }
 assert.equal(state(uid).orders.length,0)
 assert(!(await chat('yes')).order)
 const first=(await chat('preview')).preview
 assert.equal(first.items.length,2)
 await post('api/tools/add_to_cart',{dish_id:p.id,quantity:2,set:true})
 const next=(await chat('preview')).preview
 assert(!(await chat('yes',{id:first.confirmation_id,method:'Demo card'})).order)
 assert.equal(state(uid).orders.length,0)
 const pay={id:next.confirmation_id,method:'Demo UPI'}
 const o=(await chat('yes',pay)).order
 assert.equal(o.total,p.price*2+n.price)
 assert(!(await chat('yes',pay)).order)
 assert.equal(state(uid).orders.length,1)
 for(const [i,status] of ['PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY','DELIVERED'].entries()){
 const s=state(uid);s.orders[0].time=Date.now()-15000*i;save(uid,s)
 assert.equal((await post('api/tools/track_order',{order_id:o.order_id})).status,status)
 }
 assert.equal((await post('reorder',{order_id:o.order_id})).total,o.total)
 await post('reorder',{order_id:o.order_id},400)
 const b=await chat('show me dosa')
 assert.match(b.message,/Found/)
 console.log('PASS: bilingual search, mixed cart, explicit preview, stale/repeated checkout, five stages, reorder')
}
test().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
