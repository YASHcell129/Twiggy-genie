import assert from 'node:assert/strict'
Object.assign(process.env,{DB_PATH:':memory:',PORT:'3379',GEMINI_API_KEY:'',OTP_MODE:'terminal'})
await import('./server.mjs')
const url='http://127.0.0.1:3379'
async function post(path,data,token){
 const res=await fetch(url+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data)})
 const obj=await res.json()
 assert(res.ok,obj.error)
 return obj
}
const user=async()=> (await post('/api/eval/token',{city:'Mumbai',diet:'veg',budget:5000,allergens:[]})).token
async function main(){
 const token=await user()
 const tool=(name,data={})=>post('/api/tools/'+name,data,token)
 const turn=(text,handsFree=false)=>post('/chat',{text,handsFree},token)
 const menu=(await tool('search_restaurants',{all_matches:true})).items
 const hot=menu.find(d=>/paneer/i.test(d.name)&&d.spice_level>=4)
 const rice=menu.find(d=>/lemon rice/i.test(d.name))
 await tool('add_to_cart',{dish_id:hot.id,quantity:2})
 await tool('add_to_cart',{dish_id:rice.id})
 const r=await turn('swap the paneer for something less spicy')
 assert(r.items?.length&&r.items.every(d=>d.spice_level<hot.spice_level),r.message)
 const cart=(await turn('first')).cart
 assert(cart.items.some(d=>d.id===rice.id&&d.quantity===1),'unrelated rice removed')
 assert(!cart.items.some(d=>d.id===hot.id))
 assert.equal(cart.items.find(d=>d.id===r.items[0].id).quantity,2)
 const another=menu.find(d=>/paneer/i.test(d.name)&&!cart.items.some(x=>x.id===d.id))
 await tool('add_to_cart',{dish_id:another.id})
 if(cart.items.some(d=>/paneer/i.test(d.name))){
 const ambiguous=await turn('swap the paneer for something less spicy',true)
 assert(ambiguous.ask&&!ambiguous.items)
 }
 console.log('PASS named swap, lower spice, quantity and unrelated cart line')
 const read=async key=>{
 const r=await fetch(url+'/order-events',{headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(9000)})
 assert.match(r.headers.get('content-type'),/text\/event-stream/)
 const reader=r.body.pipeThrough(new TextDecoderStream()).getReader()
 let buffer=''
 return async()=>{
 while(!buffer.includes('\n\n')){
 const {value,done}=await reader.read()
 if(done)return null
 buffer+=value
 }
 const i=buffer.indexOf('\n\n'),line=buffer.slice(0,i)
 buffer=buffer.slice(i+2)
 return JSON.parse(line.slice(6))
 }
 }
 assert.equal((await fetch(url+'/order-events')).status,401)
 const next=await read(token)
 assert.deepEqual((await next()).active,[])
 const preview=await tool('preview_order')
 const item=await tool('place_order',{confirmation_id:preview.confirmation_id})
 assert.equal((await next()).active[0].order_id,item.order_id)
 const other=await read(await user())
 assert.deepEqual((await other()).latest,[])
 await tool('cancel_order',{order_id:item.order_id})
 const ended=await next()
 assert.equal(ended.latest[0].status,'CANCELLED')
 assert.equal(ended.active.length,0)
 await post('/auth/logout',{},token)
 assert.equal(await next(),null)
 console.log('PASS live stream authentication, placement, isolation, cancellation and logout')
}
main().then(()=>process.exit()).catch(e=>{console.error(e);process.exit(1)})
