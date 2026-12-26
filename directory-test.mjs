import assert from 'node:assert/strict'
Object.assign(process.env,{DB_PATH:':memory:',PORT:'3398',OTP_MODE:'terminal',GEMINI_API_KEY:''})
await import('./server.mjs')
const url='http://127.0.0.1:3398'
assert.equal((await fetch(url+'/directory')).status,401)
const {token}=await (await fetch(url+'/api/eval/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({city:'Delhi',diet:'veg',budget:500,allergens:['peanut']})})).json()
const get=async path=>(await fetch(url+path,{headers:{Authorization:'Bearer '+token}})).json()
const stores=await get('/directory')
assert.equal(stores.length,120)
const ids=new Set()
for(const r of stores){
 assert(r.rating>0&&r.rating<=5&&!('description' in r))
 const rows=await get('/directory/'+r.id)
 assert.equal(rows.length,25)
 for(const d of rows)ids.add(d.id)
}
assert.equal(ids.size,3000)
const menu=await get('/kitchen')
assert(menu.items.length&&menu.items.every(d=>ids.has(d.id)&&d.veg_type==='veg'&&d.price<=500&&!d.allergens.includes('peanut')))
console.log('PASS authenticated directory, ratings, all 120 menus, 3000 dishes and eligible cart choices')
process.exit()
