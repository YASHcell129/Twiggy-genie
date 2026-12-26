import React,{useState,useRef,useEffect} from 'react'
import {ArrowLeft,ArrowUpRight,Clock,Star,MapPin,ChevronDown,Search} from 'lucide-react'
import {Card,Photo} from './Kitchen.jsx'

const Rating=({value})=><span className="rScore" aria-label={'Overall rating '+value+' out of 5'}><Star size={14} fill="currentColor"/>{value.toFixed(1)}</span>
const matches=(s,q)=>s.toLowerCase().includes(q.trim().toLowerCase())
export default function Restaurants({k}){
 const home=k.user.profile.city
 const [city,cityTo]=useState(home),[q,search]=useState(''),[sort,order]=useState('Recommended')
 const [store,select]=useState(null),[term,find]=useState(''),[only,available]=useState(false)
 const [rows,set]=useState(null),[error,fail]=useState(''),[attempt,retry]=useState(0)
 const root=useRef(null),last=useRef(null)
 useEffect(()=>{
  let active=true
  fail('')
  k.api('/directory'+(store?'/'+store.id:'')).then(data=>{if(active)set(data)}).catch(e=>{if(active)fail(e.message)})
  return ()=>{active=false}
 },[store,attempt,k.api])
 useEffect(()=>{
  if(!rows||!last.current)return
  const el=store?root.current:document.getElementById('store-'+last.current)
  el?.focus({preventScroll:true})
  el?.scrollIntoView({block:store?'start':'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 },[rows,store])
 function visit(r){
  if(r)last.current=r.id
  set(null);find('');available(false);select(r)
 }
 const eligible=new Map((k.menu||[]).map(d=>[d.id,d]))
 const blocked=store&&(store.city!==home?'Outside your city':!store.is_open?'Closed now':'')
 const list=(rows||[]).filter(x=>store?matches(x.name,term)&&(!only||eligible.has(x.id)):
  (!city||x.city===city)&&matches([x.name,x.cuisine,x.city].join(' '),q)&&(sort!=='Open now'||x.is_open))
 if(!store)list.sort((a,b)=>sort==='Top rated'?b.rating-a.rating:sort==='Lowest price'?a.from-b.from:
  Number(b.city===home)-Number(a.city===home)||Number(b.is_open)-Number(a.is_open)||b.rating-a.rating)
 else list.sort((a,b)=>Number(eligible.has(b.id))-Number(eligible.has(a.id)))
 return <div className="shelf places" ref={root} tabIndex={-1}>
 <style>{styles}</style>
 {store&&<><button className="rBack" onClick={()=>visit(null)}><ArrowLeft/> All restaurants</button>
 <div className="rHead"><div><small>{store.city} · {store.cuisine}</small><h2>{store.name}</h2>
 <span><Clock size={15}/> {store.open_hours} · {store.is_open?'Open now':'Closed'}</span></div><Rating value={store.rating}/></div>
 {blocked&&<p>{blocked} · Browse only</p>}</>}
 {error?<p role="alert">{error} <button onClick={()=>retry(attempt+1)}>Retry</button></p>:!rows?<p role="status">Loading {store?'menu':'restaurants'}…</p>:<>
 {!store?<><div className="rToolbar">
 <div className="rTitle"><h2>Restaurants</h2><span role="status" aria-label="Matching restaurants">{list.length}</span></div>
 <div className="rCity"><MapPin/><select aria-label="City" value={city} onChange={e=>cityTo(e.target.value)}><option value="">All cities</option>
 {[...new Set(rows.map(r=>r.city))].map(c=><option key={c}>{c}</option>)}</select><ChevronDown/></div>
 <div className="rSearch"><Search/><input type="search" aria-label="Search restaurants" placeholder="Search restaurants or cuisines" value={q} onChange={e=>search(e.target.value)}/></div></div>
 <div className="chipRow">{['Recommended','Top rated','Open now','Lowest price'].map(t=><button key={t} aria-pressed={t===sort} onClick={()=>order(t)}>{t}</button>)}</div>
 {city!==home&&<p className="fine">Delivery in {home} · Other cities are browse only</p>}
 <div className="catalog" key={city+sort}>{list.map((r,i)=><button key={r.id} id={'store-'+r.id} className="rTile" style={{'--i':Math.min(i,8)}} onClick={()=>visit(r)}>
 <Photo d={{name:r.cover}}/><Rating value={r.rating}/>
 <span className="rBody"><small>{r.city} · {r.cuisine}</small><strong>{r.name}</strong>
 <span>{r.count} dishes · From ₹{r.from}</span>
 <span className="rFoot"><b>{r.is_open?'Open now':'Closed'}</b>View menu <ArrowUpRight size={16}/></span></span>
 </button>)}</div></>:<>
 <input type="search" aria-label="Search menu" placeholder="Search this menu" value={term} onChange={e=>find(e.target.value)}/>
 <div className="chipRow"><button aria-pressed={!only} onClick={()=>available(false)}>Full menu · {rows.length}</button>
 {!blocked&&<button aria-pressed={only} onClick={()=>available(true)}>Available for you · {rows.filter(d=>eligible.has(d.id)).length}</button>}</div>
 <div className="catalog">{list.map(d=>!blocked&&eligible.has(d.id)?<Card d={eligible.get(d.id)} k={k} key={d.id}/>:
 <div key={d.id} className="foodCard"><Photo d={d}/><div className="foodInfo"><small>{d.veg_type} · ★ {d.rating}</small><h3>{d.name}</h3>
 <p>₹{d.price} · Spice {d.spice_level}/5</p><details><summary>Listed allergens</summary>{d.allergens.join(', ')||'None listed'}</details>
 <p>{blocked||(!k.menu?'Checking availability…':d.price>k.user.profile.budget?'Above budget':'Unavailable for your profile')}</p></div></div>)}</div>
 <p className="fine">Illustrative photos · Confirm ingredients with the restaurant.</p></>}
 {!list.length&&<p>No matches. Try another search or filter.</p>}</>}
 </div>
}
const styles=`
.places{scroll-margin-top:20px;outline:none}
.places{container-type:inline-size}
.rToolbar,.rTitle,.rCity,.rSearch{display:flex;align-items:center}
.rToolbar{gap:14px;flex-wrap:wrap}
.rTitle{gap:12px;margin-right:auto}
.places .rTitle h2{font-size:clamp(25px,4cqw,34px);line-height:1.15;margin:0;white-space:nowrap}
.rTitle span{background:#ffe6d4;color:#9e3518;font:700 13px system-ui;padding:5px 9px;border-radius:25px}
.rCity,.rSearch{position:relative;min-width:0}
.rCity{flex:0 0 auto}
.rSearch{flex:0 1 310px}
.rToolbar svg{position:absolute;left:13px;width:17px;height:17px;color:#b43c19;pointer-events:none}
.rCity svg:last-child{left:auto;right:11px;width:15px}
.places .rCity select,.places .rSearch input{box-sizing:border-box;margin:0;height:42px;border-radius:22px;font-size:14px;transition:border-color .2s,box-shadow .2s}
.places .rCity select{appearance:none;width:auto;max-width:none;padding:0 32px 0 36px;color:#963513;background:#fff1e6;border:1px solid #f2d3bd;cursor:pointer;font-weight:600}
.places .rSearch input{padding:0 14px 0 39px;width:100%}
.rToolbar select:hover,.rToolbar input:hover{border-color:#e29672;box-shadow:0 3px 10px #8b39100c}
.rToolbar+.chipRow{padding:16px 0 20px}
@container(max-width:740px){.rSearch{flex:1 0 100%}.rToolbar{gap:10px}.places .rSearch input{font-size:16px}}
@container(max-width:350px){.rTitle span{display:none}.places .rTitle h2{font-size:22px}.places .rCity select{font-size:13px;padding-left:29px;padding-right:25px}.rCity svg{left:8px}}
.places .rBack{background:#fff;color:#9b361e;border:1px solid #eed6c7;border-radius:24px;padding:10px 14px;font:inherit}
.places .rTile{display:block;position:relative;min-width:0;overflow:hidden;background:white;color:#3b211b;text-align:left;padding:0;border:1px solid #eddacf;border-radius:22px;box-shadow:0 6px 20px #78311009;transition:transform .25s,box-shadow .25s}
.rTile .photo{width:100%;aspect-ratio:1.9}
.rScore,.rHead span,.rFoot{display:flex;align-items:center;gap:5px}
.rScore{background:#146645;color:white;padding:6px 10px;border-radius:12px;font:bold 14px system-ui}
.rTile .rScore{position:absolute;right:12px;top:12px}
.rBody{display:grid;padding:16px;gap:7px;font:14px system-ui}
.rBody strong{font-size:19px;line-height:1.2}
.rBody small,.rHead small{color:#98432a;font-weight:600}
.rFoot{border-top:1px solid #f6e6dc;padding-top:12px;margin-top:6px;color:#af3b1a;font-weight:600;font-size:13px}
.rFoot b{margin-right:auto;color:#655046;font-weight:500}
.rHead{display:flex;align-items:center;justify-content:space-between;gap:10px;background:linear-gradient(110deg,#ffe3cc,#ffca9f);padding:24px;border-radius:24px;margin-top:16px}
.rHead h2{margin:7px 0}
@media(prefers-reduced-motion:no-preference){
.places .rTile,.places .rHead,.places .foodCard{animation:storeIn .38s ease-out backwards;animation-delay:calc(var(--i,0)*42ms)}
.places .rTile:hover{transform:translateY(-5px);box-shadow:0 12px 26px #87371824}
.rTile:hover .photo>div{transform:translateY(-50%) scale(1.08)}
.rTile:hover .rFoot svg{transform:translate(2px,-2px)}
@keyframes storeIn{from{opacity:0;transform:translateY(14px) scale(.98)}}
}
@media(max-width:620px){.places .catalog{grid-template-columns:1fr}.places .rTile .photo{aspect-ratio:2.6}}
`
