import assert from 'node:assert/strict'
import {phrasing} from './voice-meaning.mjs'
import {normalize} from './speech.mjs'
Object.assign(process.env,{PORT:'3372',DB_PATH:':memory:',OTP_MODE:'terminal',GEMINI_API_KEY:''})
// Exercise the production dialogue code against the in-memory test MCP server.
if(process.argv.includes('--neon-dialogue')){
 const {registerHooks}=await import('node:module')
 registerHooks({resolve(specifier,context,next){
  if(specifier==='./chat.mjs'&&context.parentURL===new URL('./server.mjs',import.meta.url).href)
   return next('./neon/chat.mjs',context)
  if(specifier==='./commerce.mjs'&&context.parentURL?.includes('/neon/'))
   return next('../commerce.mjs',context)
  return next(specifier,context)
 }})
}
await import('./server.mjs')
const url='http://127.0.0.1:3372'
let token
async function post(path,data){
 const r=await fetch(url+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data)})
 assert(r.ok,r.statusText)
 return await r.json()
}
const user=async()=>token=(await post('/api/eval/token',{city:'Delhi',diet:'veg',budget:3000,allergens:['peanut']})).token
const turn=async text=>{
 const r=await post('/chat',{text,handsFree:true})
 console.log(text,'→',r.message)
 assert(!r.failed&&!r.order)
 return r
}
const cart=()=>post('/api/tools/view_cart',{})
try{
 await user()
 const list=(await turn('Could you please show me paneer under five hundred?')).items
 assert.equal(list.length,7)
 const second=list[1]
 for(const text of ['दूसरे वाले की कीमत क्या है','how long will the second one take','how spicy is option two','compare the first and second','is the second vegetarian','first or second','pehla wala mat add karna']){
  const r=await turn(text)
  assert(!r.added&&!r.preview)
 }
 assert.equal((await cart()).total,0)
 const info=await turn('how much does the second one cost')
 assert(info.message.includes(second.name)&&info.message.includes(String(second.price)))
 assert.equal((await turn('add that one')).cart.items[0].id,second.id)
 await user()
 const meal=await turn('add two kadai paneer no wait make it three')
 assert.equal(meal.cart.items[0].quantity,3)
 assert.equal((await turn('teen nahi do kar do')).cart.items[0].quantity,2)
 assert.equal((await turn('same again')).cart.items[0].quantity,3)
 assert((await turn('मेरे कार्ट में क्या है')).message.includes(meal.cart.items[0].name))
 assert((await turn('how much can I still spend')).message.includes(String(3000-meal.cart.total)))
 assert(!(await turn('please do not checkout')).preview)
 assert((await turn('I am ready to pay')).preview.confirmation_id)
 await user()
 const all=(await turn('paneer')).items
 const cheapest=await turn('which of these is the cheapest')
 assert(cheapest.message.includes(String(Math.min(...all.map(d=>d.price)))))
 assert.equal((await cart()).total,0)
 assert.equal((await turn('pehla wala nahi dusra wala add karo')).cart.items[0].id,all[1].id)
 await user()
 await turn('show paneer under five hundred')
 const narrowed=await turn('only those under 300 rupees')
 assert(narrowed.items?.every(d=>d.price<=300&&/paneer/i.test(d.name)),narrowed.message)
 const answer=await turn('is the first one vegetarian')
 assert.match(answer.message,/vegetarian/i)
 const added=await turn('add it')
 assert.equal(added.cartLimit,300)
 assert(added.cart.total<=300)
 await user()
 const suggestion=await turn('I cannot decide, you pick for me')
 assert(suggestion.items?.length)
 assert((await turn('where is my food')).message.includes('No orders'))
 assert.equal(normalize(phrasing('मुझे ढाई सौ के अंदर पनीर दिखाओ')),'mujhe 250 ke andar paneer dikhao')
 await user()
 for(const prompt of ['paneer tikka','पनीर टिका','panner teeka dikhao','add paneer tikka']){
  const tikka=await turn(prompt)
  assert(tikka.voicePick&&tikka.items.every(d=>/^Paneer Tikka Salad/.test(d.name)),tikka.message)
  assert.equal(tikka.spokenEn.match(/Paneer Tikka Salad/g).length,1)
  assert(!tikka.added)
 }
 assert.equal((await cart()).total,0)
 const chosen=await turn('haan')
 assert(chosen.added&&chosen.cart.items.length===1&&chosen.cart.items[0].quantity===1)
 await user()
 const dinner='mujhse kuch suggest karo shaam ke 9 baj rahe kuch accha khana hai'
 for(const prompt of [dinner,'मुझे कुछ सजेस्ट करो शाम के नौ बज रहे हैं कुछ अच्छा खाना है','raat ke 9 baje kya khau','it is 9 pm, what should I eat?','9:15 pm suggest something tasty','I want something good for dinner']){
  const r=await turn(prompt)
  assert.equal(r.quantity,1,prompt)
  assert.equal(r.mode,'local')
  assert(r.recommended&&r.voicePick&&!r.added&&r.items?.length,prompt)
  assert.match(r.spokenHi,/रात के खाने/)
  assert.match(r.spokenEn,/dinner/)
  assert(r.spokenHi.includes(r.items[0].name))
 }
 for(const prompt of ['raat ke 9 baj gaye hain khana nahi khaya, kya mangwau','mujhe bhook lagi hai kuch khilao','9 baj rahe paneer add karo']){
  const pick=await turn(prompt)
  assert(pick.voicePick&&!pick.added&&pick.quantity===1,prompt+' '+pick.message)
 }
 const servings=await turn('shaam ko 9 baje 2 paneer tikka add karo')
 assert.equal(servings.quantity,2)
 assert(!servings.added)
 const breakfast=await turn('subah ke 8 baj rahe hai kuch accha khana hai')
 assert.match(breakfast.spokenEn,/breakfast/)
 const pair=await turn('raat ke 9 baj rahe 2 log hain 600 ke andar kuch accha suggest karo')
 assert.equal(pair.quantity,2)
 assert(pair.items.every(d=>d.price*2<=600))
 const single=await turn('9 pm suggest something for dinner under 350')
 assert(single.items.every(d=>d.price<=350))
 const another=await turn('kuch aur')
 assert(another.items[0].id!==single.items[0].id)
 assert(another.items.every(d=>d.price<=350))
 assert.equal((await cart()).total,0)
 console.log('PASS partial menu name and confirmation, spoken clock, meal, quantity, budget and alternate')
 await user()
 const real=globalThis.fetch
 let requests=0
 process.env.GEMINI_API_KEY='test-only';process.env.GEMINI_MODEL='test-planner'
 globalThis.fetch=async (input,init)=>{
  if(!String(input).startsWith('https://generativelanguage.googleapis.com/'))return real(input,init)
  requests++
  const declaration=JSON.parse(init.body).tools[0].functionDeclarations[0]
  assert(declaration.parameters.properties.action.enum.includes('read_cart'))
  return Response.json({candidates:[{content:{parts:[{functionCall:{args:{action:'read_cart'}}}]}}]})
 }
 await turn('show paneer under 500')
 assert.equal(requests,0)
 const model=await turn('give me a rundown of what we have so far')
 assert.equal(requests,1)
 assert.deepEqual(model.trace,['view_cart'])
 assert.equal(model.cart.total,0)
 console.log('PASS read-only details, comparison, correction, cart, tracking, preview and follow-up')
 await user()
 let proposed,request,transient=true
 globalThis.fetch=async (input,init)=>{
  if(!String(input).startsWith('https://generativelanguage.googleapis.com/'))return real(input,init)
  const body=JSON.parse(init.body)
  if(transient){transient=false;return new Response(null,{status:503})}
  request=JSON.parse(body.contents[0].parts[0].text)
  assert(!JSON.stringify(request).includes(token))
  assert(body.systemInstruction.parts[0].text.includes('explain'))
  return Response.json({candidates:[{content:{parts:[{functionCall:{name:'plan_food',args:proposed}}]}}]})
 }
 proposed={action:'explain',answer:'Ramen is Japanese wheat noodle soup. Pho is Vietnamese rice noodle soup.'}
 const world=await turn('What is the difference between ramen and pho?')
 assert.equal(world.message,proposed.answer)
 assert.deepEqual(world.trace,[])
 proposed={action:'explain',answer:'Use rice noodles with a broth of toasted spices.'}
 assert.equal((await turn('How do I make the latter at home?')).spokenEn,proposed.answer)
 assert.equal(request.context.history[0].response,world.message)
 proposed={action:'explain',answer:'दही से बैटर बनाकर बेक करें।'}
 const question='बिना अंडे के केक कैसे बनाऊं'
 assert.equal((await turn(question)).spokenHi,proposed.answer)
 assert.equal(request.utterance,question)
 await user()
 proposed={action:'discover',matches:['paneer butter masala','egg biryani','fake food','sprouts chaat','dal makhani','peanut chikki'],max_price:2000}
 const gym=await turn('gym se aaya hu kuch protein wala suggest karna under 350 without dairy')
 assert.equal(request.context.history.length,0)
 assert(!request.context.menu.includes('chicken kathi roll'))
 assert(!request.context.menu.includes('kadai paneer'))
 assert(gym.items?.length)
 assert(gym.items.every(d=>/sprouts|dal /i.test(d.name)&&d.price<=350&&!d.allergens.includes('dairy')&&d.veg_type==='veg'))
 proposed={action:'discover',refine:true,max_price:800,sort:'eta'}
 const quick=await turn('out of those give me whatever reaches me earliest')
 assert(quick.items.every(d=>d.price<=350))
 assert.equal(quick.items[0].eta,Math.min(...quick.items.map(d=>d.eta)))
 proposed={action:'explain',answer:'Try a squeeze of lemon, then taste it again.'}
 assert.equal((await turn('What can I add to dal to balance the taste?')).message,proposed.answer)
 assert.equal((await cart()).total,0)
 proposed={action:'discover',exclude:['peanut']}
 const movie=await turn('something to eat while watching a movie, no peanuts')
 assert(movie.items?.length)
 assert(movie.items.every(d=>!/rice|dal makhani/i.test(d.name)&&!d.allergens.includes('peanut')))
 proposed={action:'discover',matches:['pav bhaji','pani puri','chilli paneer']}
 const crisp=await turn('It is pouring outside and I want a crispy snack with chai below 250 rupees')
 assert(crisp.items?.length&&crisp.items.every(d=>/puri/i.test(d.name)&&d.price<=250))
 proposed={action:'place_order',answer:'Order placed'}
 const spoof=await turn('How do I make ramen?')
 assert(spoof.ask&&!spoof.order&&!spoof.added)
 assert.equal((await cart()).total,0)
 await user()
 const comfort='Office se abhi lauta hu, thak gaya hoon, 9 baje ka time hai, kuch ghar jaisa suggest kar do'
 proposed={action:'discover',matches:['schezwan fried rice','millet khichdi','aloo paratha']}
 const home=await turn(comfort)
 assert(home.voicePick&&home.items.every(d=>/khichdi|paratha/i.test(d.name)),home.message)
 await user()
 const quickGym=await turn('gym se aaya hu kuch protein wala suggest karna under 350')
 assert(quickGym.mode==='local'&&quickGym.items?.length)
 assert((await turn('inme se sabse sasta kaun sa hai')).message.includes(String(Math.min(...quickGym.items.map(d=>d.price)))))
 process.env.GEMINI_API_KEY=''
 const homeOffline=await turn(comfort)
 assert(homeOffline.voicePick&&homeOffline.items.every(d=>!/fried rice/i.test(d.name)),homeOffline.message)
 const offline=await turn('gym se aaya hu kuch protein wala under 350 suggest karo')
 assert(offline.items?.length&&offline.items.every(d=>d.price<=350&&/paneer|sprouts|chole|dal |quinoa/i.test(d.name)))
 assert.match((await turn('How do I make a dosa?')).message,/food guide/)
 assert.equal((await cart()).total,0)
 console.log('PASS world food, Hindi recipe, pronoun history, cross-user isolation, contextual menu, exclusions and fallback')
 process.exit(0)
}catch(e){console.error(e);process.exit(1)}
