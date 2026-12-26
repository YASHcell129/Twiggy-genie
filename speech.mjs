// Shared speech vocabulary. The UI shows Roman Hindi, while TTS can use Hindi script.
const hindi='शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्नासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सतासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे सौ'.split(' ')
const roman='shunya ek do teen chaar paanch chhe saat aath nau das gyarah barah terah chaudah pandrah solah satrah atharah unnis bees ikkis bais teis chaubis pachis chhabbis sattais atthais untis tees iktis battis taintis chauntis paintis chhattis saintis adtis untalis chalis iktalis bayalis taintalis chawalis paintalis chhiyalis saintalis adtalis unchas pachas ikyavan bavan tirpan chauvan pachpan chhappan sattavan atthavan unsath saath iksath basath tirsath chaunsath painsath chhiyasath sadsath adsath unhattar sattar ikhattar bahattar tihattar chauhattar pachhattar chhihattar satahattar athahattar unasi assi ikyasi bayasi tirasi chaurasi pachasi chhiyasi satasi atthasi navasi nabbe ikyanve banve tiranve chauranve pachanve chhiyanve sattanve atthanve ninyanve sau'.split(' ')
const words=new Map(hindi.map((w,i)=>[w,roman[i]]))
for(const pair of `मेक:make इट:it टू:two वन:one थ्री:three फोर:four फाइव:five सिक्स:six सेवन:seven एट:eight नाइन:nine टेन:ten फर्स्ट:first सेकंड:second थर्ड:third ऑप्शन:option मोर:more शो:show माय:my चेक:check आउट:out प्लीज:please इंक्रीज:increase बाय:by रिमूव:remove प्लस:plus माइनस:minus करना:karna दीजिए:dijiye डालना:daalna बढ़ाना:badhana ज्यादा:zyada चेकआउट:checkout पांच:paanch छः:chhe छे:chhe पन्द्रह:pandrah हज़ार:hazaar हजार:hazaar रुपये:rupaye रुपए:rupaye का:ka की:ki के:ke अंदर:andar अन्दर:andar नीचे:neeche दिखाओ:dikhao दिखा:dikha पहला:pehla पहले:pehle पहली:pehli दूसरा:dusra दूसरी:dusri तीसरा:teesra तीसरी:teesri चौथा:chautha पाँचवाँ:paanchva मुझे:mujhe मेरा:mera मेरी:meri मेरे:mere लिए:liye मैं:main में:mein को:ko से:se यह:ye ये:ye इसको:isko इसकी:iski इसका:iska वही:wahi वाला:wala वाली:wali वाले:wale है:hai हैं:hain चाहिए:chahiye चाहिए।:chahiye कर:kar करो:karo करदो:kardo करना:karna देना:dena दोबारा:dobara लगाओ:lagao डालो:daalo डाल:daal जोड़ो:jodo जोड़:jod और:aur एकदम:ekdum बढ़ा:badha बढ़ाओ:badhao घटा:ghata घटाओ:ghatao कम:kam हटा:hata हटाओ:hatao ज्यादा:zyada नहीं:nahi मत:mat हाँ:haan हां:haan क्या:kya कैसे:kaise बताओ:batao फिर:phir बस:bas बंद:band रुको:ruko विकल्प:vikalp प्लेट:plate क्वांटिटी:quantity संख्या:sankhya ऑर्डर:order आर्डर:order चेकआउट:checkout कार्ट:cart ऐड:add एड:add ऐडेड:added पनीर:paneer कढ़ाई:kadai कड़ाही:kadai शाही:shahi बटर:butter डोसा:dosa दोसा:dosa मसाला:masala मैसूर:mysore बिरयानी:biryani चावल:rice रोटी:roti चाइनीज:chinese चिकन:chicken समोसा:samosa पिज्जा:pizza पिज़्ज़ा:pizza बर्गर:burger वेज:veg तीखा:teekha सस्ता:sasta सस्ती:sasti खाना:khana डिश:dish डिशेज:dishes अंडर:under तक:tak मिनट:minute भाई:bhai अब:ab ठीक:theek`.split(' ')){
 const [k,v]=pair.split(':');words.set(k.normalize('NFC'),v)
}
const consonants=Object.fromEntries([...'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह'].map((c,i)=>[c,'k kh g gh n ch chh j jh n t th d dh n t th d dh n p ph b bh m y r l v sh sh s h'.split(' ')[i]]))
const marks={'ा':'a','ि':'i','ी':'i','ु':'u','ू':'oo','े':'e','ै':'ai','ो':'o','ौ':'au','ृ':'ri','्':'','ं':'n','ँ':'n','अ':'a','आ':'aa','इ':'i','ई':'ee','उ':'u','ऊ':'oo','ए':'e','ऐ':'ai','ओ':'o','औ':'au','ऋ':'ri','ॉ':'o'}
function transliterate(w){
 if(words.has(w))return words.get(w)
 const a=[...w.replaceAll('़','')]
 return a.map((c,i)=>consonants[c]?consonants[c]+(i<a.length-1&&!(a[i+1] in marks)?'a':''):marks[c]??'').join('')
}
export function hinglish(s){
 return s.normalize('NFC').replace(/[०-९]/g,c=>String(c.charCodeAt(0)-2406)).replace(/।/g,'.').replace(/[\u0900-\u0963\u0970-\u097f]+/g,transliterate)
 .replace(/\b(?:leman|lemon|limon|lemonn|lemen)\s+(?:rais|raice|rice|raais|rize|raiz)\b/gi,'lemon rice')
 .replace(/\b(?:spaici|spaisi|spaisee|spai[sc]y|spai[sc]ee|spicey|spicyy|spicee|spaysee|spai[sc]i|spai sy|spy see)\b/gi,'spicy')
 .replace(/\b(?:biriyani|biryaani|biriani|biriyaani|biryanee|biryaanee)\b/gi,'biryani')
}
const english='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const tens='zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')
const ordinals='zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth'.split(' ')
const nums=new Map([...english.map((w,i)=>[w,i]),...roman.map((w,i)=>[w,i]),...tens.map((w,i)=>[w,i*10])])
for(const [w,v] of Object.entries({aik:1,ikk:1,doo:2,tin:3,char:4,panch:5,che:6,chhah:6,chah:6,sat:7,ath:8,noo:9,dus:10,gyaarah:11,bara:12,bees:20,bis:20,pachaas:50,sixty:60}))nums.set(w,v)
const ord=new Map(ordinals.map((w,i)=>[w,i]))
for(const [i,variants] of ['','pehla pahla pehli pahli pehle pehela peheli','dusra doosra dusri doosri dusre doosre','teesra tisra teesri tisri teesre','chautha chauthi','paanchva panchwa panchva panchava panchavan paanchwa paanchvan','chhatha chhathi chatha chhata chhathha','saatva satva satava satavan saatvan satvan saatwa satwa saatvaan','aathva','nauva','dasva'].entries())for(const v of variants.split(' '))if(v)ord.set(v,i)
export function language(raw,prev='en-IN'){
 const s=hinglish(raw).toLowerCase()
 if(/\b(tum|aap|kuch|kyon|kyun|kaun|kitna|kitni|kya|sasta|wala|chahiye|nhi|nahi|mujhko|chalo|khaana|kyu|karo|kar|kardo|bas|itna|itana|dikhao|dikha|batao|mujhe|mera|meri|mere|andar|waala|wali|badha|badhao|ghata|kam|isko|iski|aur|ka|ke|ki|hai|haan|bhai|bina|teekha|rupaye|jodo|daal|hatao|phir|ruko|bhi)\b/.test(s))return 'hi-IN'
 if(/\b(make it|show my|increase by|add one|add two|decrease by|one more|double it|triple it|first one|second one|third one|please|check out)\b/.test(s))return 'en-IN'
 if(/\b(compare|price|choose|go with|how|which|where|would|could|cost|instead|anything|except|other|not|without|skip|why|recommend|suggest|pick|cheaper|faster|show|give|add|i|please|my|can|make|increase|decrease|remove|first|second|third|the|one|two|three|four|under|within|repeat|checkout|yes|more|track|cart|options|less|another|what|now)\b/.test(s)&&!/[\u0900-\u097f]/.test(raw))return 'en-IN'
 if(/[\u0900-\u097f]/.test(raw)||s.split(/\W+/).some(w=>roman.includes(w)||ord.has(w)&&!ordinals.includes(w)))return 'hi-IN'
 if(s.split(/\W+/).some(w=>english.includes(w)||ordinals.includes(w)||tens.includes(w)))return 'en-IN'
 return prev
}
export function normalize(raw){
 let s=hinglish(raw).toLowerCase().trim().replace(/[.!?]+$/,'').replace(/(\d),(?=\d{3}\b)/g,'$1').replace(/[,-]/g,' ').replace(/\b(?:option )?(?:nnbar|nambar|number) /g,"option ").replace(/\b(panner|panir|paneir)\b/g,'paneer').replace(/\bkardo\b/g,'kar do').replace(/\b(kar|bada|badha|ghata|hata|daal|jod|dikha|add kar) do\b/g,'$1 karo').replace(/\bdo (you|i|we|not)\b/g,'$1')
 s=s.replace(/\bkar (?:dena|dijiye)\b/g,'karo').replace(/\b(dedo|de do)\b/g,'add karo').replace(/\b(\d+)(?:x|plates?)\b/g,'$1 plates').replace(/\bdo (?:aur )?do$/,'2 add karo')
 const parts=s.split(/\s+/),out=[]
 for(let i=0;i<parts.length;i++){
 const w=parts[i],o=ord.get(w)??w.match(/^(\d+)(st|nd|rd|th|va|wa|vi)$/)?.[1]
 if(o!==undefined){
 if(o<10&&tens.includes(parts[i-1]))out[out.length-1]='#'+(Number(out.at(-1))+Number(o))
 else out.push('#'+o)
 continue
 }
 let n=nums.get(w)
 if(n!==undefined&&n>=20&&tens.includes(w)){
 const v=english.indexOf(parts[i+1])
 if(v>0&&v<10){n+=v;i++}
 }
 out.push(n??w)
 }
 return out.join(' ').replace(/^(#\d+) (?:wala|wali|waala) 2$/,(_,n)=>/\bdo$/.test(s)?n:_).replace(/^(#\d+) 1$/,(_,n)=>/\bone$/.test(s)?n:_).replace(/\b(\d+) (?:100|hundred)\b/g,(_,a)=>String(+a*100)).replace(/\b(\d+) (?:hazaar|hazar|thousand)\b/g,(_,a)=>String(+a*1000)).replace(/\b(\d+000) (\d00)\b/g,(_,a,b)=>String(+a + +b)).replace(/\b(\d+00) (?:and )?(\d{1,2})\b/g,(_,a,b)=>String(+a + +b)).replace(/\bkar karo\b/g,'karo')
}
// Return selection and quantity separately. Ignore money and delivery durations.
export function intent(s){
 const price=s.match(/(?:under|below|within|budget|₹)\s*₹?\s*(\d+)|(\d+)\s*(?:ke andar|se kam|rupees|rupaye|tak)/)
 const cap=price?Number(price[1]||price[2]):undefined
 const body=s.replace(price?.[0]||'',' ').replace(/\d+\s*(?:mins?|minutes?)\b/g,' ').trim()
 const selection=body.match(/#(\d+)|\b(?:option|number|choice) (\d+)|^(\d+) (?:wala|wali|one)\b/)
 const rest=body.replace(selection?.[0]||'',' ').trim()
 const digits=rest.match(/\b\d+\b/g)||[]
 const amount=digits.length?Number(digits[0]):undefined
 const bare=/^\d+$/.test(s)&&amount<10
 const change=/\b(decrease|reduce|less|fewer|ghata|ghatao|kam|minus|remove|hata|hatao)\b/.test(rest)?'minus':/\b(increase|plus|more|another|extra|aur|badhao|badha|bada|add)\b/.test(rest)?'plus':'set'
 const edit=/\b(make|set|quantity|increase|decrease|reduce|badha|bada|badhao|ghata|ghatao|hata|hatao|remove|minus|plus|double|triple)\b|\b\d+ (?:karo|karna|aur|more|kam)\b/.test(rest)
 const add=/\b(add|daal|daalo|daalna|jod|jodo|lagao|bring)\b/.test(rest)
 const negative=/\b(no|not|don't|dont|mat|nahi|without|except|bina|avoid|allerg\w*)\b/.test(s)
 const request=/\b(show|find|dikha|dikhao|suggest|search|recommend|options|batao)\b/.test(s)
 return {selection:selection?Number(selection[1]||selection[2]||selection[3]):bare?amount:undefined,amount:bare?undefined:amount,cap,change,edit,add,negative,request,multiple:digits.length>1}
}

// Route review requests before numbers, dish matching or the search model.
export function reviewIntent(raw){
 const q=hinglish(raw).toLowerCase().replace(/[.,!?-]/g,' ').replace(/\s+/g,' ').trim()
 const cue=/\b(?:ch(?:e|ai|a)c?k\s*out|chek\s*out|checkaut|chekaut|checkout|payment|pement|peymen?t|bhugtan|pay now|pay kar\w*|proceed to pay|bill (?:dikhao|dikha do|banao|bana do|batao|dikhaao)|bil (?:dikhao|dikha do|banao|bana do|batao)|review (?:my |the )?(?:cart|order)|preview|place (?:my |the )?order|order (?:place|ples|confirm|final|kar do|kardo)|confirm (?:my |the )?order)\b/
 const finish=/^(?:bas|bus|bass) (?:itna|itana|itna hi|itana hi|ho gaya|kar do)$|^(?:that'?s all|i'?m done|nothing else|no more items|aur kuch nahi)$/
 if(!cue.test(q)&&!finish.test(q))return ''
 if(/\b(?:mat|cancel|nahi|nahin|no|not|dont|don't|ruk|ruko|stop|avoid|without)\b/.test(q)&&!finish.test(q))return 'hold'
 if(/\b(?:fail\w*|error|problem|refund|status|history|pending|kyu|kyun|why|kaise|how|add|remove|badha|ghata|change|before|pehle|after)\b/.test(q))return 'clarify'
 return 'preview'
}

const foodEn='Mysore Masala Dosa Chettinad Chicken Rava Upma Idli Sambar Medu Vada Regular Lemon Rice Combo Special Large Veg Manchurian Kung Pao Chilli Paneer Schezwan Fried Egg Hakka Noodles Biryani Dum Mutton Hyderabadi Pav Bhaji Pani Puri Dabeli Bhel Kathi Roll Sprouts Chaat Tikka Salad Millet Khichdi Grilled Bowl Quinoa Rasmalai Fruit Custard Peanut Chikki Gulab Jamun Chocolate Brownie Jeera Chole Bhature Dal Makhani Aloo Paratha Rogan Josh Butter Kadai Thali Coastal Fish Fry Crab Prawn Curry'.toLowerCase().split(' ')
const foodHi='मैसूर मसाला डोसा चेट्टिनाड चिकन रवा उपमा इडली सांभर मेदु वड़ा रेगुलर लेमन राइस कॉम्बो स्पेशल लार्ज वेज मंचूरियन कुंग पाओ चिली पनीर शेज़वान फ्राइड एग हक्का नूडल्स बिरयानी दम मटन हैदराबादी पाव भाजी पानी पूरी दाबेली भेल काठी रोल स्प्राउट्स चाट टिक्का सलाद मिलेट खिचड़ी ग्रिल्ड बाउल कीनुआ रसमलाई फ्रूट कस्टर्ड पीनट चिक्की गुलाब जामुन चॉकलेट ब्राउनी जीरा छोले भटूरे दाल मखनी आलू पराठा रोगन जोश बटर कड़ाही थाली कोस्टल फिश फ्राई क्रैब प्रॉन करी'.split(' ')
export function pronounce(msg,locale){
 const line=msg.replace(/[()]/g,' ').replace(/₹\s*(\d+)/g,locale==='hi-IN'?'$1 रुपये':'$1 rupees').replace(/\s+/g,' ').trim()
 if(locale!=='hi-IN')return line.replace(/\bKadai\b/gi,'Kadhai')
 return line.replace(/[a-z]+/gi,w=>foodHi[foodEn.indexOf(w.toLowerCase())]||w)
}
export function indianVoices(voices,locale){
 const score=v=>/natural|neural|premium|enhanced/i.test(v.name)?3:/google/i.test(v.name)?2:1
 return voices.filter(v=>v.lang.replace('_','-').toLowerCase()===locale.toLowerCase()).sort((a,b)=>score(b)-score(a))
}
