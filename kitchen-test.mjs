import assert from 'node:assert/strict'
Object.assign(process.env,{PORT:'3397',DB_PATH:':memory:',GEMINI_API_KEY:'',OTP_MODE:'terminal'})
await import('./server.mjs')
const {db,state,save}=await import('./commerce.mjs')
async function api(token,path,body,code=200){
 const r=await fetch('http://localhost:3397/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)})
 const result=await r.json()
 assert.equal(r.status,code,path+' '+(result.error||''))
 return result
}
async function test(){
 const user=async(diet='nonveg',allergens=[])=> (await api('','api/eval/token',{city:'Delhi',budget:5000,diet,allergens})).token
 const host=await user(),guest=await user('veg',['dairy'])
 const uid=db.prepare('select id from users order by rowid limit 1').get().id
 await api('','kitchen',undefined,401)
 const plan={budget:1600,people:4,meat:2,dessert:false}
 const request=globalThis.fetch
 process.env.GEMINI_MODEL='test';process.env.GEMINI_API_KEY='test-only'
 globalThis.fetch=(url,...args)=>String(url).startsWith('https://generativelanguage.googleapis.com/')?Response.json({candidates:[{content:{parts:[{text:'["NOT IN MENU", "Kadai Paneer"]'}]}}]}):request(url,...args)
 const ranked=await api(host,'meal',{...plan,note:'paneer'})
 assert.deepEqual(ranked.likes,['Kadai Paneer'])
 globalThis.fetch=request;delete process.env.GEMINI_API_KEY
 const result=await api(host,'meal',plan)
 assert.equal(result.portions.length,4)
 assert.equal(result.portions.filter(x=>x.pick.veg_type==='nonveg').length,2)
 assert(result.total<=1600)
 await api(guest,'meal',plan,400)
 await api(host,'meal',{...plan,budget:1},400)
 const locks=result.portions.map(x=>x.pick.id)
 await api(host,'meal/add',{...plan,locks:[]},400)
 assert.equal((await api(host,'meal/add',{...plan,locks})).total,result.total)
 const s=state(uid);s.cart={};save(uid,s)
 const rows=(await api(host,'kitchen')).items
 const costly=rows.find(a=>rows.some(b=>a.name.split(' (')[0]===b.name.split(' (')[0]&&a.veg_type===b.veg_type&&b.price<a.price&&b.eta<=a.eta+10&&Math.abs(a.spice_level-b.spice_level)<=1&&b.allergens.every(t=>a.allergens.includes(t))))
 const old=await api(host,'api/tools/add_to_cart',{dish_id:costly.id,quantity:2})
 const offer=await api(host,'savings')
 assert(offer.total<old.total)
 await api(host,'savings',{stamp:'old'},400)
 const changed=await api(host,'savings',{stamp:offer.stamp})
 assert.equal(changed.total,offer.total);assert.equal(changed.items[0].quantity,2)
 await api(host,'preferences',{star:costly.id,goal:1400})
 assert(!(await api(guest,'me')).stars)
 const u=state(uid);u.cart={};u.orders=[{...changed,time:Date.now()-90000},{...old,time:Date.now()-90000,cancelled:true}];save(uid,u)
 assert.equal((await api(host,'spending')).months.at(-1).amount,changed.total)
 const {key,choices}=await api(host,'party',{action:'create',live:true})
 const room=(token,action,extra={},code)=>api(token,'party',{key,action,...extra},code)
 await room(guest,'join')
 await room(host,'vote',{restaurant:choices[0].restaurant})
 await room(guest,'limit',{limit:1})
 await room(host,'resolve',{},400)
 await room(guest,'limit',{limit:450})
 const r=await room(host,'resolve')
 const safe=r.seats[1].suggestion
 assert(safe.price<=450&&!safe.allergens.includes('dairy'))
 assert((await api(guest,'kitchen')).items.some(d=>d.id===safe.id))
 await room(host,'accept',{dish:r.seats[0].suggestion.id})
 const both=await room(guest,'accept',{dish:safe.id})
 await room(host,'finish',{version:both.version},400)
 await room(host,'ready')
 const ready=await room(guest,'ready')
 await room(guest,'finish',{version:ready.version},400)
 assert((await room(host,'finish',{version:ready.version})).closed)
 console.log('PASS meal mix, budget, cart swaps, spending, saved dishes, group exclusions, votes and locks')
}
test().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
