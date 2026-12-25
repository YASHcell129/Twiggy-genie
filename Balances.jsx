import React,{useState,useEffect,useRef} from 'react'
import {ArrowDownLeft,ArrowUpRight,CheckCircle,RefreshCw} from 'lucide-react'
const money=n=>'₹'+n.toLocaleString('en-IN')
const date=n=>new Date(n).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'})
function Entry({entry:e,name,send,busy}){
 const [editing,set]=useState(false)
 const action=(verb,amount)=>send({id:e.id,revision:e.revision,action:verb,amount})
 return <div className="debt">
 <small>{e.refund?'Refund':'Order'} #{e.order} · {date(e.at)}</small>
 <div className="line"><strong>{e.cancelled?'Cancelled':!e.remaining?'Settled':e.outgoing?'You owe':'Owes you'}</strong><b>{money(e.remaining)}</b></div>
 <details><summary>Original share {money(e.total)} · {money(e.paid)} confirmed</summary>
 {!e.refund&&e.items.reduce((s,d)=>s+d.price,0)>e.total&&<p>Shared coupon savings · ₹{e.items.reduce((s,d)=>s+d.price,0)-e.total}</p>}
 {e.items.map((d,i)=><div className="line" key={i}><span>{d.name}</span>{money(d.price)}</div>)}
 {e.events.map((v,i)=><p key={i}>{v.action} · {money(v.amount)}<small>{date(v.at)}</small></p>)}
 {e.cancelled&&e.paid>0&&<p>Confirmed payments now appear as a separate refund.</p>}
 </details>
 {e.pending>0?<div className="report">
 <b>{money(e.pending)} · {e.outgoing?'Awaiting confirmation':'Payment reported'}</b>
 {e.outgoing?<button disabled={busy} onClick={()=>action('withdraw')}>Withdraw report</button>:<>
 <p>Check that you received the money from {name}.</p>
 <button disabled={busy} onClick={()=>action('accept')}>Confirm receipt of {money(e.pending)}</button>
 <button disabled={busy} onClick={()=>action('reject')}>Not received</button></>}
 </div>:e.remaining>0&&e.outgoing?editing?<form onSubmit={ev=>{ev.preventDefault();action('report',Number(ev.currentTarget.elements.amount.value))}}>
 <label>Amount already paid to {name} (₹)<input name="amount" type="number" min="1" max={e.remaining} step="1" defaultValue={e.remaining} required/></label>
 <div className="line"><button disabled={busy}>Report payment</button><button type="button" onClick={()=>set(false)}>Back</button></div>
 </form>:<button disabled={busy} onClick={()=>set(true)}>Settle up <ArrowUpRight/></button>:null}
 </div>
}
export default function Balances({api,act,busy}){
 const [data,D]=useState(),[history,H]=useState(false),[error,E]=useState('')
 const seq=useRef(0),writing=useRef(false)
 async function sync(){
 if(writing.current)return
 const n=++seq.current
 try{const d=await api('/balances');if(n===seq.current){D(d);E('')}}
 catch(e){if(n===seq.current)E(e.message)}
 }
 useEffect(()=>{sync();const t=setInterval(sync,5000);return ()=>{seq.current++;clearInterval(t)}},[])
 function send(body){
 act(async()=>{
 writing.current=true;seq.current++
 try{D(await api('/balances',body));E('')}
 finally{writing.current=false;sync()}
 })
 }
 if(!data)return <p>{error||'Checking balances…'}</p>
 const people=data.people.map(p=>({...p,entries:p.entries.filter(e=>history?!e.remaining:e.remaining>0)})).filter(p=>p.entries.length)
 return <div className="ledger">
 <style>{styles}</style>
 <div className="duo"><div><ArrowUpRight/> You owe<strong>{money(data.owe)}</strong></div><div><ArrowDownLeft/> Owed to you<strong>{money(data.due)}</strong></div></div>
 <p>Pay outside Twiggy, then report it here. Balances change when the recipient confirms. No money moves in this demo.</p>
 <div className="line"><button aria-pressed={!history} onClick={()=>H(false)}>Outstanding</button><button aria-pressed={history} onClick={()=>H(true)}>History</button><button aria-label="Refresh balances" onClick={sync}><RefreshCw/></button></div>
 {error&&<p role="alert">{error}</p>}
 {!people.length&&<div className="tile"><CheckCircle/>{history?'No settled or cancelled shares yet.':'All clear. New shares appear when a host places a group order.'}</div>}
 {people.map(p=><div className="tile" key={p.entries[0].id}>
 <div className="line"><strong>{p.name}</strong>{!history&&<span>Net {p.due-p.owe>=0?'+':'−'}{money(Math.abs(p.due-p.owe))}</span>}</div>
 {p.entries.map(e=><Entry key={e.id+':'+e.revision} entry={e} name={p.name} send={send} busy={busy}/>)}
 </div>)}
 </div>
}
const styles=`
.ledger{display:grid;gap:14px;grid-template-columns:minmax(0,1fr);overflow-wrap:anywhere}
.ledger .duo{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.ledger .duo div{background:#ffe5d7;color:#9b361c;padding:15px;border-radius:18px;font-size:13px}
.ledger .duo div+div{background:#e2f3e9;color:#20634c}
.ledger .duo svg{vertical-align:middle;width:17px}
.ledger .duo strong{display:block;font-size:clamp(21px,5vw,28px)}
.ledger p,.ledger details{font-size:13px}
.ledger summary{cursor:pointer;color:#785446}
.ledger button[aria-pressed=true]{background:#48271e;color:white}
.ledger .debt{border-top:1px solid #f1d8c9;padding:12px 0 0;display:grid;gap:9px}
.ledger .report{background:white;border-radius:12px;padding:12px;display:grid;gap:8px}
.ledger .line{flex-wrap:wrap}
.ledger form{gap:9px}
`
