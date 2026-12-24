import React,{useState,useEffect,useRef} from 'react'
import {Bike,ChefHat,ChevronRight,PackageCheck,ReceiptText} from 'lucide-react'
import {Tracker} from './Delivery.jsx'

function phase(order,now){
 const seconds=Math.max(0,(now-order.time)/1000)
 if(seconds>=45)return [Bike,'On the way']
 if(seconds>=40)return [PackageCheck,'Packed']
 if(seconds>=30)return [ChefHat,'Preparing']
 if(seconds>=15)return [ChefHat,'Accepted']
 return [ReceiptText,'Placed']
}

// The existing active-orders poll remains the single network source.
export function TrackButton({live,offset,open}){
 const [clock,tick]=useState(Date.now)
 useEffect(()=>{
 if(!live.length)return
 tick(Date.now())
 const id=setInterval(()=>tick(Date.now()),1000)
 return ()=>clearInterval(id)
 },[live.length])
 const now=clock+offset
 const orders=live.filter(o=>!o.cancelled&&now-o.time<60000)
 const order=orders[0]
 if(!order)return null
 const [Icon,label]=phase(order,now)
 const count=orders.length
 const progress=Math.max(4,Math.min(100,(now-order.time)/600))
 const minutes=Math.max(1,Math.ceil(order.eta*(60000-now+order.time)/60000))
 return <button className="trackFloat" onClick={()=>open('tracking')} aria-haspopup="dialog" aria-label={count>1?'Track '+count+' orders':'Track order'}>
 <i><Icon/></i><span><strong>{count>1?'Track '+count+' orders':'Track order'}</strong>
 <small>{label} · ~{minutes} min</small></span><ChevronRight/>
 <span className="tripMeter" style={{width:progress+'%'}}/></button>
}

export function TrackingSheet({live,offset}){
 const [id,select]=useState(()=>live[0]?.order_id)
 const order=live.find(o=>o.order_id===id)||live[0]
 const content=useRef()
 useEffect(()=>{if(content.current)content.current.scrollTop=0},[order?.order_id])
 return <>
 <h2 id="trackingTitle">Live orders · {live.length}</h2>
 {live.length>1&&<div className="trackTabs" aria-label="Active orders">{live.map(o=>
 <button key={o.order_id} aria-pressed={order===o} onClick={()=>select(o.order_id)}>
 <strong>{o.items[0].restaurant}{new Set(o.items.map(d=>d.restaurant_id)).size>1?' + more':''}</strong>
 <small>#{o.order_id.slice(0,6)} · ₹{o.total}</small></button>)}</div>}
 <div className="tripBody" ref={content}>
 {order?<Tracker key={order.order_id} order={order} offset={offset}/>:<p role="status">No active deliveries. See Orders for completed trips.</p>}
 </div></>
}

export const mobileTrackingCSS=`
.trackFloat{display:none}
@media(max-width:900px){
 .kitchen .trackFloat{display:flex;position:fixed;z-index:7;bottom:calc(70px + env(safe-area-inset-bottom));right:calc(12px + env(safe-area-inset-right));padding:8px 10px 10px 8px;background:#47251c;color:#fff9f2;border-radius:18px;box-shadow:0 6px 20px #52220b40;overflow:hidden;text-align:left;gap:9px;transform:none}
 .trackFloat i{width:36px;height:36px;background:#ffd4ad;color:#8a3115;border-radius:12px}
 .trackFloat strong{display:block;font-size:14px;line-height:1.35}
 .trackFloat small{color:#ffdfc6;font-size:12px;line-height:1.45;font-weight:500}
 .trackFloat .tripMeter{position:absolute;bottom:0;left:0;background:#ff9964;height:4px;transition:width 1s linear}
 .kitchen:has(.trackFloat){padding-bottom:calc(150px + env(safe-area-inset-bottom))}
 .kitchen:has(.trackFloat) section .ask{position:sticky;bottom:calc(134px + env(safe-area-inset-bottom))}
 body:has(dialog.tripSheet[open]){overflow:hidden}
}
dialog.tripSheet[open]{display:flex;flex-direction:column;overflow:hidden;padding:0;max-height:89dvh}
.tripSheet .close{position:absolute;right:12px;top:11px;width:44px;height:44px;background:#fff0e4}
.tripSheet h2{margin:0;padding:18px 64px 14px 18px;font-size:23px}
.trackTabs{display:flex;gap:8px;overflow-x:auto;padding:0 16px 12px;flex:none}
.trackTabs button{display:grid;gap:2px;text-align:left;flex:none;justify-content:start;max-width:175px;background:#fff6ee;border:1px solid #efddce;padding:8px 12px}
.trackTabs strong{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:14px}
.trackTabs [aria-pressed=true]{border-color:var(--red);color:#923016;background:#ffead8}
.tripBody{overflow:auto;overscroll-behavior:contain;padding:14px 17px calc(12px + env(safe-area-inset-bottom));border-top:1px solid #efddce;overflow-wrap:anywhere}
.tripBody .tracker h3{font-size:16px;margin:8px 0}
.tripBody .tracker p{margin:7px 0}
@media(max-width:900px){
 dialog.tripSheet[open]{position:fixed;inset:auto 0 0;margin:0 auto;width:100%;max-width:560px;border-radius:26px 26px 0 0;border:0}
}
@media(prefers-reduced-motion:no-preference){
 .trackFloat{animation:trackIn .28s ease-out}
 dialog.tripSheet[open]{animation:trackIn .25s ease-out}
 @keyframes trackIn{from{translate:0 24px;opacity:0}to{translate:0 0;opacity:1}}
}
`
