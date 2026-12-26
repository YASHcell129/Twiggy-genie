import {mealContext,plainRecommendation,menuPhrase,voicePick} from './meal-context.mjs'
import {intent,hinglish} from './speech.mjs'
import {simpleSearch,readPlan} from './voice-meaning.mjs'
import {plan} from './food-planner.mjs'

const knowledge=/\b(?:recipe|recipies|recipes|resipi|ingredients?|substitute|substitution|origin|taste like|difference between|farak|fark|history of|pair (?:well )?with|goes (?:well )?with|cook|cooking|bake|baking|prepare|preparation|kaise bana\w*|banane|banau\w*|banti|banati|how (?:do|can|should) (?:i|we|you) (?:make|fix|save|use|replace|keep|store|thicken)|how (?:is|are) .*made|what is (?:a |an )?\w+ made of|too salty|namak zyada|what can i make|what (?:can|should) i add to)\b/
const preferences=[
 [/\b(?:protein|protin|gym|workout|muscle)\b/,/sprouts|paneer|chicken|egg|chole|dal |fish|prawn|quinoa/],
 [/\b(?:meetha|mitha|mithai|desserts?|sweet tooth|sweet|sugary)\b/,/jamun|rasmalai|custard|brownie|chikki/],
 [/\b(?:light|halka|halki|salads?|healthy|fresh|not heavy)\b/,/salad|sprouts|khichdi|idli|upma|grilled/],
 [/\b(?:comfort|homely|home[ -]?(?:style|cooked|made)|ghar (?:ka|ki|jais[aei]|jes[aei])|simple|soul food)\b/,/khichdi|dal |jeera rice|curd rice|thali|paratha|rajma|roti/],
 [/\b(?:crunchy|crispy|kurkura|kurkuri)\b/,/puri|vada|chaat|dosa/],
 [/\b(?:street food|snacks?|movie|film|cinema|netflix|evening tea|chai ke saath)\b/,/puri|vada|chaat|dabeli|dosa|pav|roll|manchurian|chilli paneer|brownie/],
 [/\b(?:filling|pet bhar\w*|heavy|bhookh bahut|very hungry)\b/,/thali|biryani|bhature|paratha|bowl/],
 [/\b(?:breakfast|nashta|naashta)\b/,/dosa|idli|upma|paratha|vada/]
]
const category=/\b(?:paneer|chicken|biryani|dosa|chole|mutton|rice|thali|salad|noodles|pasta|pizza|burger|chaat|idli|samosa|paratha|puri|indian|chinese|roll|fish|prawn|kulfi|lassi|manchurian)\b/
const control=/^(?:reset preferences|reset suggestions|start over|phir se shuru karo|remaining budget|budget left|what'?s my total|mera total kitna hai|why|why this|why that|kyu|kyun|more|more options|next|aur dikhao|more suggestions|kuch aur|something else|anything else|something cheaper|isse sasta dikhao|not now|hold on|wait|ruk jao|ruko|rehne do|abhi nahi|never mind|leave it|suggest something|tum suggest karo|kuch tum sa?jest karo|no|nahi|ye nahi|not this|best|cheapest|fastest|kam spicy|less spicy|mild|spicy|teekha|\d+|d\d{4})$/
const entryName=d=>d.name.split(' (')[0].toLowerCase()
const positive=n=>Number.isSafeInteger(n)&&n>0?n:undefined
const list=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'&&x.trim()&&x.length<=65).map(x=>x.toLowerCase().trim()).slice(0,50):[]
const safeText=v=>typeof v==='string'?v.replace(/[*_`<>]/g,'').replace(/\s+/g,' ').trim().slice(0,700):''

function localTaste(q,names){
 const tags=preferences.filter(([re])=>re.test(q))
 if(!tags.length)return
 const term=names.find(n=>q.includes(n))||q.match(category)?.[0]
 const matches=names.filter(n=>tags.every(([,re])=>re.test(n))&&(!term||n.includes(term)))
 // Catalogue names are sorted by string length, not desirability.
 if(matches.length)return {action:'discover',matches,unranked:true}
}

function constraints(q,a,allergies){
 const exclude=new Set(list(a.exclude).filter(x=>allergies.includes(x)))
 if(/\b(?:no|without|avoid|exclude|bina|nahi|free|allerg\w*|mat|skip|vegan|intoleran\w*)\b/.test(q)){
  if(/\b(?:peanuts?|groundnuts?|moongfali)\b/.test(q))exclude.add('peanut')
  if(/\b(?:nuts?|almonds?|cashews?|badam|kaju)\b/.test(q)){exclude.add('tree_nut');exclude.add('peanut')}
  if(/\b(?:milk|dairy|lactose|doodh|dudh|vegan)\b/.test(q))exclude.add('dairy')
  if(/\b(?:eggs?|anda|ande|vegan)\b/.test(q))exclude.add('egg')
  for(const code of allergies)if(q.includes(code.replace('_',' ')))exclude.add(code)
 }
 const mild=/\b(?:mild|less spicy|kam (?:mirch|teekha|spicy)|not spicy|not hot|no (?:spice|chilli)|teekha nahi)\b/.test(q)
 const spicy=!mild&&/\b(?:spicy|teekha|tikha|chatpata|chatpati)\b/.test(q)
 const eta=Number(q.match(/(\d+)\s*minutes?\b/)?.[1])
 const cap=intent(q.replace(/\b(?:under|within|below) (\d+) minutes?\b/g,'$1 minutes')).cap
 return {exclude:[...exclude],cap:Math.min(cap??Infinity,positive(a.max_price)??Infinity),
  max_eta:positive(eta)||positive(a.max_eta),veg:a.veg===true||/\b(?:vegetarian|shakahari|vegan)\b/.test(q)||/\bveg\b/.test(q)&&!/(non |non-)veg/.test(q),
  jain:a.jain===true||/\bjain\b/.test(q),min_spice:spicy?4:mild?undefined:positive(a.min_spice),
  max_spice:mild?2:spicy?undefined:positive(a.max_spice)}
}

async function discover(a,{q,m,s,names,allergies,call,reply,say,recommend,diverse,candidates,meal}){
 const matches=list(a.matches).filter(x=>names.includes(x))
 const query=matches.length?'':safeText(a.query).toLowerCase().slice(0,65)
 const refine=a.refine===true&&m.items.length>0
 const keepLimits=refine||a.mealPick||a.partial||a.pick
 const prior=keepLimits?m.limits||{}:{}
 const {cap,...filters}=constraints(q,a,allergies)
 filters.veg||=!!prior.veg
 filters.jain||=!!prior.jain
 if(prior.max_eta)filters.max_eta=Math.min(prior.max_eta,filters.max_eta??Infinity)
 if(!filters.min_spice&&!filters.max_spice){
  if(prior.heat==='hot')filters.min_spice=4
  if(prior.heat==='mild')filters.max_spice=2
 }
 const qty=meal?.quantity??positive(a.servings)??(meal?.clock?undefined:positive(a.quantity))??(refine?m.quantity:1)??1
 const limit=Math.min(s.profile.budget,s.cartLimit??Infinity,keepLimits?m.limit??Infinity:Infinity,cap)
 const avoid=list(a.avoid)
 const none=()=>{Object.assign(m,{pool:null,items:[],detail:null,pick:null,swap:undefined})
  return reply(say('No match in your menu with those limits. Would you like a different dish?','In sharton mein match nahi mila. Koi doosri dish dekhein?'),{ask:true,spokenHi:'इन शर्तों में कोई डिश नहीं मिली। कुछ और देखें?'})}
 if(qty<1||qty>100||limit<1||a.max_price===0||a.quantity===0)return none()
 if(list(a.matches).length&&!matches.length&&!query)return none()
 const cart=await call('view_cart')
 const max_price=Math.floor((limit-cart.total)/qty)
 if(max_price<1)return none()
 const pool=refine?new Set((m.pool||m.items).map(d=>d.id)):null
 const eligible=candidates??(await call('search_restaurants',{...filters,max_price,all_matches:true,query:query||undefined})).items
 const rows=eligible.filter(d=>
  d.price<=max_price&&(!filters.veg||d.veg_type==='veg')&&(!filters.jain||d.jain_friendly)&&
  (!filters.max_eta||d.eta<=filters.max_eta)&&(!filters.min_spice||d.spice_level>=filters.min_spice)&&
  (!filters.max_spice||d.spice_level<=filters.max_spice)&&!d.allergens.some(x=>filters.exclude.includes(x))&&
  (!query||entryName(d).includes(query)||d.cuisine.toLowerCase().includes(query)||d.restaurant.toLowerCase()===query)&&
  (!pool||pool.has(d.id))&&(!matches.length||matches.includes(entryName(d)))&&
  !avoid.some(t=>entryName(d).includes(t)||d.cuisine.toLowerCase().includes(t)))
 if(!rows.length)return none()
 const ranked=diverse(recommend(s,rows,null,meal?.hour).ranked)
 const sort=['price','eta','rating'].includes(a.sort)?a.sort:null
 if(sort)ranked.sort((x,y)=>(x[sort]-y[sort])*(sort==='rating'?-1:1))
 else if(matches.length&&!a.unranked){
  const weight=d=>matches.indexOf(entryName(d))
  const seen=new Set()
  const unique=[],rest=[]
  for(const d of ranked){const n=entryName(d);(seen.has(n)?rest:unique).push(d);seen.add(n)}
  ranked.splice(0,ranked.length,...unique.sort((a,b)=>weight(a)-weight(b)),...rest)
 }
 if(a.mealPick&&!sort){
  ranked.sort((x,y)=>Number(meal.pattern.test(entryName(y)))-Number(meal.pattern.test(entryName(x))))
 }
 const items=ranked.slice(0,7)
 Object.assign(m,{items,pool:ranked,detail:null,pick:null,swap:undefined,quantity:qty,limit,
  topic:query||(refine?m.topic:undefined),avoid:[...new Set([...(m.avoid||[]),...filters.exclude])],
  limits:{...prior,veg:filters.veg||prior.veg,jain:filters.jain||prior.jain,max_eta:filters.max_eta||prior.max_eta,
   heat:filters.min_spice>=4?'hot':filters.max_spice<=2?'mild':prior.heat}})
 if(a.mealPick||a.partial||a.pick)return voicePick({m,reply,say,meal:a.mealPick?meal:null,partial:a.partial})
 return reply(say('Here are the closest menu matches. Which would you like?','Ye options mile. Kaunsa pasand hai?'),{items,quantity:qty})
}

// Keep direct cart edits, numbered selections and common searches on the
// fast path. Culinary questions must be identified before "make" or "add"
// can be mistaken for a cart edit.
export async function foodTurn(ctx){
 const {q,transcript,m,s,meta,names,allergies,reply,say,previousPick}=ctx
 if(/^(?:start over|reset preferences|reset suggestions|phir se shuru karo)$/.test(q))delete m.foodHistory
 if(control.test(q)||/^(?:a |some )?desserts?(?: (?:under|below|within) \d+)?$/.test(q))return
 const meal=mealContext(q)
 ctx.meal=meal
 ctx.q=meal.clean
 const option=/#\d+|\b(?:option|number|choice) \d+/.test(q)
 const cooking=(knowledge.test(q)||knowledge.test(hinglish(transcript).toLowerCase()))&&!(/difference between|farak|fark/.test(q)&&option)
 const culinary=cooking||/\b(?:what is|what's|tell me about|what are|explain|kya hota|kya hoti|kaise banta|made of|vs|versus|which country|originated|what does|how to|how do|why does|what makes|kis se|kya dalta)\b/.test(q)
 if(m.foodHistory?.until<Date.now())delete m.foodHistory
 const context=m.foodHistory?.turns||[]
 const phrase=menuPhrase(q,names)
 const partial=phrase&&!names.includes(phrase)
 const topic=phrase||names.find(n=>q.includes(n))||q.match(category)?.[0]
 const question=/^(?:what|why|how|which|can i|should|is|will|does|kya|if |agar )\b/.test(q)
 const direct=/\b(?:add|jodo|daalo|hatao|remove|replace|swap|increase|decrease|make it|set quantity|double|triple|badao|badhana|ghatao)\b/.test(q)
 const mood=localTaste(q,names)
 const v=intent(meal.clean)
 const follow=/\b(?:these|those|of them|of the|among|out of|inme|inmein|inamen|isme|that|this|uski|iska|iski|it)\b/.test(q)
 if(!cooking){
  if(option||/^\d+ (?:wala|wali|one)\b/.test(q)||m.pendingList)return
  if(!culinary&&partial&&!v.negative&&!/\b(?:remove|hatao|swap|replace|instead|compare|and|or|aur|plus|with|price|cost|kaise|ingredients|allerg\w*)\b/.test(q)){
   const extra=meal.clean.replace(phrase,'').replace(/\b(?:show|me|mujhe|give|want|i|some|chahiye|dikhao|khana|hai|please|shaam|sham|raat|ko|rahe|abhi|gaye|add|karo|cart|mein|to|my|under|below|within|minutes|rupees|tak|ke|andar|budget|plates?|portions?|of|veg|jain)\b|[₹\d\s]/g,'')
   if(!extra){
    const amount=v.amount
    delete m.foodHistory
    return discover({query:phrase,sort:'price',servings:amount,partial:true},ctx)
   }
  }
  // Never forward a spoken clock as the quantity of a cart change.
  if(meal.clock&&direct&&!culinary){
   if(topic&&!v.negative&&/\b(?:add|daalo|jodo)\b/.test(q)&&!/\b(?:and|aur|plus|remove|instead|swap|replace|hatao|except|without|bina)\b/.test(q)){
    return discover({query:topic,servings:v.amount,partial:true},ctx)
   }
   return reply(say('Which dish and how many portions? Your cart is unchanged.', 'Kaunsi dish aur kitni plates? Cart wahi hai.'),{ask:true,spokenHi:'कौन सी डिश और कितनी प्लेट चाहिए? कार्ट में कोई बदलाव नहीं किया है।'})
  }
  if(!culinary&&meal.wants&&!topic&&!direct&&!v.negative&&(!follow||meal.explicit)&&plainRecommendation(meal)){
   delete m.foodHistory
   return discover({mealPick:true},ctx)
  }
  if(m.items.length&&follow&&/\b(?:cost|price|allerg\w*|rating|cheapest|fastest|highest rated|spicy|how long|kitna|kitne|sabse sasta|sabse jaldi|keemat)\b/.test(q)&&!mood)return
  if(!question&&(direct||v.edit||v.add)&&!culinary&&!/\b(?:kaise|kyun|why|kya|should|how|can i|if i|agar)\b/.test(q))return
  if(/^(?:why this one|why did you pick|why this|which one is best|how much (?:can i still spend|is left|do i have left)|add it|ye wala|isko|aur options|haan yahi)$/.test(q))return
  if(!culinary&&(simpleSearch(q,topic?[topic]:[])||/^(?:under |below |within |₹)?\d+(?: rupees| ke andar| tak)?$/.test(q)))return
  if(!culinary&&!mood&&/\b(?:bore|alawa|except|nahi|skip|don't want|anything but|kuch aur|cheaper|faster)\b/.test(q)&&topic)return
  if(!culinary&&!mood&&!question&&/\bfrom [a-z ]+ \d+/.test(q))return
 }
 // Common cravings need no model or extra round trip. Stay on this path
 // only if the remaining words are understood, including every constraint.
 const rest=q.replace(/\b(?:after|the|i|want|just|back|from|my|a|some|something|give|me|need|suggest|recommend|try|high|rich|with|show|options|in|under|below|within|rupees|minutes|veg|vegetarian|jain|gym|protein|protin|workout|muscle|post|halka|halki|light|kuch|khana|chahiye|wala|wali|se|aaya|aya|aayi|ayi|hu|hun|hoon|karna|karo|batao|dikhao|khaana|mujhe|mein|andar|ke|tak|please|healthy|spicy|mild|teekha|sa|bhai|meal|snack|breakfast|nashta|meetha|sweet)\b|\d+|[₹,.\s]/g,'')
 if(mood&&!culinary&&!rest&&!v.amount){
  delete m.foodHistory
  return discover({...mood,pick:meal.choose},ctx)
 }
 // For open-ended cravings let the planner choose among dishes this
 // person can actually order. Use the same MCP response for ranking below.
 let menu=names
 const shopping=meal.wants||mood||/\b(?:suggest|something|recommend|want|craving|mood|khane|kuch|chahiye|dikhao|snack|dinner|lunch)\b/.test(q)
 if(!culinary&&shopping&&process.env.GEMINI_API_KEY){
  const {cap,...filters}=constraints(meal.clean,{},allergies)
  const max_price=Math.min(cap,s.profile.budget,s.cartLimit??Infinity)
  if(max_price>0){
   ctx.candidates=(await ctx.call('search_restaurants',{...filters,max_price,all_matches:true})).items
   menu=[...new Set(ctx.candidates.map(entryName))]
   if(mood&&!topic&&/\b(?:snacks?|movie|film|cinema|crispy|crunchy|netflix)\b/.test(q)){
    const relevant=menu.filter(n=>mood.matches.includes(n))
    if(relevant.length)menu=relevant
   }
  }
 }
 const history={meal:meal.label,localHour:meal.hour,clockMentioned:meal.clock,language:m.hi?'Hindi or Hinglish':'English',menu,allergen_codes:allergies,
  recent:m.items.slice(0,7).map(d=>d.name),focus:m.items.findIndex(d=>d.id===(m.detail||previousPick))+1||undefined,
  history:context,topic:m.topic,budget:m.limit??s.profile.budget,limits:m.limits,avoid:m.skip?.slice(-8)}
 // A culinary follow-up uses the original script and a short, per-user
 // history. No restaurant descriptions, credentials or customer identifiers.
 let a=await plan(transcript,meta,history)
 const sayBack=(text,ask=false)=>{
  m.foodHistory={until:Date.now()+300000,turns:[...context,{question:transcript.slice(0,300),response:text}].slice(-3)}
  return reply(text,{spokenEn:text,spokenHi:text,ask,keepChoices:true})
 }
 const uncertain=()=>sayBack(say('Do you want cooking advice or something from the menu?', 'आप रेसिपी पूछ रहे हैं या मेन्यू से कुछ लेना है?'),true)
 if(!a.action){
  if(culinary||context.length&&!topic&&!mood)return sayBack(say('I couldn’t reach the food guide. I can still search the menu.','अभी रेसिपी और खाने की जानकारी नहीं मिल पा रही है। मैं मेन्यू में ढूँढ सकता हूँ।'),true)
  if((question||/\b(?:kya|how|why|if|agar|kaise)\b/.test(q))&&direct)return uncertain()
  if(meal.wants&&(meal.explicit||mood)&&!topic&&!v.negative&&!direct&&!/\b(?:allerg\w*|intoleran\w*|vegan)\b/.test(q))a={action:'discover',mealPick:!mood,pick:true,...mood}
  else if(mood)a=mood
  else return
 }
 if(a.action==='clarify'&&meal.wants&&!topic&&!culinary&&!direct&&!v.negative&&(!follow||meal.explicit)&&!/\b(?:allerg\w*|vegan|gluten|intoleran\w*)\b/.test(q)){
  a={action:'discover',mealPick:!mood,pick:true,...mood}
 }
 if(['explain','clarify'].includes(a.action)){
  const text=safeText(a.answer)
  if(!text||/https?:|₹|\b(?:order (?:placed|confirmed)|payment (?:successful|complete)|added to (?:the |your )?cart|allergen.free|guaranteed safe)\b/i.test(text))return uncertain()
  return sayBack(text,a.action==='clarify')
 }
 if(a.action==='discover'){
  if(cooking&&!/\b(?:show|find|menu|recommend|order|suggest|dikhao)\b/.test(q))return uncertain()
  if(mood&&!topic&&!a.refine){
   // If the model returned only filters, don't let generic top sellers
   // drown out an explicit craving. Never expand a narrower model list.
   const proposed=list(a.matches)
   const relevant=proposed.filter(n=>mood.matches.includes(n))
   if(relevant.length)a={...a,matches:relevant}
   else if(!proposed.length&&!safeText(a.query))a={...a,matches:mood.matches,unranked:true}
  }
  if(!a.refine&&meal.wants&&(!follow||meal.explicit)&&!a.sort){
   if(meal.explicit&&!topic&&!mood)a.mealPick=true
   else if(meal.choose)a.pick=true
  }
  const result=await discover(a,ctx)
  if(result?.items)delete m.foodHistory
  return result
 }
 if(a.action==='option_info'&&!a.option_index&&m.items.length===1)a.option_index=1
 return readPlan({...ctx,a})
}
