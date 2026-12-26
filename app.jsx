import Restaurants from './Restaurants.jsx'
import {CouponPanel,Receipt} from './CouponPanel.jsx'
import {TrackButton,TrackingSheet,mobileTrackingCSS} from './MobileTracking.jsx'
import {Builder,Compare,Savings,Spending,Rail,Card,Shelf,parseMeal} from './Kitchen.jsx'
import {hinglish} from './speech.mjs'
import GenieTalk,{TalkButton} from './GenieTalk.jsx'
import {useInbox,Inbox,AlertBell,Popup} from './Inbox.jsx'
import {VoiceSwitch,stopVoice,playVoice,speakResult} from './Atmosphere.jsx'
import Studio,{Dock,studioNames} from './Studio.jsx'
import {Orders,Tracker,Thinking,Gateway,Summary} from './Delivery.jsx'
import React,{useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {ChefHat,ArrowUp,Mic,ShoppingBag,MapPin,SlidersHorizontal,Clock,Plus,Minus,Check,Star,Sparkles,LogOut,X,Wallet,History,Flame,Utensils,Salad,ArrowRight,Mail} from 'lucide-react'
import Feast from './Feast.jsx'
localStorage.removeItem('token')
async function api(path,data,onWord){
 const r=await fetch(path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(r.status===401)throw Error('Session expired. Reload to sign in.')
 if(!r.ok)throw Error((await r.json()).error)
 if(!onWord)return r.json()
 const reader=r.body.pipeThrough(new TextDecoderStream()).getReader()
 let buf='',msg=''
 while(true){
 const {value,done}=await reader.read()
 if(done)throw Error('Connection interrupted')
 const lines=(buf+value).split('\n')
 buf=lines.pop()
 for(const line of lines){
 const x=JSON.parse(line)
 if(x.result)return x.result
 msg+=x.word+' '
 onWord(msg)
 }
 }
}
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
const stages=['PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY','DELIVERED']
const diets={veg:'Vegetarian',nonveg:'Non-vegetarian',jain:'Jain',eggetarian:'Eggetarian'}
function Brand(){return <a className="brand" href="/" aria-label="Twiggy Genie home" style={{color:"inherit",textDecoration:"none"}}><i><ChefHat/></i>Twiggy <em>Genie</em></a>}
function Fields({opts,p={}}){
 return <div className="fields">
 <label>Full name<input autoComplete="name" name="name" required minLength="2" defaultValue={p.name} placeholder="Your name"/></label>
 <label>Mobile · +91<input name="phone" type="tel" required pattern="[6-9][0-9]{9}" maxLength={10} defaultValue={p.phone} placeholder="10 digits"/></label>
 <label>City<select name="city" defaultValue={p.city}>{opts.cities.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Diet<select name="diet" defaultValue={p.diet}>{Object.entries(diets).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label>Delivery address<input required minLength={3} name="address" defaultValue={p.address} placeholder="House, street, area"/></label>
 <label>Order budget (₹)<input name="budget" type="number" min={1} max={100000} required defaultValue={p.budget??500}/></label>
 <div className="all">Avoid allergens<div className="chips">{opts.allergies.map(x=><label key={x}><input type="checkbox" name="allergens" value={x} defaultChecked={p.allergens?.includes(x)}/>{x.replace('_',' ')}</label>)}</div></div>
 </div>
}
function formData(form){
 const f=new FormData(form)
 return {...Object.fromEntries(f),changeCartLimit:f.has("changeCartLimit"),budget:Number(f.get('budget')),allergens:f.getAll('allergens')}
}
function Auth({opts,act,error,busy,refresh}){
 const [email,setEmail]=useState('')
 const [reg,setReg]=useState(()=>new URLSearchParams(location.search).get('join')==='1'),[req,setReq]=useState(),[left,tick]=useState(0)
 useEffect(()=>{if(left){const t=setTimeout(()=>tick(left-1),1000);return ()=>clearTimeout(t)}},[left])
 const send=data=>act(async()=>{
 const result=await api('/auth/request',data)
 setReq({...result,data});tick(60)
 })
 function submit(e){
 e.preventDefault()
 const data=formData(e.currentTarget)
 if(!req)return send({...data,register:reg})
 act(async()=>{await api('/auth/verify',{id:req.id,code:data.code});await refresh()})
 }
 return <div className="auth"><div className="intro"><Brand/><div><small>YOUR AI FOOD CONCIERGE</small>
 <h1>A little magic<br/>for <em>every bite.</em></h1>
 <p>Tell Genie what you love, what to avoid and how much to spend.</p></div>
 <Feast/></div>
 <article><form onSubmit={submit} key={req?.id||String(reg)}>
 <i><Mail/></i><h2>{req?'Enter your code':reg?'Create your account':'Welcome back'}</h2>
 {req?<><p>{req.local?'Local test code in the server terminal':'We sent a six-digit code to '+req.data.email}. Valid for 5 minutes.</p>
 <input autoFocus aria-label="Code" className="code" name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6} placeholder="000000"/>
 <button type="button" disabled={busy||left>0} onClick={()=>send(req.data)}>Resend {left?'in '+left+'s':''}</button></>:<>
 <p>Verify your email with a one-time code.</p>
 <label>Email address<input name="email" value={email} onChange={e=>setEmail(e.target.value)} type="email" required autoComplete="email" placeholder="you@example.com"/></label>
 {reg&&<Fields opts={opts}/>}</>}
 {error&&<p role="alert">{error}</p>}
 <button disabled={busy} className="primary">{busy?'Please wait…':req?'Verify and continue':'Send code'}<ArrowRight/></button>
 <button type="button" disabled={busy} onClick={()=>act(()=>req?setReq(null):setReg(!reg))}>{req?'Start over':reg?'Already registered? Sign in':'New here? Create account'}</button>
 <small style={{textAlign:"center"}}><a href="/">Home</a> · <a href="/privacy.html">Privacy policy</a> · <a href="/terms.html">Terms</a></small></form></article></div>
}
function App(){
 const [opts,O]=useState(),[user,U]=useState(),[busy,B]=useState(false),[err,E]=useState('')
 const [menu,M]=useState(null),[view,Vw]=useState('home'),[small,collapse]=useState(false),[pair,setPair]=useState([]),[draft,D]=useState(null),[savings,Z]=useState()
 useEffect(()=>{
 if(!user)return
 let alive=true
 Z(null)
 api('/kitchen').then(x=>{if(alive){M(x.items);setPair(a=>a.filter(id=>x.items.some(d=>d.id===id)))}}).catch(e=>E(e.message))
 if(user.basket.total&&!user.groupCart)api('/savings').then(x=>{if(alive)Z(x)}).catch(e=>E(e.message))
 return ()=>{alive=false}
 },[user])
 const inbox=useInbox(api,!!user)
 const [history,H]=useState([]),[text,T]=useState(''),[partial,P]=useState(''),[live,R]=useState([])
 const [method,select]=useState('Demo UPI'),[pending,Q]=useState(''),[tab,sort]=useState('Recommended')
 const [panel,S]=useState(''),[listening,V]=useState(false)
 const [speak,W]=useState(false),[lang,A]=useState(navigator.language.startsWith('hi')?'hi-IN':'en-IN')
 useEffect(()=>{
 if(!user)return
 const url=new URL(location.href),key=url.searchParams.get('party')
 if(!key)return
 sessionStorage.setItem('twiggy.party',key)
 url.searchParams.delete('party')
 window.history.replaceState(null,'',url)
 if(performance.getEntriesByType('navigation')[0]?.type!=='reload')S('party')
 },[user])
 const voiceEnabled=useRef(false)
 useEffect(()=>{window.speechSynthesis?.getVoices?.();return stopVoice},[])
 function toggleVoice(){
 stopVoice()
 voiceEnabled.current=!speak
 W(!speak)
 }
 function read(msg,locale=lang){
 if(!voiceEnabled.current)return
 try{playVoice(msg,locale)}catch{E('Audio unavailable. Your reply is shown below.')}
 }
 const dialog=useRef(),end=useRef(),cart=useRef()
 async function refresh(){
 const u=await api('/me')
 U({...u,offset:(u.serverTime||Date.now())-Date.now()})
 R((await api('/active-orders')).active)
 return u
 }
 useEffect(()=>{api('/options').then(O).catch(e=>E(e.message));refresh().catch(()=>U(null))},[])
 const [delivery,setDelivery]=useState([])
 const signedIn=!!user
 useEffect(()=>{
 if(!signedIn)return
 let stream,timer,current=true
 function fallback(){
 if(timer||!current)return
 timer=setInterval(async()=>{
 try{const data=await api('/active-orders');if(current&&timer)R(data.active)}
 catch(e){if(current)E(e.message)}
 },3000)
 }
 if(window.EventSource){
 stream=new EventSource('/order-events')
 stream.onmessage=e=>{
 if(!current)return
 clearInterval(timer);timer=null
 const data=JSON.parse(e.data)
 R(data.active);setDelivery(data.latest)
 }
 stream.onerror=fallback
 }else fallback()
 return ()=>{current=false;clearInterval(timer);stream?.close()}
 },[signedIn])
 useEffect(()=>{if(panel)dialog.current?.showModal();else dialog.current?.close()},[panel])
 useEffect(()=>{if(history.at(-1)?.browse)document.querySelector('.browse')?.closest('.turn')?.scrollIntoView({block:'start'})
 else if(history.length)end.current?.scrollIntoView({block:'nearest'})},[history])
 async function act(fn){
 if(busy)return
 B(true);E('')
 try{await fn()}catch(e){E(e.message)}finally{B(false);P('')}
 }
 async function pay(){
 act(async()=>{
 const checkout={id:user.preview.confirmation_id,method,again:!!user.preview.asked}
 S('processing')
 try{
 await new Promise(r=>setTimeout(r,1450))
 const result=await api('/chat',{text:'yes',checkout})
 if(result.failed||(!result.order&&!result.again))throw Error(result.message)
 H(h=>[...h,{...result,text:method}])
 S(result.order?'success':'gateway')
 await refresh()
 }catch(e){S('');await refresh();throw e}
 })
 }
 function ask(t,label=t,origin){
 if(menu&&/compare|versus|\bvs\b/i.test(t)){
 const names=t.toLowerCase().replace(/compare|please|[?]/g,'').split(/\b(?:versus|vs|and|aur|with)\b/).map(v=>v.trim()).filter(Boolean)
 const matches=names.map(n=>menu.find(d=>d.name.toLowerCase().includes(n))?.id).filter(Boolean)
 setPair([...new Set(matches)].slice(0,2));T('');open('compare');return
 }
 const meal=parseMeal(t)
 if(meal){T('');D(meal);S('builder');return}
 const from=origin?.getBoundingClientRect()
 const ordinal=t.trim().toLowerCase().match(/^(first|second|third|pehla|dusra|teesra|[1-9])$/)?.[1]
 if(ordinal&&tab!=='Recommended'){
 const recent=history.findLast(h=>h.items||h.order||h.refused)
 const index=Number(ordinal)||({first:1,second:2,third:3,pehla:1,dusra:2,teesra:3}[ordinal])
 const selection=recent?.items?.slice().sort((a,b)=>tab==='Cheapest'?a.price-b.price:tab==='Fastest'?a.eta-b.eta:b.rating-a.rating)[index-1]
 if(selection)t=selection.id
 }

 if(!t.trim())return
 act(async()=>{
 T('')
 Q(t)
 if(/^(yes|हाँ|हां|haan|ha|confirm|place order|yes, place the order)[.!?।]*$/i.test(t.trim())&&user.preview){read(lang==='hi-IN'?'कृपया स्क्रीन पर भुगतान चेक करें।':'Review your demo payment on screen.');S('gateway');return}
 const result=await api('/chat',{text:t,stream:true},P)
 if(result.language)A(result.language)
 read(speakResult(result),result.language)
 if(result.items)sort('Recommended')
 H(h=>[...h,{...result,text:label}])
 const u=await refresh()
 if(result.failed)E(result.message)
 if(from&&result.added&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 const dest=(matchMedia('(max-width:900px)').matches?document.querySelector('.bottomNav button:last-child'):cart.current.querySelector('i')).getBoundingClientRect()
 const chip=document.createElement('i')
 chip.textContent='✓'
 Object.assign(chip.style,{position:'fixed',left:from.left+'px',top:from.top+'px',zIndex:8,background:'#bd4225',color:'white'})
 document.body.append(chip)
 const dx=dest.left-from.left,dy=dest.top-from.top
 await chip.animate([{transform:'scale(1)'},{transform:'translate3d('+dx/2+'px,'+(dy/2-70)+'px,80px) rotate(18deg) scale(1.35)'},{transform:'translate('+dx+'px,'+dy+'px) scale(.6)'}],{duration:460,easing:'ease-in-out'}).finished
 chip.remove()
 }
 S(result.preview?'confirm':'')
 })
 }
 function change(d,delta){
 act(async()=>{
 await api('/api/tools/add_to_cart',{dish_id:d.id,quantity:d.quantity+delta,set:true})
 await refresh()
 })
 }
 async function talkTurn(command,raw,voiceLocale){
 const result=await api('/chat',{text:command,handsFree:true,voiceLocale})
 H(h=>[...h,{...result,text:raw}])
 if(result.language)A(result.language)
 if(result.items)sort('Recommended')
 // The tool response already contains the authoritative basket. Do not hold
 // speech behind /me and /active-orders, or let a late refresh replace a newer turn.
 if(result.cart||result.preview){
  const {items,total,eta}=result.cart||result.preview
  U(u=>u&&({...u,basket:{items,total,eta},cartLimit:result.added?result.cartLimit:u.cartLimit,cart:Object.fromEntries(items.map(i=>[i.id,i.quantity])),preview:result.preview||null}))
 }else U(u=>u?.preview?{...u,preview:null}:u)
 return result
 }
 function voice(){
 const v=new Speech()
 stopVoice();v.lang=lang
 v.onstart=()=>V(true)
 v.onend=()=>V(false)
 v.onresult=e=>{const t=e.results[0][0].transcript;if(speak)ask(t,hinglish(t));else T(hinglish(t))}
 v.onerror=e=>E('Microphone: '+e.error)
 v.start()
 }
 if(!opts||user===undefined)return <main>{err||'Opening Twiggy Genie…'}</main>
 if(!user)return <Auth {...{opts,busy,act,error:err,refresh}}/>
 const p=user.profile,c=user.basket,cap=Math.min(user.cartLimit??p.budget,p.budget)
 const offset=user.offset||0
 const dismiss=()=>{if(!busy){if(['confirm','gateway'].includes(panel))ask('no');else S('')}}
 const open=name=>{if(name==='builder')D(null);E('');S(name)}
 function show(page){H([]);Vw(page);window.scrollTo({top:0,behavior:'smooth'})}
 const close=()=>S('')
 const compare=id=>{
 if(pair.includes(id))return setPair(pair.filter(x=>x!==id))
 const next=[...pair.slice(-1),id];setPair(next)
 if(next.length===2)open('compare')
 }
 function add(d,origin){
 const source=origin?.getBoundingClientRect()
 act(async()=>{
 await api('/api/tools/add_to_cart',{dish_id:d.id,quantity:1})
 await refresh();close()
 if(source&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
 const target=document.querySelector(matchMedia('(max-width:900px)').matches?'.bottomNav button:last-child':'aside .line i')?.getBoundingClientRect()
 if(!target)return
 const chip=document.createElement('i');chip.className='flying';chip.textContent='+1'
 document.body.append(chip)
 const at=(x,y)=>'translate('+x+'px,'+y+'px)'
 chip.animate([{transform:at(source.x,source.y)},{transform:at((source.x+target.x)/2,source.y-80)},{transform:at(target.x,target.y)}],{duration:520}).finished.finally(()=>chip.remove())
 }
 })
 }
 const k={ask,menu,user,busy,act,api,refresh,change,add,compare,pair,setPair,close,savings}
 const Extra=({builder:Builder,compare:Compare,spending:Spending,savings:Savings})[panel]

 function cancelOne(id){
 act(async()=>{await api('/api/tools/cancel_order',{order_id:id});await refresh()})
 }
 const message=err&&<p role="alert">{err}</p>
 return <main className={'kitchen '+(small?'slim':'')}>
 <header><Brand/><button onClick={()=>open('profile')}><MapPin/>{p.city}</button>
 <button onClick={()=>open('history')}><History/>{live.length?"Track orders":"Orders"} {live.length>0&&"("+live.length+")"}</button>
 <AlertBell {...{inbox,open}}/>
 <button onClick={()=>open('profile')}><i>{(p.name||p.city)[0]}</i>Profile</button>
 <button title="Sign out" aria-label="Sign out" onClick={()=>act(async()=>{await api('/auth/logout',{});sessionStorage.removeItem('twiggy.party');location.reload()})}><LogOut/></button></header>
 <festival-pass></festival-pass>
 <div className="layout">
 <Rail {...{open,collapse,small,view,show}} count={pair.length}><Dock open={open} busy={busy}/></Rail>
 <section>
 <div className={'hero '+(history.length||view!=='home'?'compact':'')}><div>
 <small><Sparkles/> YOUR AI KITCHEN</small>
 <h1>{history.length?'Your picks':view==='home'?<>What’s cooking,<br/><em>{p.name?.split(' ')[0]||'foodie'}?</em></>:view==='restaurants'?'Restaurants':view==='stars'?'Saved dishes':'Find a favourite'}</h1>
 <TalkButton disabled={busy||listening} start={()=>{stopVoice();open('talk')}}/>
 </div><Feast query={history.findLast(h=>h.items)?.items?.[0]?.name||''}/></div>
 <div className="tools"><button onClick={()=>open('profile')}><Salad/>{diets[p.diet]}</button><button onClick={()=>open('profile')}><Wallet/>₹{p.budget} budget</button><button onClick={()=>open('profile')}><SlidersHorizontal/>{p.allergens.length} exclusions</button>
 {window.speechSynthesis&&<VoiceSwitch {...{speak,busy,listening}} toggle={toggleVoice}/>}
 {history.length>0&&<button onClick={()=>show('home')}>Clear chat</button>}</div>
 {delivery.length>0&&<div role="status" aria-label="Delivery updates">
 {delivery.filter(o=>live.some(x=>x.order_id===o.order_id)||history.some(h=>h.order?.order_id===o.order_id)).map(o=>
 <button key={o.order_id} onClick={()=>open(live.some(x=>x.order_id===o.order_id)?'tracking':'history')}>
 <ShoppingBag/> #{o.order_id.slice(0,8)} · {({PLACED:'Order received',ACCEPTED:'Kitchen confirmed',PREPARING:'Preparing your meal',OUT_FOR_DELIVERY:'On the way',DELIVERED:'Delivered',CANCELLED:'Cancelled'})[o.status]} <ArrowRight/>
 </button>)}</div>}
 {history.map((h,j)=><div className="turn" key={j}>
 <div className="mine">{h.text}</div>
 <p><Sparkles/> {h.message}</p>
 {h.offer&&j===history.length-1&&<div className="chips"><button disabled={busy} onClick={()=>ask('show alternatives')}>Show alternatives</button><button disabled={busy} onClick={()=>ask('no')}>No thanks</button></div>}
 {h.trace?.length>0&&<small>{h.trace.join(' → ')}</small>}
 {h.items?.length>0&&!history.slice(j+1).some(v=>v.items||v.order||v.refused)&&<><div className="sort">{['Recommended','Cheapest','Fastest','Top rated'].map(x=><button disabled={busy} key={x} aria-pressed={tab===x} onClick={()=>sort(x)}>{x}</button>)}</div><div className={h.browse?'cards browse':'cards'} key={tab}>{[...h.items].sort((a,b)=>tab==='Cheapest'?a.price-b.price:tab==='Fastest'?a.eta-b.eta:tab==='Top rated'?b.rating-a.rating:0).map(d=><Card chat key={d.id} d={d} k={k}/>)}</div></>}</div>)}
 {busy&&!panel&&(partial?<p>{partial}</p>:<Thinking hi={/bhai|dikha|hai|aur|mujhe|andar|chahiye/i.test(pending)}/>)}
 <div ref={end}/>

 <form className="ask" onSubmit={e=>{e.preventDefault();ask(text)}}>
 <input value={text} onChange={e=>T(e.target.value)} placeholder={listening?'Listening…':'Ask Genie for a dish or a budget…'} required/>
 {Speech&&<button aria-label="Dictate" disabled={busy||listening} type="button" onClick={voice}><Mic/></button>}
 <button className="primary" aria-label="Send" disabled={busy}><ArrowUp/></button></form>
 {!history.length&&(view==='restaurants'?<Restaurants key={p.city} k={k}/>:<Shelf key={view} {...{k,view,show}}/>)}
 </section>
 <aside ref={cart}>
 {live.length>0&&<div className="activeList"><b>Live orders · {live.length}</b>
 {live.map(o=><details key={o.order_id} className="trip" open={live[0].order_id===o.order_id}>
 <summary><small>#{o.order_id.slice(0,8)} · ₹{o.total}</small>
 <b>{[...new Set(o.items.map(i=>i.restaurant))].join(' + ')}</b>
 <span>{o.status.replaceAll('_',' ')} · ~{Math.max(1,Math.ceil(o.eta*(60000-Date.now()-offset+o.time)/60000))} min</span>
 <progress max={5} value={stages.indexOf(o.status)+1}/></summary>
 <Tracker order={o} offset={offset}/>
 {['PLACED','ACCEPTED'].includes(o.status)&&<button disabled={busy} onClick={()=>cancelOne(o.order_id)}>Cancel #{o.order_id.slice(0,8)}</button>}
 </details>)}</div>}
 <div className="line"><h2>Your cart</h2><i><ShoppingBag/></i></div>
 <button onClick={()=>open('profile')}><MapPin/>{p.address||p.city}</button>
 {!c.items.length&&<div className="empty"><div className="cloche" tabIndex="0" aria-label="Peek under the lid"><span>🥗</span><b/></div><h3>Ready when you are</h3><p>Choose a dish to start your order.</p></div>}
 {user.groupCart&&<div><b>Group split locked</b><p>Guest shares appear in Balances after checkout.</p>
 <button disabled={busy} onClick={()=>{if(window.confirm('Discard this group cart? No balances will be recorded.'))act(async()=>{await api('/discard-group',{id:user.groupCart});await refresh();H([])})}}>Discard group cart</button></div>}
 {c.items.map(d=><div className="item" key={d.id+':'+d.quantity}><b>{d.name}</b><p>{d.restaurant}</p>
 <div className="line"><div className="step"><button disabled={busy||!!user.groupCart} aria-label="Decrease" onClick={()=>change(d,-1)}><Minus/></button>{d.quantity}<button disabled={busy||!!user.groupCart} aria-label="Increase" onClick={()=>change(d,1)}><Plus/></button></div>
 <b>₹{d.price*d.quantity}</b></div></div>)}
 <div className="line"><span>Subtotal</span><h2>₹{c.total}</h2></div>
 {savings?.swaps.length>0&&<button className="deal" disabled={busy} onClick={()=>open('savings')}><Sparkles/>Save ₹{c.total-savings.total} · Compare swaps</button>}
 <progress value={c.total} max={cap}/><p>₹{cap-c.total} left of ₹{cap} · <button onClick={()=>open('profile')}>Edit budget</button></p>
 <button className="primary" disabled={!c.total||busy} onClick={()=>ask('preview')}>Review order <ArrowRight/></button>
 <p>Simulated delivery · ETA from city centre</p>
 </aside></div>
 <style>{mobileTrackingCSS}</style>
 <TrackButton {...{live,offset,open}}/>
 <nav className="bottomNav"><button onClick={()=>show('home')}><ChefHat/>Home</button><button onClick={()=>show('explore')}><Utensils/>Explore</button><button onClick={()=>open('talk')}><Mic/>Talk</button><button onClick={()=>open('party')}><Salad/>Group</button><button onClick={()=>cart.current.scrollIntoView()}><ShoppingBag/>₹{c.total}</button></nav>
 {!panel&&err&&<div className="toast" onClick={()=>E('')}>{message}</div>}
 <button className="mobile" onClick={()=>cart.current.scrollIntoView()}><ShoppingBag/> ₹{c.total}</button>
 {!panel&&<Popup {...{inbox,open}}/>}
 <dialog className={panel==='talk'?'voiceScreen':panel==='tracking'?'tripSheet':''} aria-labelledby={panel==='tracking'?'trackingTitle':undefined} ref={dialog} onCancel={e=>{e.preventDefault();dismiss()}}>
 <button className="close" aria-label="Close" disabled={busy} onClick={dismiss}><X/></button>
 {['history','balances','success','party'].includes(panel)&&inbox.toast&&<div className="nfInline" role="status"><strong>{inbox.toast.title}</strong><div>{inbox.toast.message}</div></div>}
 {Extra&&<Extra k={k} draft={draft}/>}
 {panel==='talk'&&<GenieTalk basket={c} lang={lang} turn={talkTurn} total={c.total} close={()=>S('')} review={()=>S('confirm')}/>}
 {panel==='notifications'&&<Inbox {...{inbox,open}}/>}
 {studioNames.includes(panel)&&<Studio key={panel} mode={panel} {...{user,api,act,refresh,busy}} close={()=>{S('');H([])}}/>}
 {panel==='profile'&&<form onSubmit={e=>{e.preventDefault();const data=formData(e.target);act(async()=>{await api('/profile',data);await refresh();H([]);S('')})}}>
 <h2>Your preferences</h2><p>Saving resets suggestions and checkout confirmation. Empty your cart to change diet, city or allergies.</p>
 <Fields opts={opts} p={p}/>
 {!!c.total&&<label className="override"><input type="checkbox" name="changeCartLimit"/> Apply new budget to this cart too (replaces ₹{cap} limit)</label>}<button disabled={busy} className="primary">Save changes <Check/></button></form>}
 {panel==='tracking'&&<TrackingSheet {...{live,offset}}/>}
 {panel==='history'&&<Orders {...{user,act,api,refresh,busy,offset}} close={()=>{S('');H([])}}/>}
 {panel==='confirm'&&<><h2>Review your order</h2><p>{p.address} · ~{c.eta} min</p><Summary basket={c}/>
 <CouponPanel {...{busy,api,act,refresh}} preview={user.preview} subtotal={c.total} proceed={()=>S('gateway')}/></>}
 {panel==='gateway'&&user.preview&&<><Receipt bill={user.preview}/><Gateway {...{method,select,busy,pay}} again={!!user.preview?.asked} total={user.preview.total}/></>}
 {['confirm','gateway'].includes(panel)&&<button disabled={busy} onClick={dismiss}>Back to cart</button>}
 {panel==='processing'&&<div role="status" className="processing"><i/><h2>Processing demo payment…</h2><p>No real charge</p></div>}
 {panel==='success'&&<div className="success"><i><Check/></i><h2>Order placed!</h2><Receipt bill={user.orders[0]}/><p>Demo payment successful · ₹{user.orders[0]?.total}</p>
 <button className="primary" disabled={busy} onClick={()=>S(matchMedia('(max-width:900px)').matches?'tracking':'history')}>Track delivery</button></div>}
 {message}</dialog></main>
}
createRoot(document.getElementById('root')).render(<App/>)
