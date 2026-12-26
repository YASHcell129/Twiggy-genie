// Interpret a clock independently of monetary limits, ETA and servings.
// Browser transcripts may use 9pm, 21:00, नौ बजे, 9 bje or 9 p.m.
const clock=/\b([01]?\d|2[0-3])(?::([0-5]\d))?\s*(a\.?m\.?|p\.?m\.?|baj(?:e|ey|ay)?|bje|bjy|o['’ ]?clock)(?=\s|$|[,!?.])|\b([01]?\d|2[0-3]):[0-5]\d\b/
const meals=[
 ['breakfast','नाश्ते',/dosa|idli|upma|vada|paratha|sprouts|salad/],
 ['lunch','दोपहर के खाने',/rice|dal |biryani|thali|paneer|khichdi|paratha|chole|bowl|curry/],
 ['snacks','शाम के नाश्ते',/chaat|puri|pav|roll|vada|dabeli|manchurian|chilli paneer/],
 ['dinner','रात के खाने',/dal |paneer|biryani|thali|khichdi|paratha|chole|chicken|bowl|curry|noodles|fish/],
 ['a late meal','देर रात के खाने',/khichdi|dosa|idli|salad|roll|upma|bowl/]
]
export function mealContext(q,now=new Date()){
 const current=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',hourCycle:'h23'}).format(now))
 const match=q.match(clock)
 const morning=/\b(?:morning|subah|savera|savere|subha)\b/.test(q)
 const noon=/\b(?:afternoon|dopahar|dopaher|dophr|dupehar|noon)\b/.test(q)
 const evening=/\b(?:evening|shaam|sham)\b/.test(q)
 const night=/\b(?:tonight|night|raat|rat)\b/.test(q)
 let hour=match?Number(match[1]??match[4]):morning?8:noon?13:evening?17:night?21:current
 if(match&&hour<=12){
  const suffix=match[3]||''
  if(suffix.startsWith('p'))hour=hour%12+12
  else if(suffix.startsWith('a'))hour%=12
  else if(!match[4]&&!match[2]||morning||night||noon||evening){
   if(night&&hour===12)hour=0
   else if(hour<12&&(evening||noon||night&&hour>5||(!morning&&!night&&Math.abs(hour+12-current)<Math.abs(hour-current))))hour+=12
  }
 }
 const meal=/\b(?:breakfast|naashta|nashta|nashte)\b/.test(q)?0:/\b(?:lunch|lanch)\b/.test(q)?1:/\b(?:snacks?|chai|tea time)\b/.test(q)?2:/\b(?:dinner|dinar|dinnar|supper)\b/.test(q)?3:null
 const slot=meal??(hour<5?4:hour<11?0:hour<16?1:hour<19?2:hour<23?3:4)
 const [label,hindi,pattern]=meals[slot]
 // Negating an earlier meal expresses hunger. Preserve all other negations.
 const clean=q.replace(clock,' ')
 .replace(/\b(?:khana |kuch )?nahi khaya\b|\b(?:haven['’]?t|have not) eaten(?: anything)?(?: yet)?\b/g,'hungry')
 .replace(/\s+/g,' ').trim()
 const explicit=!!match||morning||noon||evening||night||meal!==null
 const choose=/\b(?:suggest\w*|sajest\w*|recommend\w*|sujha\w*|pick|decide|choose|surprise|craving|hungry|starving|bh[uo]+kh?\w*|khila\w*|bata\w*|mang[awou]\w*|kha(?:u|o|en|ye|oon)\w*|kuch (?:ac+h+\w*|achch\w*|badiya|badhiya|mast|tasty)|what (?:should|can|could) (?:we|i) (?:eat|order|get|try)|something (?:good|tasty|nice)|you know best)\b/.test(clean)
 const wants=choose||explicit&&/\b(?:kuch|mood|khana|khaana|khane|something|food|meal|options|dinner|dinar|lunch|breakfast|nashta|snacks?)\b/.test(clean)
 const count=clean.match(/\b(?:for |hum |ham )?(\d+) (?:people|persons?|log|logo|logon|plates?|portions?|servings?)\b|\bfor (\d+)(?= (?:under|below|within|with)|$)/)
 return {label,hindi,pattern,explicit,hour,clean,wants,choose,clock:!!match,quantity:count?Number(count[1]||count[2]):undefined}
}

// Separate casual conversation from explicit requirements. Anything outside
// this vocabulary goes to the semantic planner with the original transcript.
export function plainRecommendation(meal){
 const extra=meal.clean.replace(/it's/g,'it is')
 .replace(/\b(?:under|below|within|budget|rupees|minutes|tak|andar|kam|se|veg|vegetarian|jain|teekha|tikha|spicy|mild|people|persons?|plates?|portions?|servings?|log|logo|logon)\b/g,' ')
 .replace(/\b(?:i|we|am|are|is|it|it's|its|the|a|an|in|for|at|and|some|to|you|us|me|my|our|can|could|should|would|like|want|need|now|already|please|feel|eat|eating|having|have|get|order|try|tell|give|what|anything|something|good|great|nice|delicious|tasty|food|meal|today|hungry|starving|pick|decide|choose|suggest\w*|recommend\w*|morning|afternoon|night|tonight|evening|dinner|supper|lunch|breakfast|snacks?|options?)\b/g,' ')
 .replace(/\b(?:mujh\w*|mere|mera|meri|main|mai|mein|hum|ham|tum|aap|toh?|ye|ab|abhi|aaj|y[a]+r|bhai|bhi|sa|si|ke|ki|ka|ko|liye|pe|par|h[au]i?n?|hoon|hai\w*|ho|h|gaye|gaya|ge|gai|rahe|rhe|raha|rha|rahi|rhi|chuk\w*|shaam|sham|raat|rat|subah|subha|dopahar|dinar|nashta|nashte|sadhe|saadhe|bata\w*|sujha\w*|sajest\w*|kar\w*|do|de|chahiye|chaiye|kya|koi|kuchh?|ac+h+\w*|achch\w*|badhiya|badiya|mast|man+n?|mood|khila\w*|mang[awou]\w*|kha+\w*|bh[uo]+kh?\w*|lag\w*|bahut|bohot|zyada|na|hi)\b/g,' ')
 .replace(/[\s₹.,!?\d]+/g,'')
 return !extra
}

// Prefixes like "paneer tikka" are more specific than the generic paneer
// category. Resolve them only against dish names, never descriptions.
export function menuPhrase(q,names){
 const words=q.split(/\s+/)
 let best=''
 for(const name of names){
  const parts=name.split(' ')
  for(let n=parts.length;n>=2;n--){
   const prefix=parts.slice(0,n).join(' ')
   if(prefix.length<=best.length)break
   if(words.some((w,i)=>w===parts[0]&&words.slice(i,i+n).join(' ')===prefix)){
    best=prefix
    break
   }
  }
 }
 return best
}

export function voicePick({m,meal,reply,say,partial=false}){
 const dish=m.items[0],qty=m.quantity
 m.pick=dish.id
 const price=dish.price*qty
 const englishName=qty>1?qty+' portions of '+dish.name:dish.name
 const hindiName=qty>1?dish.name+' की '+qty+' प्लेट':dish.name
 const lead=partial?'The menu has ':meal?'For '+meal.label+', I’d pick ':'I’d pick '
 const hindiLead=partial?'मेन्यू में ':meal?meal.hindi+' के लिए मेरी पसंद है ':'मेरी पसंद है '
 const spokenEn=lead+englishName+'. '+price+' rupees, about '+dish.eta+' minutes. Add it?'
 const spokenHi=hindiLead+hindiName+(partial?' है':'')+'। '+price+' रुपये, करीब '+dish.eta+' मिनट। कार्ट में जोड़ूँ?'
 const label=partial?'Menu match':meal?meal.label[0].toUpperCase()+meal.label.slice(1):'My pick'
 const message=say(label,partial?'Menu mein':meal?label+' ke liye':'Meri pasand')+' · '+(qty>1?qty+' × ':'')+dish.name+' · ₹'+price+' · ~'+dish.eta+' min'+say('. Add it?', '. Add karun?')
 return reply(message,{items:m.items,quantity:qty,voicePick:true,recommended:true,spokenEn,spokenHi})
}
