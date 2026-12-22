import React,{useState,useEffect,useRef} from 'react'
import {Bell,CheckCheck,ChefHat,CookingPot,PackageCheck,Bike,PartyPopper,Wallet,ReceiptText,CircleX,X} from 'lucide-react'
const icons={placed:ReceiptText,accepted:ChefHat,preparing:CookingPot,packed:PackageCheck,riding:Bike,delivered:PartyPopper,payment:Wallet,cancelled:CircleX}
export function useInbox(api,enabled){
 const [feed,set]=useState(),[toast,T]=useState(null),[error,E]=useState(false)
 const previous=useRef(),seq=useRef(0)
 async function sync(body){
 const n=++seq.current
 try{
 const fresh=await api(body?'/notifications/read':'/notifications',body)
 if(n!==seq.current)return
 const arrived=fresh.items.filter(x=>!x.seen&&previous.current&&!previous.current.has(x.id))
 if(arrived.length)T(arrived.find(x=>x.kind==='delivered')||arrived[0])
 else T(old=>old&&fresh.items.some(x=>x.id===old.id&&!x.seen)?old:null)
 previous.current=new Set(fresh.items.map(x=>x.id))
 set(fresh);E(false)
 }catch{if(n===seq.current)E(true)}
 }
 useEffect(()=>{
 if(!enabled)return
 let active=true,timer
 async function poll(){await sync();if(active)timer=setTimeout(poll,2200)}
 poll()
 return ()=>{active=false;seq.current++;clearTimeout(timer)}
 },[enabled])
 useEffect(()=>{if(toast){const id=setTimeout(()=>T(null),6000);return ()=>clearTimeout(id)}},[toast])
 return {feed,toast,error,sync,hide:()=>T(null)}
}
export function AlertBell({inbox,open}){
 const count=inbox.feed?.unread||0
 return <><style>{css}</style><button type="button" className="tgBell" aria-label={'Notifications, '+count+' unread'} title="Notifications" onClick={()=>{inbox.hide();open('notifications');inbox.sync()}}>
 <Bell key={count}/>{count>0&&<span>{count>99?'99+':count}</span>}</button></>
}
function Notice({item}){
 const Icon=icons[item.kind]||Bell
 return <><span className="nfIcon"><Icon/></span><span className="nfText"><strong>{item.title}</strong><span>{item.message}</span>
 <small>#{item.ref} · {new Date(item.due).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}</small></span></>
}
export function Popup({inbox,open}){
 const n=inbox.toast
 if(!n)return null
 return <div key={n.id} className={'nfPopup nf-'+n.kind} role="status">
 <button className="nfRow" onClick={()=>{inbox.hide();open('notifications')}}><Notice item={n}/></button>
 <button aria-label="Dismiss alert" onClick={inbox.hide}><X/></button></div>
}
export function Inbox({inbox,open}){
 const [tab,set]=useState('All')
 const {feed,error,sync}=inbox
 const rows=(feed?.items||[]).filter(x=>tab==='All'||(tab==='Payments')===(x.kind==='payment'))
 return <div className="nfInbox">
 <h2>Notifications</h2>
 <div className="line"><span>{feed?feed.unread+' unread':'Checking for updates…'}</span>
 <button disabled={!feed?.unread} onClick={()=>sync({through:feed.now})}><CheckCheck/>Mark all read</button></div>
 <div className="nfTabs">{['All','Orders','Payments'].map(k=><button key={k} aria-pressed={tab===k} onClick={()=>set(k)}>{k}</button>)}</div>
 {error&&<p role="alert">Couldn’t refresh. Retrying…</p>}
 {feed&&!rows.length&&<p className="nfEmpty"><Bell/> No updates here yet.</p>}
 {rows.map(n=><button key={n.id} className={'nfRow nf-'+n.kind} data-unread={!n.seen} onClick={()=>sync({id:n.id})} title={n.seen?'Read':'Mark as read'}><Notice item={n}/>{!n.seen&&<span className="nfDot"/>}</button>)}
 {tab==='Payments'&&<button className="primary" onClick={()=>open('balances')}>Open balances</button>}
 {feed?.items.length===100&&<small>Showing the latest 100 notifications</small>}
 </div>
}
const css=`
.nfInline{padding:12px;margin:0 28px 15px 0;background:#174f40;color:#fff5db;border-radius:16px;font-size:14px;animation:nfAppear .35s ease-out}
header .tgBell{background:#ffeadb;color:#a83717;position:relative;border-radius:50%;height:39px;width:39px;flex:none}
.tgBell span{position:absolute;right:-7px;top:-6px;min-width:21px;padding:1px 4px;color:white;background:#b73818;border:2px solid white;border-radius:14px;font-size:11px}
.tgBell svg{animation:nfSwing .6s ease}
.nfInbox{display:grid;gap:10px;grid-template-columns:minmax(0,1fr)}
.nfInbox .line{font-size:13px;color:#a33718;flex-wrap:wrap}
.nfTabs{display:flex;gap:5px;background:#fff3ea;border-radius:18px;padding:5px}
.nfTabs button{flex:1;font-size:13px}
.nfTabs [aria-pressed=true]{background:#49281e;color:white}
.nfInbox .nfRow,.nfPopup .nfRow{display:flex;width:100%;align-items:flex-start;justify-content:flex-start;gap:12px;text-align:left;font-weight:400;font-size:14px;padding:14px;border:1px solid #eee1d9;border-radius:18px}
.nfRow[data-unread=true]{background:#fff6ec;border-color:#f6caaa}
.nfIcon{display:grid;place-items:center;flex-shrink:0;border-radius:14px;width:38px;height:38px;background:#ffdfc6;color:#ac3518}
.nf-payment .nfIcon{color:#13604d;background:#dcf4e9}
.nfText{display:grid;gap:4px;overflow-wrap:anywhere;min-width:0}
.nfText small{font-size:11px;letter-spacing:0;color:#815b50}
.nfDot{background:#cd4019;border-radius:100%;flex:none;width:8px;height:8px;margin:7px 0 0 auto}
.nfPopup{display:flex;align-items:flex-start;position:fixed;top:16px;right:16px;width:min(390px,calc(100vw - 32px));background:white;color:#39231d;z-index:50;border-radius:20px;box-shadow:0 12px 44px #43251838;animation:nfAppear .35s ease-out}
.nfPopup .nfRow{border:0;background:none}
.nfPopup>button:last-child{margin:7px 6px 0 0}
.nfInbox .nf-delivered,.nfPopup.nf-delivered{background:radial-gradient(circle at 90% 0%,#347b69,transparent 48%),#164e41;color:#fffaf0;border-color:#236753}
.nf-delivered .nfIcon{background:#ffd482;color:#773613;animation:nfSwing .8s ease-in-out 2}
.nf-delivered small{color:#c6eddf}
.nf-delivered .nfDot{background:#ffcf79}
.nfEmpty{padding:32px 8px;text-align:center}
@keyframes nfSwing{25%{transform:rotate(-20deg)}65%{transform:rotate(18deg)}}
@keyframes nfAppear{from{transform:translateY(-18px);opacity:0}}
`
