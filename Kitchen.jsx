import React,{useEffect,useState} from 'react'
import {Store,Heart,GitCompareArrows,Plus,Minus,Clock,Star,ChartNoAxesColumn,House,ChefHat,PanelLeft,Sparkles,ArrowUpRight,Search,Wallet,Users} from 'lucide-react'
import {normalize} from './speech.mjs'

export function Photo({d}){
 const i=[/dosa/,/paneer|tikka/,/biryani/,/noodle|manchurian|pao/,/idli|upma/,/vada/,/pav/,/puri|bhel|chaat|dabeli|roll/,/dal |khichdi/,/chole|paratha/,/salad|sprout|bowl/,/fish|crab|prawn/,/jamun|rasmalai|custard|chikki/,/brownie/,/chicken|mutton|rogan/,/rice/].findIndex(r=>r.test(d.name.toLowerCase()))
 const n=i<0?8:i
 return <div className="photo" aria-label="Illustrative food image" role="img"><div style={{backgroundPosition:((n%4)*100/3)+'% '+(Math.floor(n/4)*100/3)+'%'}}/></div>
}
export function Rail({open,collapse,small,view,show,children,count}){
 return <nav className="rail"><button title="Toggle navigation" aria-label="Toggle navigation" onClick={()=>collapse(!small)}><PanelLeft/><span>Menu</span></button>
 {[['home',House,'Home'],['explore',Search,'Explore'],['restaurants',Store,'Restaurants'],['stars',Heart,'Favourites'],['compare',GitCompareArrows,'Compare '+(count||'')],['builder',ChefHat,'Meal builder'],['spending',ChartNoAxesColumn,'Spending']].map(([key,I,title])=><button key={key} title={title} aria-label={title} className={view===key?'selected':''} onClick={()=>['home','explore','restaurants','stars'].includes(key)?show(key):open(key)}><I/><span>{title}</span></button>)}
 <hr/>{children}</nav>
}
export function Card({d,k,chat=false}){
 const {user,busy,compare,pair,refresh,api,act,change,add}=k
 const fav=user.stars?.includes(d.id),line=user.basket.items.find(x=>x.id===d.id)
 return <div className="foodCard">
 <Photo d={d}/><button className="love" disabled={busy} aria-label={'Favourite '+d.name} aria-pressed={!!fav} onClick={()=>act(async()=>{await api('/preferences',{star:d.id});await refresh()})}><Heart fill={fav?'currentColor':'none'}/></button>
 <div className="foodInfo">
 <div className="line"><small className={d.veg_type}>{d.veg_type} · {d.cuisine}</small><b><Star fill="#ffb53b" stroke="none"/> {d.rating}</b></div>
 <h3>{d.name}</h3><p>{d.restaurant} · {d.eta} min</p>
 <details><summary>Spice {d.spice_level}/5 · Allergens</summary><p>Allergens · {d.allergens.join(', ')||'None listed'}</p>{d.why?.slice(1).map(w=><p key={w}>{w}</p>)}</details>
 <div className="line foodPrice"><b>₹{d.price}</b>
 <button title="Compare dishes" aria-label={'Compare '+d.name} aria-pressed={pair.includes(d.id)} onClick={()=>compare(d.id)}><GitCompareArrows/></button>
 {line?<div className="step"><button aria-label="Reduce portion" disabled={busy||!!user.groupCart} onClick={()=>change(line,-1)}><Minus/></button>{line.quantity}<button aria-label="Add portion" disabled={busy||!!user.groupCart} onClick={()=>change(line,1)}><Plus/></button></div>:<button className="addDish" disabled={busy||!!user.groupCart} onClick={e=>chat?k.ask(d.id,d.name,e.currentTarget):add(d,e.currentTarget)}>Add <Plus/></button>}</div>
 </div></div>
}
export function Shelf({k,view,show}){
 const [q,Q]=useState(''),[filter,F]=useState('All'),[limit,L]=useState(9)
 const {menu,user}=k
 if(!menu)return <p role="status">Checking menus…</p>
 const list=menu.filter(d=>(view!=='stars'||user.stars?.includes(d.id))&&(filter==='All'||filter===d.cuisine)&&[d.restaurant,d.name,d.cuisine].join(' ').toLowerCase().includes(q.toLowerCase().trim()))
 const unique=new Set()
 const picks=list.filter(d=>{
 const key=d.name.split(' (')[0]
 if(unique.has(key))return false
 unique.add(key);return true
 })
 const shown=view==='home'?picks.slice(0,6):list.slice(0,limit)
 return <div className="shelf"><div className="line"><h2>{view==='stars'?'Your favourites':view==='home'?'Picked for you':'Explore the menu'}</h2>
 {view==='home'?<button onClick={()=>show('explore')}>See all <ArrowUpRight/></button>:<button onClick={()=>show('home')}>Home</button>}</div>
 {view!=='home'&&<input placeholder="Search dishes, restaurants or cuisines" value={q} onChange={e=>Q(e.target.value)}/>}
 <div className="chipRow">{['All',...new Set(menu.map(d=>d.cuisine))].map(c=><button aria-pressed={c===filter} key={c} onClick={()=>{F(c);L(9)}}>{c}</button>)}</div>
 <div className="catalog">{shown.map(d=><Card key={d.id} d={d} k={k}/>)}</div>
 {!shown.length&&<p>{view==='stars'?'Tap the heart on an available dish to save it.':'No matching dishes. Try another filter or check your profile.'}</p>}
 {view!=='home'&&list.length>limit&&<button onClick={()=>L(limit+12)}>Show more · {list.length-limit} left</button>}
 <p className="fine">Illustrative images · Check listed allergens and confirm ingredients with the restaurant.</p></div>
}
export function parseMeal(t){
 const s=normalize(t.toLowerCase())
 const people=+(s.match(/(\d+)\s*(?:people|log|persons|diners|friends|guests)/)?.[1]||s.match(/(?:meal|dinner|lunch) for (\d+)/)?.[1]||0)
 if(!people)return
 const meat=+(s.match(/(\d+)\s*non[ -]?veg/)?.[1]||0)
 const budget=+(s.match(/(?:₹|under|budget|within|rs\.?)[^\d]{0,6}(\d+)/)?.[1]||s.match(/(\d+)\s*(?:rupees|rupaye|budget|ke andar)/)?.[1]||0)
 return {people,meat,budget,dessert:/dessert|sweet|meetha/.test(s)}
}
export function Builder({k,draft}){
 const {api,act,refresh,busy,user,close}=k
 const available=(user.cartLimit??user.profile.budget)-user.basket.total
 const [form,F]=useState({people:draft?.people||2,meat:draft?.meat||0,budget:draft?.budget||available,dessert:!!draft?.dessert})
 const [plan,P]=useState(null),[note,N]=useState('')
 function update(key,val){F({...form,[key]:val});P(null)}
 const ids=plan?.portions.map(x=>x.pick.id)
 function build(locks=[]){act(async()=>P(await api('/meal',{...form,locks,note:locks.length?'':note})))}
 return <div className="newPanel"><h2>Meal builder</h2><p>One main per person, ranked by your tastes, price and delivery time. Your own restrictions apply to every portion.</p>
 <form onSubmit={e=>{e.preventDefault();build()}}>
 <div className="fields">{[['people','People',8],['meat','Non-veg portions',form.people],['budget','Meal budget (₹)',1000000]].map(([n,label,max])=><label key={n}>{label}<input type="number" min={n==='meat'?0:1} max={max} required value={form[n]||''+form[n]} onChange={e=>update(n,e.target.value===''?'':+e.target.value)}/></label>)}
 <label className="override"><input type="checkbox" checked={form.dessert} onChange={e=>update('dessert',e.target.checked)}/>Add a dessert each</label></div>
 <label>Taste request · optional Gemini ranking<input maxLength="160" value={note} onChange={e=>{N(e.target.value);P(null)}} placeholder="Mild South Indian, something crispy…"/></label>
 <p>Set allergies in Profile. Taste requests influence ranking only.</p>
 <button className="primary" disabled={busy}>Build a meal</button></form>
 {plan&&<><p>{plan.likes?.length?"Gemini favourites · "+plan.likes.join(", "):"Ranked locally by taste, value and delivery time"}</p>{plan.portions.map(({kind,pick,options},i)=><label key={i}>{kind} · Person {i%form.people+1}
 <select disabled={busy} value={pick.id} onChange={e=>build(ids.map((x,j)=>j===i?e.target.value:x))}>{options.map(d=><option key={d.id} value={d.id}>{d.name} · {d.restaurant} · ₹{d.price}</option>)}</select>
 <p>{pick.eta} min · {pick.allergens.join(', ')||'No listed allergens'}</p></label>)}
 <b>₹{plan.total} total · ₹{(plan.total/form.people).toFixed(2)} each on average · ₹{plan.limit-plan.total} left</b>
 <button className="primary" disabled={busy||!!user.groupCart} onClick={()=>act(async()=>{await api('/meal/add',{...form,locks:ids});await refresh();close()})}>Add entire meal</button></>}</div>
}
export function Compare({k}){
 const {menu=[],pair,setPair,add,busy}=k
 const rows=pair.map(id=>menu?.find(d=>d.id===id)).filter(Boolean)
 const best=rows.slice().sort((a,b)=>b.score-a.score)[0]
 return <div className="newPanel"><h2>Compare dishes</h2><p>Choose two options. Your profile filters are already applied.</p>
 {[0,1].map(i=><select key={i} aria-label={'Dish '+(i+1)} value={pair[i]||''} onChange={e=>setPair([pair[0],pair[1]].map((id,j)=>i===j?e.target.value:id).filter(Boolean))}><option value="">Select dish {i+1}</option>{menu?.filter(d=>d.id!==pair[1-i]).map(d=><option key={d.id} value={d.id}>{d.name} · {d.restaurant} · ₹{d.price}</option>)}</select>)}
 <div className="fields">{rows.map(d=><div className="compareBox" key={d.id}><Photo d={d}/><b>{d.name}</b><p>{d.restaurant}</p>
 <strong>₹{d.price}</strong><p>★ {d.rating} · {d.eta} min</p><p>Spice {d.spice_level}/5</p><p>{d.allergens.join(', ')||'No listed allergens'}</p><button disabled={busy} className="primary" onClick={()=>add(d)}>Add to cart</button></div>)}</div>
 {rows.length===2&&<div className="proposal"><b>Genie’s pick · {best.name} at {best.restaurant}</b><p>{best.why.join(' · ')}</p><p>Price difference ₹{Math.abs(rows[0].price-rows[1].price)} · {Math.abs(rows[0].eta-rows[1].eta)} min apart</p></div>}</div>
}
export function Savings({k}){
 const {savings:s,user,api,busy,act,refresh,close}=k
 return <div className="newPanel"><h2>Cart savings</h2><p>Same dish, potentially different size or restaurant. Review each change.</p>
 {s?.swaps.map(({from:a,to:b})=><div className="proposal" key={a.id}><b>{a.quantity} × {a.name}</b><p>{a.restaurant} · ₹{a.price} each · {a.eta} min</p><b>→ {b.name}</b><p>{b.restaurant} · ₹{b.price} each · {b.eta} min · spice {b.spice_level}/5</p><p>{b.allergens.join(', ')||'No listed allergens'}</p></div>)}
 {s?.swaps.length?<><b>₹{user.basket.total} → ₹{s.total} · {user.basket.eta} → {s.eta} min</b><button className="primary" disabled={busy} onClick={()=>act(async()=>{await api('/savings',{stamp:s.stamp});await refresh();close()})}>Apply ₹{user.basket.total-s.total} savings</button></>:<p>No cheaper matching variant found.</p>}
 <button onClick={close}>Keep current cart</button></div>
}
export function Spending({k}){
 const {api,act,refresh,busy,user}=k
 const [data,D]=useState(),[index,I]=useState(5)
 useEffect(()=>{api('/spending').then(D).catch(e=>D({error:e.message}))},[user])
 if(!data||data.error)return <p>{data?.error||'Loading…'}</p>
 const {months,cuisines,goal,top}=data,current=months[5],change=current.amount-months[4].amount
 return <div className="newPanel"><h2>Spending</h2><p>Delivered demo orders · IST · Includes full bills you hosted, before settlements.</p>
 <div className="bars">{months.map((m,i)=><button key={i} aria-pressed={index===i} onClick={()=>I(i)} title={'₹'+m.amount}><span style={{height:4+100*m.amount/Math.max(1,...months.map(x=>x.amount))}}/>{m.month.slice(-2)}</button>)}</div>
 <b>{months[index].month} · ₹{months[index].amount} · {months[index].count} orders · ₹{Math.round(months[index].amount/(months[index].count||1))} avg.</b>
 <div className="proposal">This month · ₹{Math.abs(change)} {change>0?'more':'less'} than last month<p>{top?'Most ordered from '+top:'No delivered orders yet'}</p>{cuisines.map(([c,n])=><div key={c} className="line">{c}<b>₹{n}</b></div>)}</div>
 {goal>0&&<b>₹{Math.abs(goal-current.amount)} {goal>=current.amount?'left in':'over'} your monthly goal</b>}
 <form onSubmit={e=>{e.preventDefault();const goal=+e.target.elements.goal.value;act(async()=>{await api('/preferences',{goal});await refresh()})}}><label>Monthly goal (₹)<input name="goal" type="number" required min="1" defaultValue={goal||''}/></label><button className="primary" disabled={busy}>Save goal</button></form></div>
}
