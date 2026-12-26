import Meter from "./Meter.jsx"
import {voiceLoop} from './voice-loop.mjs'
import {hinglish,language,normalize} from './speech.mjs'
import React,{useState,useLayoutEffect,useRef} from 'react'
import {AudioLines,MicOff,Mic,PhoneOff} from 'lucide-react'
import {VoiceSettings,stopVoice,playVoice,speakResult} from './Atmosphere.jsx'

const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
export function TalkButton({start,disabled}){
 return <><style>{styles}</style><button type="button" aria-label="Talk to Genie" className="genieLaunch" disabled={disabled} onClick={start}><AudioLines/> Talk to Genie <span>Hands-free</span></button></>
}
const stop=/^(?:hey )?(?:genie )?(?:stop|stop listening|stop talking|end conversation|end call|bye|goodbye|bas karo|band karo|बस करो|बंद करो)(?: genie)?$/i
const clean=t=>t.trim().toLowerCase().replace(/[.!?।]+$/,'').replace(/^(?:hey )?genie[, ]+/,'').trim()
export default function GenieTalk({basket,lang,turn,close,review,total}){
 const [phase,P]=useState('Starting'),[heard,H]=useState(''),[reply,R]=useState(''),[choices,C]=useState([]),[problem,E]=useState('')
 const [featured,feature]=useState(false)
 const inputLang=useRef('')
 const [mode,setMode]=useState(()=>
  (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.userAgentData?.mobile?'open':'speaker'))
 const output=useRef(mode)
 const controls=useRef({})
 useLayoutEffect(()=>{
 let stopped=false,locale=lang,options=[],pick=null,page=0,last=''
 const hi=()=>locale==='hi-IN'
 const loop=voiceLoop({
  Recognition,outputMode:()=>output.current,locale:()=>locale,recognitionLang:()=>inputLang.current||locale,play:playVoice,stop:stopVoice,phase:P,problem:E,
  partial:t=>H(hinglish(t)),submit:process,review:()=>{stopped=true;review()}
 })
 function pause(message=''){loop.pause(message)}
 function quit(){stopped=true;loop.destroy();close()}
 function speak(line,display=hinglish(line),preview=false){
  if(stopped)return
  last=line;R(display);loop.speak(line,preview)
 }
 function present(){
 const list=options.slice(page,page+7)
 C(list);feature(!!pick)
 if(pick){
 const d=list[0]
 const line=hi()?d.name+'। '+d.price+' रुपये, '+d.eta+' मिनट। कार्ट में जोड़ूँ?':
 'I’d pick '+d.name+'. '+d.price+' rupees, '+d.eta+' minutes. Want it?'
 speak(/why|kyu|kyon|क्यों/i.test(pick.request)?speakResult(pick):line,hinglish(pick.message));return
 }
 const msg=list.slice(0,2).map((d,i)=>(i+1)+'. '+d.name.replace(/\s*\((?:regular|special)\)/ig,'')+', '+d.price+(hi()?' रुपये':' rupees')).join('. ')
 if(list.length===1){speak(msg+(hi()?'। इसे कार्ट में डालूँ?':'. Add this to your cart?'));return}
 speak(msg+(hi()?'। कौन सा नंबर?':'. Which number?'))
 }
 async function process(raw){
 const q=clean(raw)
 if(!q)return
 locale=language(q,locale)
 H(hinglish(raw))
 if(stop.test(q)){quit();return}
 if(/^(pause|pause listening|mute)$/.test(q)){pause();return}
 if(/^(repeat|repeat that|phir se|फिर से)$/.test(q)){speak(last);return}
 if(/^(more|more options|next|aur dikhao|aur options|और विकल्प|और दिखाओ)$/.test(q)&&options.length){
 if(options.length>7){page=page+7<options.length?page+7:0;present();return}
 // For ordinary searches the server keeps additional eligible variants.
 }
 // Preserve qualifiers and questions. Only remap unambiguous page-local numbers.
 const number=normalize(q).match(/^(?:option |#)?([1-7])(?: wala| wali)?$/)
 let cmd=q
 if(page&&number){
  const index=page+Number(number[1])
  if(!options[index-1])return speak(hi()?'स्क्रीन पर नंबर चुनिए।':'Choose a number on screen.')
  cmd='option '+index
 }
 if(pick&&/^(no|nahi|नहीं)$/.test(q))cmd=hi()?'ye nahi':'not this'
 try{
 const result=await turn(cmd,hinglish(raw),locale)
 if(stopped)return
 if(result.language)locale=result.language

 if(result.items?.length){options=result.items;pick=result.recommended?{...result,request:raw}:null;page=0;present();return}
 if(result.refused||result.added||result.preview||result.failed||result.ask&&!result.keepChoices){options=[];pick=null;feature(false);C([])}
 let line=speakResult(result)
 if(result.preview)line=hi()?'कुल '+result.preview.total+' रुपये। स्क्रीन पर अपना ऑर्डर चेक करें।':'Your total is '+result.preview.total+' rupees. Please review your order on screen.'
 else if(result.added)line=hi()?'कार्ट में जोड़ दिया। कुल '+result.cart.total+' रुपये। और क्या चाहिए? या चेकआउट बोलें।':'Added. Your cart is '+result.cart.total+' rupees. What else would you like? Or say checkout.'
 else if(cmd==='cart')line=result.message+(hi()?'। और कुछ चाहिए?':'. Anything else?')
 if(!result.preview&&hi()&&result.spokenHi)line=result.spokenHi
 if(!result.preview&&!hi()&&result.spokenEn)line=result.spokenEn
 if(result.added&&result.cart?.items.length&&/You now have|अब आपके कार्ट में/.test(result.spokenEn||result.spokenHi||'')){
 const changed=result.message.split('.')[0].replace('×',hi()?' प्लेट ':' ')
 line=changed+'. '+(hi()?'कुल '+result.cart.total+' रुपये। और कुछ?':'Total '+result.cart.total+' rupees. Anything else?')
 }
 const display=hinglish(result.message)
 if(!result.keepChoices)pick=null
 feature(false)
 speak(line,display,!!result.preview)
 }catch(e){if(!stopped)pause(e.message)}
 }
 controls.current={pause,quit,restart:loop.restart,select(i){loop.run(String(i))},interrupt:loop.interrupt,repeat(){speak(last)},resume(){
 loop.resume()
 }}
 const hidden=()=>{if(document.hidden)pause('Paused because the tab was hidden.')}
 document.addEventListener('visibilitychange',hidden)
 if(!Recognition||!window.isSecureContext){
 P('Unavailable');E('Open this page in a browser with speech support on HTTPS or localhost. Text chat is still available.')
 }else if(total>0)speak(hi()?'कार्ट में '+total+' रुपये हैं। कुछ और लें?':'Your cart is '+total+' rupees. Anything else?')
 else speak(hi()?'नमस्ते! क्या खाएँगे?':'Hi! What are you craving?')
 return ()=>{stopped=true;loop.destroy();document.removeEventListener('visibilitychange',hidden)}
 },[])
 const paused=phase==='Paused'
 return <div className="hands" data-phase={phase}>
 <h2>Talk to Genie</h2>
 <Meter phase={phase}/>
 <strong role="status">{phase}</strong>
 {phase==='Speaking'&&<small>{mode==='speaker'?'Echo guard on · Say “Ruko” or ask a new question':mode==='turns'?'I’ll listen after my reply':'Speak to interrupt · Beech mein bhi bol sakte ho'}</small>}
 {heard&&<p className="heard">You · {heard}</p>}
 {problem?<p role="alert">{problem}</p>:choices.length>0?<div className="spokenMenu">
 {featured&&<strong>✦ Genie’s pick · {reply}</strong>}
 {!featured&&!reply.startsWith('1.')&&<p>{reply}</p>}
 {choices.map((d,i)=><button className="line" disabled={paused||phase==='Thinking'} key={d.id} onClick={()=>controls.current.select(i+1)}>
 <b>{i+1}</b><div>{d.name}<small>{d.restaurant} · ★ {d.rating} · {d.eta} min</small></div><strong>₹{d.price}</strong></button>)}
 <small>Say a number or tap to add · Try “tum suggest karo”</small></div>:<p>{reply}</p>}
 <div className="voiceCart"><b>Cart · ₹{total}</b>{basket?.items.map(d=><p key={d.id}>{d.quantity} × {d.name}</p>)}</div>
 <div className="handsActions">
 {phase.startsWith("Speaking")&&<button onClick={()=>controls.current.interrupt()}>Interrupt</button>}
 {phase==="Listening"&&<button onClick={()=>controls.current.repeat()}>Repeat</button>}
 {phase!=='Unavailable'&&<button onClick={()=>paused?controls.current.resume():controls.current.pause()}>{paused?<Mic/>:<MicOff/>}{paused?'Resume':'Pause'}</button>}
 <button onClick={()=>controls.current.quit()}><PhoneOff/>End</button></div>
 <label className="micLanguage">Listening mode{' '}
 <select aria-label="Listening mode" value={mode} onChange={e=>{
  const next=e.target.value
  output.current=next;setMode(next);controls.current.restart()
 }}>
 <option value="speaker">Laptop speakers · Echo guard</option>
 <option value="open">Mobile / headphones · Open mic</option>
 <option value="turns">Listen after each reply</option>
 </select></label>
 <details className="micLanguage"><summary>Mic language</summary>
 <select aria-label="Mic language" defaultValue="" onChange={e=>{inputLang.current=e.target.value;controls.current.restart()}}>
 <option value="">Auto · follow conversation</option>
 <option value="hi-IN">Hindi · हिन्दी</option><option value="en-IN">English · India</option>
 </select></details>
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
.micLanguage{font-size:13px;color:#953c21}.micLanguage select{margin:6px auto;padding:7px;border-radius:10px;background:white}.handsActions{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
.handsActions button{background:#fff0e2;padding:12px 20px}
.handsActions button:last-child{background:#ad301d;color:white}
.hands small{font-size:12px;line-height:1.5;letter-spacing:0}
.spokenMenu{width:100%;text-align:left;display:grid;gap:7px;font-size:14px}
@keyframes tgTurn{to{transform:rotate(360deg)}}
@keyframes tgAudio{to{transform:scaleY(.34)}}
@keyframes tgBreathe{to{box-shadow:0 0 0 15px #73d8ba40}}
@media(prefers-reduced-motion:reduce){.hands *{animation:none!important}}
`
