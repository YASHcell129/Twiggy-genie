import Meter from "./Meter.jsx"
import {reviewIntent,hinglish,language,normalize,intent} from './speech.mjs'
import React,{useState,useEffect,useRef} from 'react'
import {AudioLines,MicOff,Mic,PhoneOff} from 'lucide-react'
import {VoiceSettings,stopVoice,playVoice,speakResult} from './Atmosphere.jsx'

const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
export function TalkButton({start,disabled}){
 return <><style>{styles}</style><button type="button" aria-label="Talk to Genie" className="genieLaunch" disabled={disabled} onClick={start}><AudioLines/> Talk to Genie <span>Hands-free</span></button></>
}
const stop=/^(?:hey )?(?:genie )?(?:stop|stop listening|stop talking|end conversation|end call|bye|goodbye|bas karo|band karo|बस करो|बंद करो)(?: genie)?$/i
const clean=t=>t.trim().toLowerCase().replace(/[.!?।]+$/,'').replace(/^(?:hey )?genie[, ]+/,'').trim()
function command(q){
 const pick=q.match(/^(?:(?:add|choose|select|take|i want|go with) )?(?:the )?(?:option )?(first|second|third|one|two|three|1|2|3|pehla|pehli|dusra|doosra|teesra|पहला|दूसरा|तीसरा)(?: one| option| wala| वाली| वाला)?(?: please| to my cart| add kar do| add karo| ऐड कर दो)?$/)
 if(pick)return /second|two|2|dusra|doosra|दूसरा/.test(pick[1])?'second':/third|three|3|teesra|तीसरा/.test(pick[1])?'third':'first'
 if(/^(?:check out|checkout|checkout karo|review(?: my)? order|preview(?: my order)?|place (?:my |the )?order|order kar do|ऑर्डर कर दो|चेकआउट)$/.test(q))return 'preview'
 if(/^(?:show (?:my )?cart|my cart|cart|cart dikhao|कार्ट दिखाओ|what is in my cart)$/.test(q))return 'cart'
 if(/^(?:make (?:it|that) (?:two|2)|do kar do|दो कर दो)$/.test(q))return 'make it two'
 if(/^(?:track (?:my )?order|where is my order|order status|order kaha hai|मेरा ऑर्डर कहां है)$/.test(q))return 'track'
 return q
}
export default function GenieTalk({basket,lang,turn,close,review,total}){
 const [phase,P]=useState('Starting'),[heard,H]=useState(''),[reply,R]=useState(''),[choices,C]=useState([]),[problem,E]=useState('')
 const [featured,feature]=useState(false)
 const controls=useRef({})
 useEffect(()=>{
 let awaitingOptions=false,stopped=false,paused=false,mic=null,timer,watch,epoch=0,empty=0,pending=false,locale=lang,options=[],pick=null,page=0,last='',handoff=false
 const hi=()=>locale==='hi-IN'
 const valid=n=>!stopped&&!paused&&epoch===n
 function silence(){
 epoch++;clearTimeout(timer);clearTimeout(watch)
 const v=mic;mic=null
 try{v?.abort()}catch{}
 stopVoice()
 }
 function pause(message=''){
 if(stopped)return
 paused=true;silence();P('Paused');E(message)
 }
 function quit(){stopped=true;silence();close()}
 function speak(line,display=hinglish(line)){
 if(paused||stopped)return
 last=line;R(display);P('Speaking')
 const n=++epoch
 const next=()=>{
 if(!valid(n))return
 clearTimeout(watch)
 if(handoff){stopped=true;silence();review();return}
 timer=setTimeout(listen,380)
 }
 watch=setTimeout(()=>{if(valid(n)&&handoff)return next();if(valid(n))pause('Audio timed out. Resume to continue.')},handoff?23000:40000)
 try{playVoice(line,locale,next,()=>{if(valid(n)&&handoff)return next();if(valid(n))pause('Voice playback failed. Check browser audio and resume.')})}
 catch{if(handoff)return next();pause('Voice playback unavailable. Please use text chat.')}
 }
 function present(){
 const list=options.slice(page,page+7)
 C(list);feature(!!pick)
 if(pick){speak(hi()?pick.spokenHi:pick.spokenEn,hinglish(pick.message));return}
 const msg=list.slice(0,2).map((d,i)=>(i+1)+'. '+d.name+', '+d.price+(hi()?' रुपये':' rupees')).join('. ')
 if(list.length===1){speak(msg+(hi()?'। इसे कार्ट में डालूँ?':'. Add this to your cart?'));return}
 speak(msg+(hi()?'। स्क्रीन पर नंबर चुनिए या मुझसे सुझाव माँगिए।':'. Say an option number or ask me to pick.'))
 }
 async function process(raw){
 const q=clean(raw)
 locale=language(q,locale)
 H(hinglish(raw))
 if(stop.test(q)){quit();return}
 if(/^(pause|pause listening|mute|ruko|रुको)$/.test(q)){pause();return}
 if(/^(repeat|repeat that|phir se|फिर से)$/.test(q)){if(options.length)present();else speak(last);return}
 if(/^(more|more options|next|aur dikhao|aur options|और विकल्प|और दिखाओ)$/.test(q)&&options.length){
 if(options.length>7){page=page+7<options.length?page+7:0;present();return}
 // For ordinary searches the server keeps additional eligible variants.
 }
 const action=reviewIntent(raw)
 let cmd=action==='preview'?'preview':action?raw:command(hinglish(q))
 const instruction=intent(normalize(q))
 if(!action&&!instruction.multiple&&instruction.selection&&options.length&&instruction.selection<=7&&!instruction.negative&&!instruction.request){
 const chosen=options[page+instruction.selection-1]
 if(!chosen){speak(hi()?'स्क्रीन पर दिखा नंबर बोलें।':'Choose a number from the screen.');return}
 cmd='option '+(page+instruction.selection)+(instruction.amount!==undefined?' quantity '+instruction.amount:'')
 }
 if(!options.length&&/^\d$/.test(normalize(q)))cmd=normalize(q)
 if(options.length&&/^(add it|add this|yes|haan|ha|हाँ|हां|isko add karo|haan add karo|हाँ ऐड करो)$/.test(q)){
 if(pick||options.slice(page,page+7).length===1)cmd=options[page].id
 else {speak(hi()?'किस नंबर की डिश जोड़ूँ?':'Which number should I add?');return}
 }
 const index=['first','second','third'].indexOf(cmd)
 if(index>=0){
 const d=options[page+index]
 if(!d){speak(hi()?'पहले एक डिश खोजें या स्क्रीन पर दिखा नंबर बोलें।':'Please search for a dish or choose a number shown on screen.');return}
 cmd=d.id
 }
 if(pick&&/^(no|nahi|नहीं)$/.test(q))cmd=hi()?'ye nahi':'not this'
 if(!awaitingOptions&&cmd!=='ye nahi'&&cmd!=='not this'&&!/^d\d{4}$/i.test(cmd)&&/^(yes|yeah|haan|ha|हाँ|हां|confirm|no|nahi|नहीं)$/.test(q)){
 speak(hi()?'डिश का नंबर बोलें, या कार्ट देखने के लिए चेकआउट बोलें।':'Say an option number, another dish, or checkout to review your cart.');return
 }
 P('Thinking');pending=true
 try{
 const result=await turn(cmd,hinglish(raw),locale)
 if(stopped)return
 awaitingOptions=!!result.offer
 if(result.language)locale=result.language
 handoff=!!result.preview
 if(result.items?.length){options=result.items;pick=result.recommended?result:null;page=0;if(!paused)present();return}
 if(result.refused||result.added||result.preview||result.failed||result.ask){options=[];pick=null;feature(false);C([])}
 let line=speakResult(result)
 if(result.preview)line=hi()?'कुल '+result.preview.total+' रुपये। स्क्रीन पर अपना ऑर्डर चेक करें।':'Your total is '+result.preview.total+' rupees. Please review your order on screen.'
 else if(result.added)line=hi()?'कार्ट में जोड़ दिया। कुल '+result.cart.total+' रुपये। और क्या चाहिए? या चेकआउट बोलें।':'Added. Your cart is '+result.cart.total+' rupees. What else would you like? Or say checkout.'
 else if(cmd==='cart')line=result.message+(hi()?'। और कुछ चाहिए?':'. Anything else?')
 if(hi()&&result.spokenHi)line=result.spokenHi
 if(!hi()&&result.spokenEn)line=result.spokenEn
 const display=hinglish(result.message)
 pick=null;feature(false)
 if(!paused)speak(line,display)
 else R(display)
 }catch(e){if(!stopped)pause(e.message)}
 finally{pending=false}
 }
 function listen(){
 if(stopped||paused||pending)return
 if(handoff){review();return}
 const n=++epoch
 try{
 const v=new Recognition()
 mic=v;v.continuous=false;v.interimResults=true;v.lang=locale;v.maxAlternatives=1
 P('Opening mic')
 v.onstart=()=>{if(valid(n))P('Listening')}
 v.onresult=e=>{
 if(!valid(n))return
 const result=e.results[e.resultIndex||0],t=result[0].transcript.trim()
 if(result.isFinal===false){H(hinglish(t));return}
 if(!t)return
 empty=0;silence();process(t)
 }
 v.onerror=e=>{
 if(!valid(n)||e.error==='no-speech')return
 pause((e.error==='not-allowed'?'Allow microphone access for this site.':'Microphone: '+e.error)+' Then resume.')
 }
 v.onend=()=>{
 if(!valid(n))return
 mic=null
 if(++empty>=4){pause('Paused after silence.');return}
 timer=setTimeout(listen,550)
 }
 v.start()
 }catch{pause('Could not open microphone. Check permissions and resume.')}
 }
 controls.current={pause,quit,select(i){if(paused||pending||handoff||stopped)return;silence();process(String(i))},interrupt(){silence();listen()},repeat(){silence();speak(last)},resume(){
 if(pending){E('Please wait for the current request.');return}
 paused=false;E('');empty=0;listen()
 }}
 const hidden=()=>{if(document.hidden)pause('Paused because the tab was hidden.')}
 document.addEventListener('visibilitychange',hidden)
 if(!Recognition||!window.speechSynthesis||!window.isSecureContext){
 P('Unavailable');E('Open this page in a browser with speech support on HTTPS or localhost. Text chat is still available.')
 }else if(total>0)speak(hi()?'कार्ट में '+total+' रुपये का सामान है। कुछ और जोड़ें या बिल दिखाऊँ?':'Your cart total is '+total+' rupees. Would you like to add anything or check out?')
 else speak(hi()?'नमस्ते! आज क्या खाना पसंद करेंगे?':'Hi! What would you like to eat?')
 return ()=>{stopped=true;silence();document.removeEventListener('visibilitychange',hidden)}
 },[])
 const paused=phase==='Paused'
 return <div className="hands" data-phase={phase}>
 <h2>Talk to Genie</h2>
 <Meter phase={phase}/>
 <strong role="status">{phase}</strong>
 {heard&&<p className="heard">You · {heard}</p>}
 {problem?<p role="alert">{problem}</p>:choices.length>0?<div className="spokenMenu">
 {featured&&<strong>✦ Genie’s pick · {reply}</strong>}
 {!featured&&!reply.startsWith('1.')&&<p>{reply}</p>}
 {choices.map((d,i)=><button className="line" disabled={paused||phase==='Thinking'} key={d.id} onClick={()=>controls.current.select(i+1)}>
 <b>{i+1}</b><div>{d.name}<small>{d.restaurant} · ★ {d.rating} · {d.eta} min</small></div><strong>₹{d.price}</strong></button>)}
 <small>Say a number or tap to add · Try “tum suggest karo”</small></div>:<p>{reply}</p>}
 <div className="voiceCart"><b>Cart · ₹{total}</b>{basket?.items.map(d=><p key={d.id}>{d.quantity} × {d.name}</p>)}</div>
 <div className="handsActions">
 {phase==="Speaking"&&<button onClick={()=>controls.current.interrupt()}>Interrupt</button>}
 {phase==="Listening"&&<button onClick={()=>controls.current.repeat()}>Repeat</button>}
 {phase!=='Unavailable'&&<button onClick={()=>paused?controls.current.resume():controls.current.pause()}>{paused?<Mic/>:<MicOff/>}{paused?'Resume':'Pause'}</button>}
 <button onClick={()=>controls.current.quit()}><PhoneOff/>End</button></div>
 <VoiceSettings/>
 <small>Try “paneer 2 add karo”, “ek aur” or “make it three”. Say “stop” to exit. Your browser may process speech online. Confirm payment on screen.</small>
 </div>
}
const styles=`
.voiceScreen:has(.spokenMenu) .aurora{width:94px}
.voiceScreen:has(.spokenMenu) .hands{gap:9px}
.voiceScreen .hands .spokenMenu button.line{display:grid;grid-template-columns:27px minmax(0,1fr) auto;text-align:left;padding:7px 12px;gap:9px;border:1px solid #f8dfce;font-size:14px}
.voiceScreen .spokenMenu button.line b{background:#ffeadb;border-radius:50%;text-align:center;color:#a53314;padding:3px}
.voiceScreen .spokenMenu button.line:hover{background:#fff1df}
.voiceScreen .spokenMenu>strong{color:#9d381b}
@media(min-width:880px){.voiceScreen .hands:has(.spokenMenu){max-width:1040px;width:94%;grid-template-columns:1fr 1.25fr;column-gap:40px}.voiceScreen .hands:has(.spokenMenu)>*{grid-column:1}.voiceScreen .hands .spokenMenu{grid-column:2;grid-row:1/12;align-self:center}.voiceScreen:has(.spokenMenu) .aurora{width:190px}}

.genieLaunch{margin:12px 0;padding:12px 18px;background:linear-gradient(105deg,#9a3017,#d75026);color:white;border-radius:28px;box-shadow:0 6px 15px #b83b1b22}
.genieLaunch:hover{background:#92361e}
.genieLaunch span{font-size:11px;padding:4px 8px;background:#ffffff24;border-radius:18px}
.hands{display:grid;gap:14px;text-align:center;justify-items:center;overflow-wrap:anywhere}
.hands h2{padding-right:20px}
.hands p{margin:0;max-width:360px}
.hands .heard{background:#fff0e3;border-radius:16px;padding:8px 16px}
.hands strong{color:#a1381c;letter-spacing:1px}
.aurora{width:156px;height:156px;display:grid;place-items:center;background:#fff0e3;border-radius:50%}
.aurora div{display:flex;align-items:center;justify-content:center;gap:5px;width:114px;height:114px;border-radius:50%;background:radial-gradient(circle at 36% 24%,#ffb577,#ec6127 46%,#91210f);box-shadow:0 9px 24px #ba401a55,inset 0 0 15px #ffdfbf}
.aurora span{width:5px;background:white;border-radius:8px;animation:tgAudio .6s ease-in-out infinite alternate}
.hands[data-phase=Listening] .aurora div{background:radial-gradient(circle at 32% 25%,#83d6ba,#14715e 68%);animation:tgBreathe 1.4s infinite alternate}
.hands[data-phase=Thinking] .aurora div{animation:tgTurn 3s infinite linear}
.hands[data-phase=Paused] .aurora,.hands[data-phase=Unavailable] .aurora{filter:grayscale(1)}
.hands[data-phase=Paused] span,.hands[data-phase=Unavailable] span{animation:none}
.handsActions{display:flex;gap:14px}
.handsActions button{background:#fff0e2;padding:12px 20px}
.handsActions button:last-child{background:#ad301d;color:white}
.hands small{font-size:12px;line-height:1.5;letter-spacing:0}
.spokenMenu{width:100%;text-align:left;display:grid;gap:7px;font-size:14px}
@keyframes tgTurn{to{transform:rotate(360deg)}}
@keyframes tgAudio{to{transform:scaleY(.34)}}
@keyframes tgBreathe{to{box-shadow:0 0 0 15px #73d8ba40}}
@media(prefers-reduced-motion:reduce){.hands *{animation:none!important}}
`
