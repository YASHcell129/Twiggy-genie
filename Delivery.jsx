import React,{useEffect,useState} from 'react'
import {ReceiptText,Check,ChefHat,Bike,Home,MapPin,CookingPot,Search,Wallet,CreditCard,ShieldCheck,ArrowRight,RotateCcw} from 'lucide-react'
const steps=['PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY','DELIVERED']
const labels=['Order received','Kitchen confirmed','Preparing your meal','On the way','Delivered']
const icons=[ReceiptText,ChefHat,CookingPot,Bike,Home]
export function Thinking({hi}){
 return <div className="thinking" role="status"><div><Search/></div><b>{hi?'Genie options check kar raha hai':'Genie is checking your options'}</b><span>● ● ●</span></div>
}
export function Summary({basket}){
 return [...new Set(basket.items.map(d=>d.restaurant_id))].map(id=>{
 const list=basket.items.filter(d=>d.restaurant_id===id)
 return <div key={id} className="group"><small>{list[0].restaurant}</small>{list.map(d=><div className="line" key={d.id}><span>{d.quantity} × {d.name}</span><b>₹{d.price*d.quantity}</b></div>)}</div>
 })
}
export function Tracker({order,offset=0}){
 const [now,set]=useState(Date.now())
 useEffect(()=>{const t=setInterval(()=>set(Date.now()),1000);return ()=>clearInterval(t)},[])
 const elapsed=Math.max(0,(now+offset-order.time)/1000)
 const index=Math.min(4,Math.floor(elapsed/15))
 const Icon=icons[index]
 return <div className="tracker">
 <small>SIMULATED DELIVERY · #{order.order_id.slice(0,8).toUpperCase()}</small>
 {!order.cancelled?<><div className={'scene step'+index} key={index}>
 <Icon/>{index===2&&<span>〰</span>}{index===3&&<Home/>}{index===4&&<Check/>}</div>
 <div className="line"><h3>{labels[index]}</h3>{index<4&&<b>~{Math.ceil(order.eta*(60-elapsed)/60)} min</b>}</div>
 <div className="timeline">{steps.map((x,i)=><div title={labels[i]} className={index>=i?'done':''} key={x}/>)}</div>
 <p>{index<4?'Fast demo · '+Math.ceil(60-elapsed)+'s until delivery':'Enjoy your meal!'}</p>
 <div className="partner"><i><Bike/></i><div><b>{order.rider||'Genie rider'}</b><p>Simulated delivery partner</p></div></div></>:<h3>Cancelled</h3>}
 {order.destination&&<p><MapPin/> {order.destination}</p>}
 <Summary basket={order}/>
 <div className="line"><p>{order.method||'Demo order'} · {order.cancelled?'Cancelled':'Simulated'}</p><b>₹{order.total}</b></div>
 </div>
}
export function Gateway({method,select,total,pay,busy,again}){
 return <div className="gateway"><small><ShieldCheck/> TWIGGY PAY · DEMO</small>
 <h2>{again?'Confirm high total':'Choose payment'}</h2>
 <p>Simulation only. No money will be transferred.</p>
 {['Demo UPI','Demo card'].map((x,i)=><button key={x} disabled={again||busy} aria-pressed={method===x} onClick={()=>select(x)}>{i?<CreditCard/>:<Wallet/>}{x}{method===x&&<Check/>}</button>)}
 {again&&<b>Above ₹2,000. Confirm this total once more.</b>}
 <button disabled={busy} className="primary" onClick={pay}>{again?'Confirm again':'Pay in demo'} · ₹{total}<ArrowRight/></button></div>
}
export function Orders({user,act,api,refresh,close,busy,offset}){
 return <><h2>Your orders</h2>{!user.orders.length&&<p>No orders yet.</p>}
 {user.orders.map((o,j)=><details key={o.order_id} open={j===0||(!o.cancelled&&Date.now()+offset-o.time<60000)}><summary>{new Date(o.time).toLocaleString()} · ₹{o.total}</summary>
 <Tracker order={o} offset={offset}/>
 <button disabled={busy} onClick={()=>act(async()=>{await api('/reorder',{order_id:o.order_id});await refresh();close()})}><RotateCcw/> Add this order to empty cart</button></details>)}</>
}
