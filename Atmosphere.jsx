import React,{useEffect,useState} from 'react'
import {Cloud,CloudRain,CloudSnow,CloudLightning,CloudFog,Sun,Moon,MapPin,Volume2,VolumeX} from 'lucide-react'

export function Climate({city,period,w}){
 const code=w?.code
 const storm=code>=95,snow=(code>=71&&code<=77)||code===85||code===86
 const wet=w?.rain||(code>=51&&code<=67)||(code>=80&&code<=82)
 const [Icon,label,tone]=!w?[Cloud,'Weather unavailable','mist']:storm?[CloudLightning,'Thunderstorms','storm']:snow?[CloudSnow,'Snow','mist']:wet?[CloudRain,'Rain','rain']:code===45||code===48?[CloudFog,'Fog','mist']:code>=2?[Cloud,code===3?'Overcast':'Partly cloudy','mist']:w.night?[Moon,'Clear night','night']:[Sun,code===0?'Clear skies':'Mostly clear','day']
 return <div className={'climate '+tone}>
 <div className="wxArt" aria-hidden="true"><Icon strokeWidth={1.5}/></div>
 <div><strong><MapPin size={14}/>{city}</strong><div>{period} · {label}</div></div>
 {w?<div className="degrees">{Math.round(w.temp*10)/10}°C<a href="https://open-meteo.com/" rel="noreferrer" target="_blank" title="Weather data by Open-Meteo" aria-label="Weather data by Open-Meteo">Weather source</a></div>:<span>Time-based picks</span>}
 </div>
}
export function VoiceSwitch({speak,toggle,listening,busy}){
 const [talking,set]=useState(false)
 useEffect(()=>{
 if(!speak){set(false);return}
 const t=setInterval(()=>set(!!window.speechSynthesis?.speaking),150)
 return ()=>clearInterval(t)
 },[speak])
 const title=speak?'Turn off voice replies':'Turn on voice replies'
 return <div className="voiceLine"><button type="button" aria-label={title} title={title} aria-pressed={speak} disabled={!speak&&(busy||listening)} onClick={toggle}>
 {speak?<Volume2/>:<VolumeX/>}
 <span className="waves" aria-hidden="true">{[7,12,18,10,20,14,8].map((height,i)=><span key={i} style={{height,animationDelay:-i*.14+'s'}}/>)}</span>
 {listening?'Listening…':talking?'Speaking…':speak?'Voice on':'Voice off'}</button>
 {speak&&<span>{window.SpeechRecognition||window.webkitSpeechRecognition?'Tap the mic to talk · Auto-send':'Type to hear replies'}</span>}</div>
}
export function speakResult(r){
 const hi=r.language==='hi-IN'
 const lines=r.items?.slice(0,2).map(d=>d.name.replace(/\s*\(.+?\)/g,'')+(hi?' के लिए '+d.price+' रुपये':' for '+d.price+' rupees'))
 if(lines?.length){
 const lead=hi?(r.limit?r.limit+' रुपये तक ':'')+r.items.length+' विकल्प मिले।':"I found "+r.items.length+" options"+(r.limit?' within '+r.limit+' rupees':'')+'.'
 return lead+' '+lines.join(hi?' या ':', or ')+(hi?'। क्या पसंद करेंगे?':'. Which would you like?')
 }
 if(hi){
 if(r.preview)return 'आपका कुल बिल '+r.preview.total+' रुपये है। कृपया अपना ऑर्डर चेक करें।'
 if(r.added)return 'कार्ट में डाल दिया है। अब कुल बिल '+r.cart.total+' रुपये है। और कुछ लेंगे?'
 if(r.refused)return 'इन शर्तों में कोई विकल्प नहीं मिला। कुछ और देखें?'
 if(r.order)return r.order.status==='CANCELLED'?'ऑर्डर रद्द हो गया।':'ऑर्डर हो गया। आप डिलीवरी का स्टेटस देख सकते हैं।'
 if(r.failed)return 'अभी ये नहीं हो पाया। कृपया स्क्रीन पर जानकारी देखें।'
 if(r.ask)return 'थोड़ी और जानकारी चाहिए। स्क्रीन पर सवाल देखें।'
 }
 return r.message.replace(/Local mode • /,'').replace(/₹(\d+)/g,hi?'$1 रुपये':'$1 rupees').replace(/[·•]/g,', ')
}
export function playVoice(msg,lang){
 const engine=window.speechSynthesis
 if(!engine)return
 engine.cancel()
 const out=new SpeechSynthesisUtterance(msg)
 const voices=engine.getVoices?.()||[]
 function rank(v){
 const tag=v.lang.toLowerCase().replace('_','-')
 return (tag===lang.toLowerCase()?100:tag.startsWith(lang.slice(0,2))?40:0)+(/natural|neural|premium|enhanced/i.test(v.name)?10:/google/i.test(v.name)?5:0)
 }
 const voice=voices.filter(v=>rank(v)>=40).sort((a,b)=>rank(b)-rank(a))[0]
 if(voice)out.voice=voice
 out.lang=lang;out.rate=.94;out.pitch=1;engine.speak(out)
}
export const atmosphereCSS=`
.voiceLine,.voiceLine button,.waves,.climate,.climate strong{display:flex;align-items:center;gap:8px}
.voiceLine{margin:16px 0 10px;flex-wrap:wrap;color:#855541;font-size:12px}
.voiceLine button{border-radius:50px;padding:8px 14px;background:#ffeadc;color:#97321b;font-size:13px}
.voiceLine button[aria-pressed=true]{color:white;background:linear-gradient(120deg,#992e19,#d14a22);box-shadow:0 4px 14px #bf452333}
.waves{gap:3px;height:22px}
.waves span{width:3px;border-radius:4px;background:currentColor;transform:scaleY(.45)}
.voiceLine button:hover .waves span,.voiceLine button[aria-pressed=true] .waves span{animation:wave1 .85s ease-in-out infinite alternate}
@keyframes wave1{to{transform:scaleY(1)}}
.climate{position:relative;isolation:isolate;overflow:hidden;padding:18px 14px;border-radius:20px;color:#5b2b1b;background:linear-gradient(112deg,#ffe1be,#fff2df);font-size:13px;flex-wrap:wrap;gap:13px}
.climate:after{content:'';position:absolute;inset:40% -15% -100% 25%;border-radius:50%;background:#ffffff45;z-index:-1;animation:breeze 7s alternate infinite}
.climate.rain,.climate.storm,.climate.mist{background:linear-gradient(120deg,#cce3f9,#f4f6ff);color:#2c4568}
.climate.night{background:linear-gradient(120deg,#242143,#674567);color:white}
.climate strong{font-size:18px;gap:4px}
.wxArt{width:56px;text-align:center;position:relative;animation:breeze 3s ease-in-out alternate infinite}
.studio .wxArt svg{width:44px;height:44px;color:inherit;fill:#ffffff80}
.day .wxArt svg{color:#e87613;fill:#ffcb4b;animation:solar 20s linear infinite}
.rain .wxArt svg path:not(:first-child){animation:drizzle 1.3s linear infinite}
.degrees{margin-left:auto;font-size:26px;letter-spacing:-1px;font-weight:650;text-align:right}
.degrees a{display:block;color:inherit;font-size:11px;letter-spacing:0;font-weight:500}
@keyframes breeze{to{transform:translate(4px,-4px)}}
@keyframes solar{to{transform:rotate(360deg)}}
@keyframes drizzle{from{opacity:0;transform:translateY(-5px)}50%{opacity:1}to{opacity:0;transform:translateY(5px)}}
@media(max-width:490px){.climate{gap:7px;padding:14px 10px;font-size:11px}.wxArt{width:34px}.studio .wxArt svg{width:32px;height:32px}.degrees{font-size:20px}.climate strong{font-size:15px}}
@media(prefers-reduced-motion:reduce){.climate:after,.wxArt,.day .wxArt svg,.rain .wxArt svg path:not(:first-child),.voiceLine button .waves span{animation:none!important}}
`
