import assert from 'node:assert/strict'
Object.assign(process.env,{PORT:'3357',DB_PATH:':memory:',OTP_MODE:'terminal',GEMINI_API_KEY:''})
await import('./server.mjs')
const base='http://localhost:3357'
async function post(path,body,token){
 const r=await fetch(base+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
 assert(r.ok);return r.json()
}
async function test(){
 const user=async(allergens=[],budget=3000)=>(await post('/api/eval/token',{diet:"nonveg",city:'Mumbai',allergens,budget})).token
 let token=await user()
 const turn=(text,handsFree=true)=>post('/chat',{text,handsFree},token)
 const noBir=r=>{
 assert(r.items?.length&&r.items.length<=7,r.message)
 assert(!r.items.some(d=>/bir.y?ani|biryani/i.test(d.name)))
 assert(!r.order&&!r.added)
 return r.items[0].name.split(' (')[0]
 }
 for(const handsFree of [true,false]){
 token=await user()
 const start=await turn('biryani under 450',handsFree)
 assert(start.items.every(d=>/biryani/i.test(d.name)))
 const names=new Set()
 for(const t of ['mujhe biryani nahi khani','kuch aur suggest karo biryani ke alawa','kuch aur','something else']){
 const r=await turn(t,handsFree)
 names.add(noBir(r));assert(r.items.every(d=>d.price<=450))
 }
 assert.equal(names.size,4)
 for(const t of ['spaici','कुछ स्पाइसी बताओ','spicey','kuch aur']){
 const r=await turn(t,handsFree)
 noBir(r);assert(r.items.every(d=>d.spice_level>=4&&d.price<=450))
 }
 const mild=await turn('kam spicy',handsFree)
 noBir(mild);assert(mild.items.every(d=>d.spice_level<=2))
 const paneer=await turn('biryani nahi paneer chahiye',handsFree)
 noBir(paneer);assert(paneer.items.every(d=>/paneer/i.test(d.name)))
 const list=await turn('under 500',handsFree)
 assert(list.items.length&&!list.items.some(d=>/biryani/i.test(d.name)))
 assert.equal((await post('/api/tools/view_cart',{},token)).total,0)
 const yes=await turn('ab biryani dikhao',handsFree)
 assert(yes.items?.length&&yes.items.every(d=>/biryani/i.test(d.name)))
 }
 for(const text of ['मुझे बिरयानी नहीं खानी','बिरयानी के अलावा कुछ और बताओ','बिरयानी मत दिखाओ',"I don’t want biryani",'anything but biryani','biryani nhi chahiye','biryani chhod ke kuch batao']){
 token=await user()
 noBir(await turn(text))
 }
 token=await user()
 const hot=await turn('spicy under 350')
 assert(hot.items.every(d=>d.price<=350&&d.spice_level>=4))
 const no=await turn('no')
 assert(no.items.length&&no.items.every(d=>d.price<=350&&d.spice_level>=4&&d.name.split(' (')[0]!==hot.items[0].name.split(' (')[0]))
 const none=await turn('no biryani under 1')
 assert(!none.items&&none.ask)
 assert(!(await turn('first')).added)
 await turn('reset preferences')
 assert((await turn('biryani')).items.length)
 console.log('PASS Hindi, Hinglish, English, exclusions, variety, heat, budget, reset, no stale selection')
}
test().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
