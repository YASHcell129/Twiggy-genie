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
function Brand(){return <div className="brand"><i><ChefHat/></i>Twiggy <em>Genie</em></div>}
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
 const [reg,setReg]=useState(false),[req,setReq]=useState(),[left,tick]=useState(0)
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
 <label>Email address<input name="email" type="email" required autoComplete="email" placeholder="you@example.com"/></label>
 {reg&&<Fields opts={opts}/>}</>}
 {error&&<p role="alert">{error}</p>}
 <button disabled={busy} className="primary">{busy?'Please wait…':req?'Verify and continue':'Send code'}<ArrowRight/></button>
 <button type="button" disabled={busy} onClick={()=>act(()=>req?setReq(null):setReg(!reg))}>{req?'Start over':reg?'Already registered? Sign in':'New here? Create account'}</button>
 </form></article></div>
}
function App(){
 const [opts,O]=useState(),[user,U]=useState(),[busy,B]=useState(false),[err,E]=useState('')
 const [history,H]=useState([]),[text,T]=useState(''),[partial,P]=useState(''),[order,R]=useState()
 const [panel,S]=useState(''),[listening,V]=useState(false)
 const dialog=useRef(),end=useRef(),cart=useRef()
 async function refresh(){
 const u=await api('/me')
 U(u)
 if(u.orders.length)R(await api('/api/tools/track_order',{}))
 return u
 }
 useEffect(()=>{api('/options').then(O).catch(e=>E(e.message));refresh().catch(()=>U(null))},[])
 useEffect(()=>{
 if(!order||['CANCELLED','DELIVERED'].includes(order.status))return
 const id=setInterval(()=>api('/api/tools/track_order',{order_id:order.order_id}).then(R).catch(e=>E(e.message)),3000)
 return ()=>clearInterval(id)
 },[order?.order_id,order?.status])
 useEffect(()=>{if(panel)dialog.current?.showModal();else dialog.current?.close()},[panel])
 useEffect(()=>{if(history.length)end.current?.scrollIntoView({block:'nearest'})},[history])
 async function act(fn){
 if(busy)return
 B(true);E('')
 try{await fn()}catch(e){E(e.message)}finally{B(false);P('')}
 }
 function ask(t,label=t,origin){
 const from=origin?.getBoundingClientRect()

 if(!t.trim())return
 act(async()=>{
 T('')
 const result=await api('/chat',{text:t,stream:true},P)
 H(h=>[...h,{...result,text:label}])
 const u=await refresh()
 if(result.failed)E(result.message)
 if(from&&u.preview&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 const dest=cart.current.querySelector('i').getBoundingClientRect()
 const chip=document.createElement('i')
 chip.textContent='✓'
 Object.assign(chip.style,{position:'fixed',left:from.left+'px',top:from.top+'px',zIndex:8,background:'#bd4225',color:'white'})
 document.body.append(chip)
 const dx=dest.left-from.left,dy=dest.top-from.top
 await chip.animate([{transform:'scale(1)'},{transform:'translate3d('+dx/2+'px,'+(dy/2-70)+'px,80px) rotate(18deg) scale(1.35)'},{transform:'translate('+dx+'px,'+dy+'px) scale(.6)'}],{duration:460,easing:'ease-in-out'}).finished
 chip.remove()
 }
 S(u.preview?'confirm':'')
 })
 }
 function change(d,delta){
 act(async()=>{
 await api('/api/tools/add_to_cart',{dish_id:d.id,quantity:d.quantity+delta,set:true})
 await refresh()
 })
 }
 function voice(){
 const v=new Speech()
 v.lang='en-IN'
 v.onstart=()=>V(true)
 v.onend=()=>V(false)
 v.onresult=e=>T(e.results[0][0].transcript)
 v.onerror=e=>E('Microphone: '+e.error)
 v.start()
 }
 if(!opts||user===undefined)return <main>{err||'Opening Twiggy Genie…'}</main>
 if(!user)return <Auth {...{opts,busy,act,error:err,refresh}}/>
 const p=user.profile,c=user.basket,cap=Math.min(user.cartLimit??p.budget,p.budget)
 const open=name=>{E('');S(name)}
 const live=order&&!['DELIVERED','CANCELLED'].includes(order.status)
 const message=err&&<p role="alert">{err}</p>
 return <main>
 <header><Brand/><button onClick={()=>open('profile')}><MapPin/>{p.city}</button>
 <button onClick={()=>open('history')}><History/>Orders</button>
 <button onClick={()=>open('profile')}><i>{(p.name||p.city)[0]}</i>Profile</button>
 <button title="Sign out" aria-label="Sign out" onClick={()=>act(async()=>{await api('/auth/logout',{});location.reload()})}><LogOut/></button></header>
 <div className="layout">
 <section>
 <div className={'hero '+(history.length?'compact':'')}><div>
 <small><Sparkles/> GENIE KITCHEN</small>
 <h1>{history.length?'Your picks':<>What’s cooking,<br/><em>{p.name?.split(' ')[0]||'foodie'}?</em></>}</h1>
 {!history.length&&<p>Pick a craving. I’ll check your diet, budget and delivery time.</p>}
 </div><Feast/></div>
 <div className="tools"><button onClick={()=>open('profile')}><Salad/>{diets[p.diet]}</button><button onClick={()=>open('profile')}><Wallet/>₹{p.budget} budget</button><button onClick={()=>open('profile')}><SlidersHorizontal/>{p.allergens.length} exclusions</button></div>
 {!history.length&&<><h3>What sounds good?</h3><div className="ideas">{[['Dosa under 300','South Indian',Utensils],['Spicy veg','Something hot',Flame],['Paneer','A comfort classic',Salad]].map(([t,sub,Icon])=><button key={t} disabled={busy} onClick={()=>ask(t)}><i><Icon/></i><b>{t}</b><p>{sub}</p></button>)}</div></>}
 {history.map((h,j)=><div className="turn" key={j}>
 <div className="mine">{h.text}</div>
 <p><Sparkles/> {h.message}</p>
 {h.trace?.length>0&&<small>{h.trace.join(' → ')}</small>}
 {j===history.length-1&&<div className="cards">{h.items?.map(d=><button key={d.id} disabled={busy} onClick={e=>ask(d.id,d.name,e.currentTarget)}>
 <small>{d.cuisine} · {d.veg_type}</small><h3>{d.name}</h3>
 <p>{d.restaurant}</p><div className="line"><Star/> {d.rating} <Clock/> ~{d.eta} min</div>
 <p>Spice {d.spice_level}/5 · {d.allergens.join(', ')||'No listed allergens'}</p>
 <div className="line"><b>₹{d.price}</b><i><Plus/></i></div></button>)}</div>}</div>)}
 {busy&&<p>{partial||'Checking…'}</p>}
 <div ref={end}/>
 <form className="ask" onSubmit={e=>{e.preventDefault();ask(text)}}>
 <input value={text} onChange={e=>T(e.target.value)} placeholder={listening?'Listening…':'Ask Genie for a dish or a budget…'} required/>
 {Speech&&<button aria-label="Dictate" type="button" onClick={voice}><Mic/></button>}
 <button className="primary" aria-label="Send" disabled={busy}><ArrowUp/></button></form>
 </section>
 <aside ref={cart}><div className="line"><h2>Your cart</h2><i><ShoppingBag/></i></div>
 <button onClick={()=>open('profile')}><MapPin/>{p.address||p.city}</button>
 {!c.items.length&&<div className="empty"><div className="cloche" tabIndex="0" aria-label="Peek under the lid"><span>🥗</span><b/></div><h3>Ready when you are</h3><p>Choose a dish to start your order.</p></div>}
 {c.items.map(d=><div className="item" key={d.id+':'+d.quantity}><b>{d.name}</b><p>{d.restaurant}</p>
 <div className="line"><div className="step"><button disabled={busy} aria-label="Decrease" onClick={()=>change(d,-1)}><Minus/></button>{d.quantity}<button disabled={busy} aria-label="Increase" onClick={()=>change(d,1)}><Plus/></button></div>
 <b>₹{d.price*d.quantity}</b></div></div>)}
 <div className="line"><span>Order total</span><h2>₹{c.total}</h2></div>
 <progress value={c.total} max={cap}/><p>₹{cap-c.total} left of ₹{cap} · <button onClick={()=>open('profile')}>Edit budget</button></p>
 <button className="primary" disabled={!c.total||busy} onClick={()=>ask('preview')}>Review order <ArrowRight/></button>
 <p>Simulated delivery · ETA from city centre</p>
 {live&&<div className="live"><b>{order.status.replaceAll('_',' ')}</b><progress max={5} value={stages.indexOf(order.status)+1}/>
 {['PLACED','ACCEPTED'].includes(order.status)&&<button disabled={busy} onClick={()=>ask('cancel')}>Cancel order</button>}</div>}
 </aside></div>
 {!panel&&err&&<div className="toast" onClick={()=>E('')}>{message}</div>}
 <button className="mobile" onClick={()=>cart.current.scrollIntoView()}><ShoppingBag/> ₹{c.total}</button>
 <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)panel==="confirm"?ask("no"):S('')}}>
 <button className="close" aria-label="Close" disabled={busy} onClick={()=>panel==="confirm"?ask("no"):S('')}><X/></button>
 {panel==='profile'&&<form onSubmit={e=>{e.preventDefault();const data=formData(e.target);act(async()=>{await api('/profile',data);await refresh();H([]);S('')})}}>
 <h2>Your preferences</h2><p>Saving resets suggestions and checkout confirmation. Empty your cart to change diet, city or allergies.</p>
 <Fields opts={opts} p={p}/>
 {!!c.total&&<label className="override"><input type="checkbox" name="changeCartLimit"/> Apply new budget to this cart too (replaces ₹{cap} limit)</label>}<button disabled={busy} className="primary">Save changes <Check/></button></form>}
 {panel==='history'&&<><h2>Past orders</h2>{!user.orders.length&&<p>No orders yet.</p>}{user.orders.map(o=><div className="item" key={o.order_id}><small>{new Date(o.time).toLocaleString()}</small><p>{o.items.map(d=>d.quantity+' × '+d.name).join(', ')}</p><b>₹{o.total} · {o.cancelled?'Cancelled':o.order_id===order?.order_id?order.status.replaceAll('_',' '):'Ordered'}</b></div>)}</>}
 {panel==='confirm'&&<><h2>{user.preview?.asked?'Confirm high total':'Review your order'}</h2><p>{p.address} · ~{c.eta} min</p>
 {c.items.map(d=><div key={d.id} className="item">{d.quantity} × {d.name} · ₹{d.price*d.quantity}</div>)}
 <p>Simulated order · No payment</p>
 <button className="primary" disabled={busy} onClick={()=>ask('yes')}>{user.preview?.asked?'Confirm again':'Place order'} · ₹{c.total}</button>
 <button disabled={busy} onClick={()=>ask('no')}>Back to cart</button></>}
 {message}</dialog></main>
}
createRoot(document.getElementById('root')).render(<App/>)
