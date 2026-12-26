import {normalize,pronounce} from './speech.mjs'

// Compare the recognizer's words with the reply, including spoken numbers.
// Never treat a fragment of the assistant's own menu as a selection.
function words(line){
 return normalize(line).replace(/₹/g,' ').replace(/\b(rupees?|rupaye|rupay|rs)\b/g,'rs')
  .replace(/[^a-z0-9#]+/g,' ').trim().split(/ +/).filter(Boolean)
}
export function playbackEcho(transcript,line,lang){
 if(!line)return false
 const tokens=words(transcript)
 if(!tokens.length)return true
 if(/^(?:hey genie|genie|ruko|ruk jao|stop|pause|wait|bas karo|hold on)\b/.test(tokens.join(' ')))return false
 return [line,pronounce(line,lang)].some(text=>{
  const ref=words(text)
  const matches=t=>ref.includes(t)||t.length>3&&ref.some(r=>r.startsWith(t))
  if(tokens.some(t=>!matches(t)&&/^(?:add|daal|jodo|nahi|mat|instead|change|repeat|hatao|remove|why|kyun|cheaper|faster|sasta|dikhao|show|skip|aur|#\d+)$/.test(t)))return false
  return tokens.filter(matches).length/tokens.length>=0.7
 })
}

// On speakers the recognizer often paraphrases the TTS, particularly prices
// and Indian names. Require positive evidence of a user turn, not just a
// transcript which failed the exact echo test.
function speakerTurn(text,line,lang,final){
 const tokens=words(text), heard=tokens.join(' ')
 if(!tokens.length)return false
 const reference=words(line+' '+pronounce(line,lang))
 const fresh=word=>!reference.includes(word)
 const wake=heard.match(/^(?:hey )?(genie|jini|jeeni|ruko|ruk|wait|stop|pause|hold on|bas karo|no wait)\b/)
 if(wake&&wake[1].split(' ').some(fresh))return true
 if(playbackEcho(text,line,lang))return false
 // Numbers, dish-name fragments and prices are often transcribed as
 // plausible selections. Before a real turn starts, require a new intent.
 if(/^(?:option |#)?\d+(?: wala| wali)?$/.test(heard)&&reference.some(w=>/^#?\d+$/.test(w)))return false
 if(tokens.length===1&&/^(?:option|number|repeat|which|price|kya|want|add|checkout|aur)$/.test(heard))return false
 const novel=tokens.filter(w=>fresh(w)&&w.length>1&&!/^#?\d+$/.test(w))
 const cue=novel.some(w=>/^(?:show|suggest|recommend|want|prefer|give|tell|change|switch|instead|actually|another|different|skip|cheaper|cheapest|faster|fastest|compare|why|which|keemat|kimat|price|kitna|kitni|kitne|kaunsa|kaun|kyu|kyun|dikhao|batao|mujhe|chahiye|nahi|mat|hatao|badlo|sasta|sasti|add|remove|cancel|repeat|jodo|daalo|without|option|checkout)$/.test(w))
 const overlap=tokens.filter(w=>!fresh(w)).length/tokens.length
 if(overlap>=0.5&&!cue)return false
 if(cue&&novel.length>=2&&overlap<0.5)return true
 if(!final)return false
 return cue&&(tokens.length===1||novel.length>=2||/^(?:add|remove|option|repeat|change|show)\b/.test(heard)&&fresh(tokens[0]))
  ||novel.length>=3&&overlap<0.2&&/\b(?:i|we|me|how|can|could|what|is|kya|hai|karo|karna|bolo|kuch)\b/.test(heard)
}

const help={
 'not-allowed':'Allow microphone access in Chrome and phone settings.',
 'service-not-allowed':'Speech recognition is blocked. Check device speech settings.',
 'audio-capture':'Microphone busy. Close other recording apps.',
 network:'Speech service unreachable. Check your internet connection.',
 'language-not-supported':'This speech language is unavailable on your device.'
}

// Exactly one recognizer owns input. An interim result may stop playback,
// but only a final result can start a commerce turn.
export function voiceLoop({Recognition,locale,recognitionLang=locale,play,stop,phase,partial,submit,problem,review,outputMode=()=>"open",now=Date.now}){
 let mic=null,closed=false,paused=false,pending=false,empty=0
 let retry,opening,watch,playing=false,revision=0,echo='',until=0,handOff=false
 let failures=0,limited=false
 const active=()=>!closed&&!paused
 function release(){
  clearTimeout(retry);clearTimeout(opening)
  const prev=mic;mic=null
  try{prev?.abort()}catch{}
 }
 function cut(){
  revision++;clearTimeout(watch)
  if(playing){playing=false;until=now()+750;stop()}
 }
 function pause(message=''){
  if(closed)return
  paused=true;cut();release();phase('Paused');problem(message)
 }
 function destroy(){closed=true;cut();release()}
 function finishReview(){destroy();review()}
 function listen(){
  clearTimeout(retry)
  if(!active()||(pending&&!playing)||mic||(playing&&(limited||outputMode()==='turns')))return
  if(!playing)phase('Opening mic')
  let v,interrupted=false
  const current=()=>active()&&mic===v
  function fail(code){
   if(!current())return
   release()
   // Some mobile audio routes refuse recognition during playback.
   if(playing&&['audio-capture','aborted','busy'].includes(code)){
    limited=true;phase('Speaking · tap to interrupt');return
   }
   if(['audio-capture','aborted','busy','network'].includes(code)&&++failures<=2){
    retry=setTimeout(listen,250*failures);return
   }
   pause((help[code]||'Could not start microphone.')+' Tap Resume to retry.')
  }
  try{
   v=new Recognition();mic=v
   v.continuous=false;v.interimResults=true;v.lang=recognitionLang()
   opening=setTimeout(()=>fail('busy'),12000)
   v.onstart=()=>{if(current()){clearTimeout(opening);if(!playing)phase('Listening')}}
   v.onresult=e=>{
    if(!current()||pending)return
    const list=Array.from(e.results).slice(e.resultIndex||0)
    const result=list.find(r=>r.isFinal)||list.at(-1)
    const text=result?.[0]?.transcript?.trim()
    if(!text)return
    if((playing||interrupted)&&outputMode()==='speaker'){
     if(!speakerTurn(text,echo,locale(),result.isFinal!==false))return
    }else if((playing||now()<until)&&playbackEcho(text,echo,locale()))return
    if(playing){interrupted=true;handOff=false;cut();phase('Listening')}
    failures=0;empty=0;partial(text)
    if(result.isFinal===false)return
    release()
    if(/^(?:(?:hey )?genie )?(?:ruko|ruk jao|wait|1 minute|hold on|just a second)[.!?]*$/i.test(normalize(text))){
     listen();return
    }
    run(text)
   }
   v.onerror=e=>{if(e.error!=='no-speech')fail(e.error)}
   v.onend=()=>{
    if(!current())return
    clearTimeout(opening);mic=null
    if(!playing&&++empty>=4){pause('Paused after silence.');return}
    retry=setTimeout(listen,playing?280:160)
   }
   v.start()
  }catch{if(!v)pause('Speech recognition unavailable.');else fail('busy')}
 }
 async function run(text){
  if(!active()||pending)return
  handOff=false;cut();release();pending=true;phase('Thinking')
  try{await submit(text)}catch(e){pause(e.message)}
  finally{pending=false;if(active()&&!playing)listen()}
 }
 function speak(line,preview=false){
  if(!active())return
  cut();release();echo=line;playing=true;handOff=preview;limited=false
  const id=++revision
  phase('Speaking')
  function next(){
   if(!active()||id!==revision)return
   revision++;clearTimeout(watch);playing=false;until=now()+750
   if(handOff)return finishReview()
   // Invalidate the recognizer that heard playback, including any late
   // finals queued by the browser. Let the room go quiet before reopening.
   if(outputMode()!=='open'){
    // A fresh recognizer never heard the list. Let the user answer
    // immediately with a number, even if it appeared in the last reply.
    until=0
    release();phase('Opening mic')
    retry=setTimeout(listen,180);return
   }
   if(mic)phase('Listening')
   else listen()
  }
  watch=setTimeout(()=>{if(id===revision){stop();next()}},Math.max(30000,Math.min(90000,line.length*125)))
  try{play(line,locale(),next,next)}catch{next()}
  // Listen for interruptions while loading and playing the reply.
  if(active()&&playing){
   listen()
  }
 }
 function interrupt(){
  if(!active()||pending)return
  handOff=false;cut()
  if(mic)phase('Listening')
  else listen()
 }
 return {listen,speak,run,interrupt,pause,destroy,restart(){
  if(active()&&!pending){release();limited=false;if(playing)phase('Speaking');listen()}
 },resume(){
  if(closed||pending){if(pending)problem('Waiting for your previous request.');return}
  paused=false;limited=false;empty=failures=0;problem('')
  if(handOff)finishReview()
  else listen()
 }}
}

// Speak a dish only once even when several outlets have the same item.
// The indices always refer to the unmodified list on screen.
export function menuSpeech(list,hi){
 const choices=[],seen=new Set()
 for(const [i,d] of list.entries()){
  const name=d.name.split(' (')[0]
  if(seen.has(name))continue
  seen.add(name)
  choices.push({name,index:i+1,price:d.price})
  if(choices.length===2)break
 }
 if(!choices.length)return ''
 if(choices.length===1){
  const name=choices[0].name
  const price=Math.min(...list.map(d=>d.price))
  if(list.length===1)return hi?name+'। '+price+' रुपये। इसे कार्ट में डालूँ?':name+', '+price+' rupees. Add this to your cart?'
  return hi?name+' के विकल्प '+price+' रुपये से हैं। कौन सा लेना है?':name+' starts at '+price+' rupees. Which option would you like?'
 }
 const msg=choices.map(d=>(hi?'नंबर ':'Option ')+d.index+', '+d.name+', '+d.price+(hi?' रुपये':' rupees')).join('. ')
 return msg+(hi?'। कौन सा पसंद है?':'. Which would you like?')
}
