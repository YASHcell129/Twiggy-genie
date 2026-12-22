import {recommend} from './picks.mjs'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import {state,save,allergies,names,status} from './commerce.mjs'

export function browseAmount(q){
 const t=q.toLowerCase().replace(/(\d),(?=\d{3}\b)/g,'$1').replace(/\b(?:five hundred|paanch sau|panch sau)\b/g,'500').replace(/\b(?:one thousand|ek hazaar|ek hajar)\b/g,'1000')
 const amounts=t.match(/\d+/g)
 if(amounts?.length!==1||amounts[0].length>8||/^\s*\d\s*$/.test(t))return null
 // Leave dish names, allergens, quantities and ETA constraints to the full parser.
 const rest=t.replace(/\d+|₹|[.!?]/g,' ').replace(/\b(show|me|all|the|available|food|items?|options?|dishes|dish|meals?|menu|please|suggest|give|find|for|within|up|to|under|below|upto|max|budget|inr|rs|rupees?|rupaye|rupee|bhai|mujhe|mujko|mere|liye|ke|ki|ka|k|andar|ander|se|kam|tak|mein|me|saari|sari|sabhi|sab|khana|wale|wali|wala|dikhao|dikha|dikhado|do|batao|btao|chahiye|chaiye|hai)\b/g,'').trim()
 return rest?null:Number(amounts[0])
}
const memory=new Map(),busy=new Set()
const actions=['search','cheapest','fastest','best','swap','clarify']
async function plan(text,meta){
 if(!process.env.GEMINI_API_KEY)return {}
 const models=[process.env.GEMINI_MODEL,process.env.GEMINI_MODEL,process.env.GEMINI_FALLBACK_MODEL].filter(Boolean)
 const fields={action:{type:'STRING',enum:actions},query:{type:'STRING'},max_price:{type:'INTEGER'},max_eta:{type:'INTEGER'},quantity:{type:'INTEGER'},min_spice:{type:'INTEGER'}}
 const body=JSON.stringify({
 contents:[{parts:[{text:'Understand English and Roman Hindi (Hinglish) food requests. Translate to English dish names. Interpret food request. Use English singular dish keyword only. Omit absent constraints. max_price is total budget. Rank existing options only for follow-ups. Never order. Request: '+text}]}],
 tools:[{functionDeclarations:[{name:'plan_food',parameters:{type:'OBJECT',properties:fields,required:['action']}}]}],
 toolConfig:{functionCallingConfig:{mode:'ANY'}}
 })
 for(const [i,model] of models.entries()){
 if(i)await new Promise(r=>setTimeout(r,600*2**i))
 try{
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body,signal:AbortSignal.timeout(8000)})
 if(!r.ok){meta.reason='HTTP '+r.status;if(r.status===503||r.status>=500)continue;break}
 const data=await r.json()
 meta.usage=data.usageMetadata
 const a=data.candidates?.[0]?.content?.parts?.find(p=>p.functionCall)?.functionCall.args
 if(!actions.includes(a?.action))break
 meta.mode=model
 return a
 }catch{meta.reason='Network or timeout'}
 }
 meta.mode='fallback'
 return {}
}

export async function chat(uid,token,text,port,checkout){
 if(busy.has(uid))return {message:'Please wait for the previous reply.',trace:[],failed:true}
 busy.add(uid)
 const client=new Client({name:'genie',version:'2.0.0'})
 const m=memory.get(uid)||{items:[],quantity:1}
 memory.set(uid,m)
 const meta={trace:[],usage:null,mode:'local'}
 const hindi=/[ऀ-ॿ]/.test(text)
 if(hindi){
 const phrases={'पाँच सौ':'500','पांच सौ':'500','एक हजार':'1000','एक हज़ार':'1000','के अन्दर':'ke andar','की':'ki','का':'ka','खाना':'khana','सारी':'saari','सभी':'sabhi','डिशेज़':'dishes','डिशेज':'dishes','डिश':'dish','बताओ':'batao','तक':'tak','से नीचे':'se kam','अंडर':'under','में':'mein','दो':'do','हां':'haan','के अंदर':'ke andar','से कम':'se kam','रुपये':'rupaye','रुपए':'rupaye','डोसा':'dosa','मसाला':'masala','पनीर':'paneer','चिकन':'chicken','बिरयानी':'biryani','पिज़्ज़ा':'pizza','पिज्जा':'pizza','वेज':'veg','चाइनीज':'chinese','मुझे':'mujhe','दिखाओ':'dikhao','तीखा':'teekha','पहला':'pehla','दूसरा':'dusra','तीसरा':'teesra','ऐड कर दो':'add kar do','कार्ट':'cart','चेकआउट':'checkout','और':'aur','हाँ':'haan','नहीं':'nahi'}
 text=text.replace(/[०-९]/g,x=>String(x.charCodeAt(0)-2406)).replace(/।$/,'')
 for(const [from,to] of Object.entries(phrases).sort(([a],[b])=>b.length-a.length))text=text.replaceAll(from,to)
 }
 const hi=hindi||/\b(ke|ki|tak|dikha|dikhao|dikhado|andar|muje|mujhe|mere|meri|mera|bhai|bhi|kya|kaise|de|dekhna|khane|btao|dikhana|pasand|doosra|chahie|chahye|saste|achhe|acha|koi|raha|mil|sakta|dena|bta|aaj|dikhao|kaha|kab|dikha|dikhao|chahiye|chaiye|hai|hain|kuch|kar|karo|kardo|aur|jaldi|sabse|sasta|sasti|kam|teekha|tikha|andar|wala|waala|achha|batao|bina|nahi|haan|pehla|dusra|khaana|khana|milega|rupaye|kaunsa|lao|chahie|bata|mujko|mujhko|mast|badhiya|lelo|dijiye|dena)\b/i.test(text)
 if(hi)m.hi=true
 else if(!/^(d\d{4}|[0-9]+|first|second|third|preview|yes|no|cancel|track|cart)$/i.test(text.trim()))m.hi=false
 const say=(en,h,dev)=>hindi&&dev?dev:m.hi?h:en
 const reply=(message,data={})=>({...meta,language:m.hi?'hi-IN':'en-IN',message:(meta.mode==='fallback'?'Local mode • ':'')+message,...data})
 async function call(name,args={}){
 meta.trace.push(name)
 const r=await client.callTool({name,arguments:args})
 if(r.isError)throw Error(r.content[0].text)
 return r.structuredContent
 }
 try{
 await client.connect(new StreamableHTTPClientTransport(new URL('http://127.0.0.1:'+port+'/mcp'),{requestInit:{headers:{Authorization:'Bearer '+token}}}))
 const s=state(uid),q=text.trim().toLowerCase().replace(/[.!?]+$/,'')
 const ask=(en,h)=>reply(say(en,h),{ask:true})
 if(/^(yes|haan|ha|confirm|place order|yes, place the order)$/.test(q)){
 if(!s.preview)return ask('Review your cart before checkout.','Pehle cart review karo.')
 if(checkout){
 if(checkout.id!==s.preview.confirmation_id||!['Demo UPI','Demo card'].includes(checkout.method))throw Error('Checkout changed. Review again.')
 if(s.preview.asked&&(!checkout.again||s.preview.method!==checkout.method))throw Error('Confirm the total again.')
 s.preview.method=checkout.method;save(uid,s)
 }
 const o=await call('place_order',{confirmation_id:s.preview.confirmation_id,confirm_again:!!s.preview.asked})
 if(o.ask_again)return reply(say('Total above ₹2,000. Please confirm again.','₹2,000 se zyada hai. Ek baar aur confirm karo.'),{again:true})
 memory.delete(uid)
 return reply(say('Order placed. Follow your delivery below.','Order ho gaya! Delivery ka status neeche dekho.'),{order:o})
 }
 if(/^track|order status|order kaha|kab aayega/.test(q)){
 const active=s.orders.filter(o=>!['CANCELLED','DELIVERED'].includes(status(o)))
 if(!s.orders.length)return reply(say('No orders yet.','Abhi koi order nahi hai.'))
 const list=[]
 for(const item of active.length?active:s.orders.slice(0,1)){
 const o=await call('track_order',{order_id:item.order_id})
 list.push('#'+o.order_id.slice(0,8)+' · '+o.items[0].restaurant+' · '+o.status.replaceAll('_',' '))
 }
 return reply(say('Order status — ','Order ka status — ')+list.join(' / '))
 }
 if(/^cancel( order)?$|order cancel kar/.test(q)){
 const active=s.orders.filter(o=>!['CANCELLED','DELIVERED'].includes(status(o)))
 if(!active.length)return reply(say('No active order.','Koi active order nahi hai.'))
 if(active.length>1)return ask('Which order? Use Cancel on the right order card.','Kaunsa order? Uske card par Cancel dabao.')
 const order=await call('cancel_order',{order_id:active[0].order_id})
 return reply(say('Order cancelled.','Order cancel ho gaya.'),{order})
 }
 if(s.preview){s.preview=null;save(uid,s)}
 if(/^(no|nahi|stop)$/.test(q))return reply(say('Cart saved.','Cart save ho gaya.'))
 if(/^(preview|checkout|review order|checkout karo)$/.test(q)){
 const c=await call('preview_order')
 return reply(say('Review your cart','Cart check karo')+' · ₹'+c.total+' · ~'+c.eta+' min',{preview:c})
 }
 if(/^(cart|view cart|show cart|cart dikhao)$/.test(q)){
 const c=await call('view_cart')
 return reply(c.items.map(d=>d.quantity+' × '+d.name).join(', ')+say(' Total ₹',' Kul ₹')+c.total)
 }
 const last=Object.keys(s.cart).at(-1)
 const double=/make it (two|2)|do kar do|2 kar do/.test(q)
 const pick=q.match(/^(?:add )?(d\d{4}|first|second|third|pehla|dusra|teesra|[1-9]|isko|ye wala)(?: add kar do)?$/)
 if(double||pick){
 const k=pick?.[1]
 const selected=k?.startsWith('d')?m.items.find(d=>d.id===k.toUpperCase()):m.items[({second:2,third:3,dusra:2,teesra:3}[k]||Number(k)||1)-1]
 const id=double?(m.focus||last||(m.items.length===1&&m.items[0].id)):selected?.id
 if(!id)return ask('Which dish should I add?','Kaunsi dish add karun?')
 const c=await call('add_to_cart',{dish_id:id,quantity:double?2:m.quantity,set:double,max_total:m.limit,replace_id:m.swap})
 const d=c.items.find(v=>v.id===id)
 m.focus=id;delete m.swap
 return reply(say('Added to cart','Cart mein add ho gaya')+' · '+d.quantity+' × '+d.name+' · ₹'+c.total+say('. Add more or review your order.','. Aur kuch add karna hai ya checkout karna hai?'),{added:true,cart:c})
 }
 if(/^(something nice|anything|kuch bhi|food|kuch khana hai)$/.test(q))return ask('What would you like to eat?','Kya pasand karoge? Dosa, paneer ya kuch spicy?')
 // A standalone amount browses individual dish prices, independent of the current basket.
 const requestedAmount=browseAmount(q)
 if(requestedAmount!==null){
 const limit=Math.min(requestedAmount,s.profile.budget)
 const cap=requestedAmount>limit?say(' Your profile limit is ₹'+limit+'.',' Profile limit ₹'+limit+' hai.'):''
 Object.assign(m,{items:[],quantity:1,limit,focus:null,swap:undefined})
 if(limit>=1)m.items=(await call('search_restaurants',{max_price:limit,all_matches:true})).items
 if(!m.items.length)return reply(say('No matching dishes up to ₹'+limit+' in '+s.profile.city+'.','₹'+limit+' tak '+s.profile.city+' mein koi matching dish nahi mili.')+cap,{refused:true})
 const amounts=m.items.map(d=>d.price),low=Math.min(...amounts),high=Math.max(...amounts)
 // Round robin over actual prices. Preserve the full list and chat selection order.
 const buckets=new Map()
 for(const d of m.items){
 if(!buckets.has(d.price))buckets.set(d.price,[])
 buckets.get(d.price).push(d)
 }
 const groups=[...buckets].sort(([a],[b])=>b-a).map(([,rows])=>rows)
 const spread=[]
 while(groups.length){spread.push(groups.shift());if(groups.length)spread.push(groups.pop())}
 m.items=[]
 for(let i=0;i<Math.max(...spread.map(g=>g.length));i++)for(const g of spread)if(g[i])m.items.push(g[i])
 const count=m.items.length
 const range=low===high?'₹'+low:'₹'+low+'–₹'+high
 return reply(say(count+' dishes up to ₹'+limit+' in '+s.profile.city,s.profile.city+' mein ₹'+limit+' tak '+count+' dishes mili.',s.profile.city+' में ₹'+limit+' तक '+count+' डिश मिलीं।')+cap+' · '+range,{items:m.items,quantity:1,browse:true,limit})
 }
 const rank=/fastest|jaldi|quickest/.test(q)?'eta':/cheapest|sasta|sasti|lowest price/.test(q)?'price':/best|highest rated|top rated/.test(q)?'rating':null
 const norm=q.replace(/panner|panir/g,'paneer').replace(/chinese food|chowmein|chinese dishes/g,'chinese').replace(/biriyani/g,'biryani').replace(/meetha|mithai|sweet dish/g,'dessert')
 const keyword=t=>names.find(n=>t.includes(n))||t.match(/chicken biryani|paneer biryani|paneer|pizza|dosa|biryani|dessert|burger|pasta|prawn|egg|chinese|thali|samosa|roll|noodles|fried rice|idli|chole|dal makhani|paratha|chicken|manchurian|rice|kulfi|lassi/)?.[0]
 const terms=[...new Set(norm.split(/\s+(?:and|aur|or|plus|&)\s+|,/).map(keyword).filter(Boolean))].slice(0,3)
 const a=rank&&!terms.length?{}:await plan(text,meta)
 const sort=rank||({fastest:'eta',best:'rating',cheapest:'price'}[a.action])
 const compare=(x,y)=>(x[sort]-y[sort])*(sort==='rating'?-1:1)
 if(sort&&!terms.length&&m.items.length&&!/\d/.test(q)){
 const d=[...m.items].sort(compare)[0]
 m.focus=d.id;m.items=[d]
 return reply(d.name+' · ₹'+d.price+' · ~'+d.eta+' min'+say('. Add it?', '. Add karun?'),{items:[d]})
 }
 const swap=/swap|less spicy|kam spicy/.test(q)&&last
 const price=q.match(/(?:under|below|₹|budget)\s*₹?\s*(\d+)|(\d+)\s*(?:ke andar|se kam|rupees|rupaye)/)
 const requested=price?Number(price[1]||price[2]):a.max_price
 const limit=Math.min(requested??s.profile.budget,s.cartLimit??Infinity,s.profile.budget)
 const quantity=Number(q.match(/(?:order|add|get) (\d+)/)?.[1])||(/for two/.test(q)?2:a.quantity||1)
 if(!Number.isInteger(quantity)||quantity<1||quantity>100)return ask('How many portions?','Kitni plates chahiye?')
 const spicy=/spicy|teekha|tikha/.test(q)
 const restaurant=q.match(/from ([a-z ]+ \d+)/)?.[1]
 if(restaurant)terms.splice(0,terms.length,restaurant)
 if(!terms.length&&a.query&&!swap)terms.push(a.query)
 if(!terms.length&&!swap&&!spicy&&!/veg|jain|vegetarian|light/.test(q)&&!sort)return ask('Which dish or cuisine?','Kaunsi dish ya cuisine chahiye?')
 const c=await call('view_cart')
 const left=limit-c.total+(swap?c.items.find(d=>d.id===last).price*s.cart[last]:0)
 if(left<quantity)return reply(say('No room in your budget. Edit budget or remove an item.','Budget mein jagah nahi hai. Budget badhao ya item hatao.'),{refused:true})
 const filters={sort,max_price:Math.floor(left/quantity),max_eta:Number(q.match(/(\d+)\s*min/)?.[1])||a.max_eta,veg:!(/non[ -]?veg/.test(q))&&/vegetarian|\bveg\b/.test(q),jain:q.includes('jain'),min_spice:spicy?4:a.min_spice,exclude:allergies.filter(x=>q.includes(x.replace('_',' '))&&/free|no |without|allerg|bina|nahi/.test(q))}
 if(swap||/mild|kam spicy|less spicy|not spicy/.test(q)){delete filters.min_spice;filters.max_spice=2}
 Object.assign(m,{items:[],quantity,limit:requested||undefined,swap:swap||undefined,focus:null})
 const missing=[]
 for(const query of terms.length?terms:[undefined]){
 const result=await call('search_restaurants',{...filters,query})
 if(!result.items.length&&query)missing.push(query)
 m.items.push(...result.items.slice(0,terms.length>1?4:10))
 }
 m.items=[...new Map(m.items.map(d=>[d.id,d])).values()]
 if(!m.items.length)return reply(say('No match within ₹'+left+'. Try a different dish or edit your budget.','₹'+left+' mein match nahi mila. Dusri dish try karein ya budget badhayein?'),{refused:true})
 m.items=recommend(s,m.items).ranked
 if(sort)m.items.sort(compare)
 const note=missing.length?missing.join(', ')+say(' unavailable. ',' nahi mila. '):''
 return reply(note+say('Found '+m.items.length+' options. Choose a dish to add to your cart.',m.items.length+' options mile. Jo pasand aaye us par tap karo.',m.items.length+' विकल्प मिले। जो पसंद आए उस पर टैप करें।'),{items:m.items,quantity})
 }catch(e){
 const h=/budget/i.test(e.message)?'Budget se zyada ho raha hai. Quantity kam karo ya budget badhao.':/cancel/i.test(e.message)?'Ab order cancel nahi ho sakta.':'Abhi ye nahi ho paaya. Cart check karke dobara try karo.'
 return reply(say(e.message,h),{failed:true})
 }finally{busy.delete(uid);await client.close()}
}
