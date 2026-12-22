import assert from 'node:assert/strict'
process.env.DB_PATH=':memory:'
process.env.PORT='3357'
delete process.env.GEMINI_API_KEY
const realFetch=globalThis.fetch
globalThis.fetch=(url,...args)=>String(url).startsWith('https://api.open-meteo.com/')?Response.json({current:{temperature_2m:18,precipitation:2}}):realFetch(url,...args)
await import('./server.mjs')
const {db,state,save,run}=await import('./commerce.mjs')
const {optimize,recommend}=await import('./picks.mjs')
async function post(token,path,body,code=200){
 const r=await fetch('http://127.0.0.1:3357/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
 const v=await r.json()
 assert.equal(r.status,code,v.error||path)
 return v
}
async function test(){
 const user=async(allergens=[],city='Bengaluru')=>(await post('','api/eval/token',{city,budget:1200,diet:'veg',allergens})).token
 const a=await user(),uid=db.prepare('SELECT id FROM users').get().id
 const b=await user(['dairy']),c=await user([],'Pune')
 const namer=(t,name)=>post(t,'profile',{city:'Bengaluru',diet:'veg',name,phone:'9123456789',address:'Test lane',budget:1200,allergens:t===b?['dairy']:[]})
 await namer(a,'Yash Pathak')
 await namer(b,'Neha Kumar')
 const delhi=await user([],'Delhi')
 for(const [text,limit,language] of [['under 100',100,'en-IN'],['500 ke andar ki dishes dikhao',500,'hi-IN'],['1000',1000,'hi-IN'],['Show me dishes under 500',500,'en-IN'],['५०० के अंदर की डिशेज दिखाओ',500,'hi-IN'],['under 1500',1200,'en-IN']]){
 const result=await post(delhi,'chat',{text})
 assert.equal(result.language,language)
 assert.equal(result.limit,limit)
 assert(result.browse&&result.items.length>0)
 const all=await post(delhi,'api/tools/search_restaurants',{max_price:limit,all_matches:true})
 assert.deepEqual(new Set(result.items.map(d=>d.id)),new Set(all.items.map(d=>d.id)))
 assert(result.items.every(d=>d.price<=limit))
 if(limit>100)assert(result.items[0].price>100)
 }
 const spoken=await post(a,'chat',{text:'मुझे ३०० के अंदर डोसा दिखाओ'})
 assert(spoken.items?.length&&spoken.items.every(d=>d.price<=300&&/dosa/i.test(d.name)))
 assert(run(uid,'shield',{}).eligible>0)
 const args={mode:'plan',budget:500,people:2}
 const plan=await post(a,'picks',args)
 assert(plan.plans.length&&plan.plans.every(x=>x.items.length===2&&x.total<=500))
 assert(plan.w.rain)
 const rows=[{name:'A',price:10,score:1},{name:'A (Large)',price:15,score:5},{name:'B',price:10,score:4},{name:'C',price:10,score:3}]
 assert.equal(optimize(rows,2,25)[0].score,9)
 assert.equal(optimize(rows,2,20)[0].score,7)
 assert.deepEqual(optimize(rows,2,10),[])
 const dish=run(uid,'search_restaurants',{query:'dosa'}).items[0]
 assert(recommend(state(uid),[dish],plan.w,9).ranked[0].why.some(w=>w.includes('rain')))
 const ids=plan.plans[0].items.map(x=>x.id)
 await post(a,'add-picks',{ids,limit:1},400)
 assert.equal(run(uid,'view_cart',{}).total,0)
 const x=await post(a,'party',{action:'create'}),key=x.key
 const party=(token,action,dish,code,version)=>post(token,'party',{action,key,dish,version},code)
 await party(c,'join',undefined,400)
 await party(b,'read',undefined,400)
 const y=await party(b,'join')
 assert.deepEqual(y.seats.map(s=>s.name),['Yash Pathak','Neha Kumar'])
 assert(!JSON.stringify(y.seats).includes('9123456789'))
 const dairy=x.choices.find(d=>d.allergens.includes('dairy'))
 await party(b,'add',dairy.id,400)
 const first=await party(a,'add',dairy.id)
 const both=await party(b,'add',y.choices[0].id)
 assert.equal(both.total,dairy.price+y.choices[0].price)
 assert(!JSON.stringify(both.seats).includes(uid))
 await party(b,'finish',undefined,400,both.version)
 await party(a,'finish',undefined,400,first.version)
 const done=await party(a,'finish',undefined,200,both.version)
 assert(done.closed)
 await party(a,'finish',undefined,400,both.version)
 assert.equal(run(uid,'view_cart',{}).total,both.total)
 assert.equal(state(uid).orders.length,0)
 run(uid,'place_order',run(uid,'preview_order',{}))
 const s=state(uid)
 s.orders[0].time-=70000;save(uid,s)
 const surprise=await post(a,'picks',{...args,mode:'surprise'})
 assert.equal(surprise.picks.length,1)
 assert.equal(surprise.memory.count,1)
 assert.equal((await post(b,'picks',args)).memory.count,0)
 await post(a,'memory',{enabled:false})
 assert.equal((await post(a,'picks',args)).memory.count,0)
 console.log('PASS: optimizer, simulated rain, atomic budget rejection, access, split, stale basket, checkout, memory isolation and mystery')
}
test().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
