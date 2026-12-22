import assert from 'node:assert/strict'
Object.assign(process.env,{DB_PATH:':memory:',PORT:'3382',GEMINI_API_KEY:''})
await import('./server.mjs')
async function api(token,path,body,status=200){
 const r=await fetch('http://127.0.0.1:3382/'+path,{method:body?'POST':'GET',body:JSON.stringify(body),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}})
 const data=await r.json()
 assert.equal(r.status,status,path+' '+data.error)
 return data
}
async function test(){
 const user=async name=>{
 const prefs={city:'Bengaluru',budget:2000,diet:'veg',allergens:[]}
 const {token}=await api('','api/eval/token',prefs)
 await api(token,'profile',{...prefs,name,address:'Test address',phone:'9123456789'})
 return token
 }
 const a=await user('Yash'),b=await user('Neha'),c=await user('Other')
 const list=t=>api(t,'balances')
 const pay=(t,e,action,amount,status)=>api(t,'balances',{id:e.id,action,amount,revision:e.revision},status)
 const entry=d=>d.people[0].entries[0]
 async function transfer(){
 const {key,choices}=await api(a,'party',{action:'create'})
 const dish=choices[0].id
 await api(b,'party',{key,action:'join'})
 await api(a,'party',{key,action:'add',dish})
 const {version}=await api(b,'party',{key,action:'add',dish})
 await api(a,'party',{key,action:'finish',version})
 await api(a,'api/tools/add_to_cart',{dish_id:dish,quantity:0},400)
 return choices[0].price
 }
 async function place(){
 const {confirmation_id}=await api(a,'api/tools/preview_order',{})
 const order=await api(a,'api/tools/place_order',{confirmation_id})
 await api(a,'api/tools/place_order',{confirmation_id},400)
 return order.order_id
 }
 await transfer()
 await api(a,'discard-group',{id:(await api(a,'me')).groupCart})
 assert.equal((await list(b)).owe,0)
 const amount=await transfer()
 assert.equal((await list(a)).due,0)
 const id=await place()
 const account=await list(b)
 assert.equal(account.owe,amount)
 assert.equal(account.people[0].name,'Yash')
 assert.equal((await list(a)).due,amount)
 assert.equal((await list(c)).people.length,0)
 let e=entry(account)
 await pay(c,e,'report',10,400)
 await pay(b,e,'report',amount+1,400)
 let r=entry(await pay(b,e,'report',20))
 await pay(b,e,'report',20,400)
 await pay(b,r,'accept',undefined,400)
 r=entry(await pay(a,r,'reject'))
 r=entry(await pay(b,r,'report',10))
 r=entry(await pay(b,r,'withdraw'))
 r=entry(await pay(b,r,'report',20))
 assert.equal((await list(a)).due,amount)
 const partial=entry(await pay(a,r,'accept'))
 assert.equal(partial.remaining,amount-20)
 await pay(a,r,'accept',undefined,400)
 const full=entry(await pay(b,partial,'report',amount-20))
 assert.equal((await pay(a,full,'accept')).due,0)
 assert.equal((await list(b)).owe,0)
 await api(a,'api/tools/cancel_order',{order_id:id})
 assert.equal((await list(a)).owe,amount)
 assert.equal((await list(b)).due,amount)
 await transfer()
 const second=await place()
 assert.equal((await list(b)).owe,amount)
 await api(a,'api/tools/cancel_order',{order_id:second})
 assert.equal((await list(b)).owe,0)
 console.log('PASS: transfer, discard, identical dishes, placement, privacy, duplicate requests, partial and full payments, rejection, withdrawal, cancellation and refund')
}
test().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
