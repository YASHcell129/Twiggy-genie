import {Climate,atmosphereCSS} from './Atmosphere.jsx'
import React,{useState,useEffect} from 'react'
import Balances from './Balances.jsx'
import {ArrowLeftRight,Gift,Users,ShieldCheck,Wallet,Sun,Copy,Plus,Minus} from 'lucide-react'
const tabs={plan:['Meal planner',Wallet],discover:['For you',Sun],surprise:['Mystery box',Gift],party:['Group table',Users],balances:['Balances',ArrowLeftRight],shield:['Safety shield',ShieldCheck]}
export const studioNames=Object.keys(tabs)
export function Dock({open,busy}){
 return <nav className="dock" aria-label="Genie features"><style>{css+atmosphereCSS}</style>{studioNames.map(k=>{
 const [label,Icon]=tabs[k]
 return <button aria-label={label} title={label} disabled={busy} key={k} onClick={()=>open(k)}><Icon/>{label}</button>
 })}</nav>
}
function Group({api,act,busy,refresh,close}){
 const [g,G]=useState(null),[filter,F]=useState(''),[copied,C]=useState(false)
 const key=sessionStorage.getItem('twiggy.party')
 function go(action,dish,extra={}){
 act(async()=>{
 const r=await api('/party',{action,live:true,...extra,key:g?.key||key||undefined,dish,version:g?.version})
 G(r);C(false)
 sessionStorage.setItem('twiggy.party',r.key)
 if(action==='finish'){await refresh();close()}
 })
 }
 useEffect(()=>{
 if(!g||g.closed||busy)return
 let active=true
 const timer=setInterval(async()=>{
 try{
 const r=await api('/party',{action:'read',key:g.key})
 if(active)G(old=>({...old,...r}))
 }catch{if(active){clearInterval(timer);G(null)}}
 },1800)
 return ()=>{active=false;clearInterval(timer)}
 },[g?.key,g?.closed,busy])
 if(!g)return <><p>Invite up to seven people in your city. Anyone with the link can sign in and join for 24 hours. Your name, dish choices, votes and seat limit are visible to the table.</p>
 {key&&<button className="primary" disabled={busy} onClick={()=>go('join')}>Open saved table</button>}
 <button disabled={busy} onClick={()=>go('create')}>Start a new table</button></>
 const me=g.seats.find(s=>s.mine)
 const link=location.origin+'/?party='+g.key
 return <><b>{g.city} · {g.seats.length}/8 seats</b>
 {!g.closed&&<><input aria-label="Invite link" readOnly value={link} onFocus={e=>e.target.select()}/>
 <button onClick={()=>act(async()=>{await navigator.clipboard.writeText(link);C(true)})}><Copy/>{copied?'Copied':'Copy invite link'}</button></>}
 <p>Split by items · The host pays the demo total. Track your share in Balances after checkout.</p>
 {!g.closed&&<div className="room">
 <div className="line"><b>● Live table</b><span>{g.seats.filter(s=>s.ready).length} ready</span></div>
 {g.activity?.slice(0,3).map((a,i)=><p key={i}>{a.text}</p>)}
 <form onSubmit={e=>{e.preventDefault();go('limit',undefined,{limit:Number(e.target.elements.limit.value)})}}><label>My spending limit (₹)<input name="limit" type="number" required min="1" defaultValue={me.limit}/></label><button disabled={busy}>Save limit</button></form>
 <label>Vote for a restaurant<select value={me.vote||''} onChange={e=>go('vote',undefined,{restaurant:e.target.value})} disabled={busy}><option value="" disabled>Choose a restaurant</option>{[...new Set(g.choices.map(d=>d.restaurant))].map(r=><option key={r}>{r}</option>)}</select></label>
 <button className="primary" disabled={busy} onClick={()=>go('resolve')}>Find a meal for everyone</button>
 <p>Checks each seat against its profile, the host’s restrictions and both budgets. Votes influence ranking. Each person accepts their own suggestion.</p></div>}
 {g.seats.map(s=><div className="tile" key={s.seat}><div className="line"><b>{s.name}{s.seat===0&&s.name!=='Host'?' · Host':''}{s.mine?' (you)':''}</b><b>₹{s.total}</b></div>
 <small><i>{s.name[0]}</i>{s.ready?'Ready':'Choosing'} {s.limit&&' · Limit ₹'+s.limit} {s.vote&&' · Vote: '+s.vote}</small>
 {s.suggestion&&!g.closed&&<div className="proposal"><b>{s.suggestion.name} · ₹{s.suggestion.price}</b><p>{s.suggestion.restaurant} · {s.suggestion.allergens.join(', ')||'No listed allergens'}</p>
 {s.mine&&<button disabled={busy} onClick={()=>go('accept',s.suggestion.id)}>{s.items.length?'Replace my items':'Accept suggestion'}</button>}</div>}
 {s.items.map((d,i)=><div className="line" key={i}>{d.name} · ₹{d.price}{s.mine&&!g.closed&&<button aria-label={'Remove '+d.name} disabled={busy} onClick={()=>go('remove',d.id)}><Minus/></button>}</div>)}</div>)}
 <b>Table total ₹{g.total} / ₹{g.cap}</b>
 {g.closed?<p>Basket transferred to the host for review. Check Balances once the host places the order.</p>:<>
 <button disabled={busy} onClick={()=>go('ready')}>{me.ready?'Edit my choices':'I’m ready'}</button>
 {g.isHost&&<button className="primary" disabled={!g.total||busy||(g.live&&!g.seats.every(s=>s.ready))} onClick={()=>go('finish')}>Close table & move to my cart</button>}
 <p>Options match your profile and the host’s. Each person should check their own portion.</p>
 <input placeholder="Find a dish…" value={filter} onChange={e=>F(e.target.value)}/>
 <div className="foodlist">{g.choices.filter(d=>d.name.toLowerCase().includes(filter.trim().toLowerCase())).map(d=><button className="line" disabled={busy} key={d.id} onClick={()=>go('add',d.id)}><span>{d.name} · ₹{d.price}<small>{d.restaurant} · {d.allergens.join(', ')||'No listed allergens'}</small></span><Plus/></button>)}</div></>}
 </>
}
export default function Studio(props){
 const {mode,user,api,refresh,act,busy,close}=props
 const {profile:p,basket:c}=user
 const left=Math.floor(Math.min(p.budget,user.cartLimit??Infinity)-c.total)
 const [budget,B]=useState(left),[people,N]=useState(2),[result,R]=useState(),[loading,L]=useState(false)
 const m=result?.memory
 const [audit,setAudit]=useState()
 useEffect(()=>{if(mode==='shield')act(async()=>setAudit(await api('/shield')))},[])
 function load(toggle=false){
 act(async()=>{
 L(true);R(null)
 try{
 if(toggle){await api('/memory',{enabled:m.off});await refresh()}
 const r=await api('/picks',{mode,budget:Number(budget),people:Number(people)})
 R(r)
 }finally{L(false)}
 })
 }
 useEffect(()=>{if(mode==='discover'&&left>0)load()},[])
 function card(items,total,label){
 return <div className="tile" key={label}><div className="line"><b>{label}</b><b>₹{total}</b></div>
 {items.map(d=><div key={d.id}><strong>{d.name} · ₹{d.price}</strong><small>{d.restaurant} · {d.allergens.join(', ')||'No listed allergens'}</small>
 <p>{d.why.join(' · ')}</p></div>)}
 <button disabled={busy} onClick={()=>act(async()=>{await api('/add-picks',{ids:items.map(d=>d.id),limit:result.limit});await refresh();close()})}><Plus/> Add to cart · ₹{result.limit-total} left in plan</button></div>
 }
 return <div className="studio"><h2>{tabs[mode][0]}</h2>
 {mode==='balances'?<Balances {...props}/>:mode==='party'?<Group {...props}/>:mode==='shield'?<>
  {audit&&<div className="tile"><b>{audit.eligible} eligible dishes in {p.city}</b><p>Excluded at the first failed check</p>
 {Object.entries({closed:'Closed',allergens:'Allergens',diet:'Diet',budget:'Above profile budget'}).map(([k,name])=><div className="line" key={k}><span>{name}</span><strong>{audit[k]}</strong></div>)}</div>}
 <div className="tile"><b>Cart check · {c.items.length} dishes</b><p>{p.diet} · Excluding {p.allergens.join(', ')||'nothing'} · ₹{left} remaining</p>
 {c.items.map(d=><p key={d.id}>✓ {d.name} · {d.veg_type} · Listed or inferred allergens: {d.allergens.join(', ')||'none'}</p>)}</div>
 <p>Genie checks diet, known allergens, city, restaurant availability and total again at checkout. Restaurant descriptions are excluded from the agent’s input.</p>
 <b>{user.preview?.expires>Date.now()+user.offset?'Review active':'New review required'} · {c.total>2000?'Double confirmation':'Standard confirmation'}</b>
 <p>Menu data can be incomplete. For allergies, confirm ingredients and cross-contact with the restaurant.</p></>:left<1?<p>No budget left. Edit your profile or remove a dish.</p>:<>
 {mode==='surprise'&&<div className={'scene '+(result?'opened':'')} aria-hidden="true"><div className="present">{[0,90,180,270].map(a=><span key={a} style={{transform:'rotateY('+a+'deg) translateZ(38px)'}}>✦</span>)}<div/></div></div>}
 <form onSubmit={e=>{e.preventDefault();load()}}>
 {mode==='plan'&&<><p>One distinct dish per person. Compare the highest combined recommendation score with the cheapest combination.</p>
 <label>People (1–8)<input type="number" min="1" max="8" required value={people} onChange={e=>{N(e.target.value);R(null)}}/></label></>}
 <label>Spending limit · ₹{left} available<input type="number" min="1" max={left} required value={budget} onChange={e=>{B(e.target.value);R(null)}}/></label>
 <button disabled={busy} className="primary">{loading?'Checking the menu…':mode==='plan'?'Build my meal':mode==='surprise'?'Reveal a surprise':'Refresh picks'}</button></form>
 {result&&<><Climate city={p.city} period={result.period} w={result.w}/>
 <div className="tile"><b>Taste memory</b><p>{m.off?'Personalization paused':m.count?m.count+' delivered orders · '+m.cuisine+' · spice '+m.spice+'/5 · Last meal: '+m.usual:'Your delivered meals will shape future picks.'}</p>
 <button disabled={busy} onClick={()=>load(true)}>{m.off?'Resume':'Pause'} memory</button></div>
 {mode==='plan'?result.plans.length?result.plans.map(x=>card(x.items,x.total,x.label)):<p>No combination fits. Try fewer people or increase the limit.</p>:result.picks.length?result.picks.map((d,i)=>card([d],d.price,mode==='surprise'?'Your surprise':'Pick '+(i+1))):<p>No matches within this budget.</p>}</>}
 </>}
 </div>
}
const css=`
.dock{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 22px}
.dock button,.studio .tile button{background:#ffe6d3;color:#98341d;font-size:13px;padding:10px 12px}
.dock button:first-child{background:#49281d;color:white}
.dock button:hover,.studio .tile button:hover{background:#bb4224;color:white}
.studio{display:grid;gap:14px;grid-template-columns:minmax(0,1fr)}
.studio h2{padding-right:30px}
.studio .tile{display:grid;gap:9px;background:#fff8f1;border:1px solid var(--edge);border-radius:18px;padding:16px}
.studio .tile p{margin:3px 0;font-size:14px}
.studio small{display:block;color:#855440}
.studio .foodlist{max-height:240px;overflow:auto}
.studio .foodlist button{width:100%;text-align:left;border-bottom:1px solid var(--edge)}
.scene{height:144px;display:grid;place-items:center;perspective:540px;background:radial-gradient(ellipse at center,#ffd7ac,transparent 71%)}
.present{width:76px;height:76px;transform-style:preserve-3d;transform:rotateX(-22deg) rotateY(35deg);animation:twirl 8s linear infinite}
.present span,.present div{position:absolute;inset:0;background:linear-gradient(90deg,#df532c,#ff9662 41%,#ffdb86 41% 59%,#bf391d 59%,#ff8056);display:grid;place-items:center;color:white;font-size:33px;border-radius:4px}
.present div{transform:translateY(-38px) rotateX(90deg);transition:.65s;background:linear-gradient(#ffe4aa 43%,#e15b33 43% 57%,#ffe4aa 57%)}
.opened .present div{transform:translateY(-62px) rotateX(40deg)}
@keyframes twirl{to{transform:rotateX(-22deg) rotateY(395deg)}}
@media(prefers-reduced-motion:reduce){.present{animation:none}}
`
