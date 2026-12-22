import assert from 'node:assert/strict'
import {indianVoices,pronounce,hinglish,normalize,language} from './speech.mjs'
Object.assign(process.env,{PORT:'3386',DB_PATH:':memory:',GEMINI_API_KEY:''})
await import('./server.mjs')
const base='http://127.0.0.1:3386'
let token
async function post(path,data){
 const r=await fetch(base+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data)})
 assert(r.ok);return r.json()
}
async function test(){
 for(const [t,v] of [['पाँच सौ','500'],['दो कर दो','2 karo'],['first','#1'],['twenty five','25'],['पनीर दो ऐड करो','paneer 2 add karo'],['एक हजार','1000']])assert.equal(normalize(t),v)
 assert.equal(hinglish('मुझे पहला वाला दो'),'mujhe pehla wala do')
 const start=async (budget=4000,allergens=[])=>token=(await post('/api/eval/token',{city:'Delhi',diet:'veg',budget,allergens})).token
 const turn=text=>post('/chat',{text,handsFree:true})
 await start()
 assert.equal(pronounce('Chilli Paneer, Masala Dosa','hi-IN'),'चिली पनीर, मसाला डोसा')
 assert.equal(indianVoices([{lang:'en-US',name:'Premium'},{lang:'en_IN',name:'India'}],'en-IN')[0].name,'India')
 const empty=await turn('चेक आउट करो')
 assert(empty.ask&&!empty.preview&&empty.spokenHi.includes('ख़ाली'))
 let id
 for(const [t,n,lang] of [['पनीर दो ऐड करो',2,'hi-IN'],['ek aur badha do',3,'hi-IN'],['make it four',4,'en-IN'],['do kardo',2,'hi-IN'],['add one more',3,'en-IN'],['एक कम कर दो',2,'hi-IN'],['increase by two',4,'en-IN'],['paneer 3 kar do',3,'hi-IN'],['double it',6,'en-IN'],['do kar do',2,'hi-IN'],['ऐड वन मोर',3,'en-IN'],['do aur add karo',5,'hi-IN']]){
 const r=await turn(t)
 assert.equal(r.language,lang,t)
 assert.equal(r.cart?.items.length,1,t+' '+r.message)
 id??=r.cart.items[0].id
 assert.equal(r.cart.items[0].id,id)
 assert.equal(r.cart.items[0].quantity,n,t+' '+r.message)
 }
 for(const text of ['चेक आउट करो','checkout karo','check out kar do','चैक आउट कर दो','पेमेंट करो','बस इतना ही','बिल दिखाओ','proceed to checkout','checkout','ऑर्डर प्लेस करो']){
 const review=await turn(text)
 assert(review.preview?.confirmation_id&&review.preview.total>0,text+' '+review.message)
 assert.deepEqual(review.trace,['preview_order'])
 }
 for(const text of ['checkout mat karo','चेक आउट मत करो','payment failed','do not check out','add paneer before checkout']){
 const r=await turn(text)
 assert(!r.preview&&!r.order&&!r.added&&r.ask,text)
 }
 assert.equal((await turn('show my cart')).language,'en-IN')
 assert.equal((await turn('कार्ट दिखाओ')).language,'hi-IN')
 assert(!(await turn('paneer 101 add karo')).added)
 assert(!(await turn('paneer add mat karo')).added)
 await start(100)
 assert(!(await turn('panner 2 add karo')).added)
 await start(1000,['dairy'])
 assert(!(await turn('पनीर दो ऐड करो')).added)
 for(const [t,n] of [['दूसरा वाला दो',1],['pehla',0],['second',1],['तीसरा',2],['ek',0],['first',0]]){
 await start()
 const list=await turn('show paneer under five hundred')
 assert(list.items?.length>=3,list.message)
 const r=await turn(t)
 assert.equal(r.cart?.items[0].quantity,1,t)
 assert.equal(r.cart?.items[0].id,list.items[n].id,t+' '+r.message)
 }
 console.log('PASS: bilingual quantities, selection, language switches, transliteration, budget, allergens and negation')
}
test().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
