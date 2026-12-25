import {splitCharge} from './offers.mjs'
import {settlement} from './notifications.mjs'
import {randomUUID} from 'node:crypto'
import {z} from 'zod'
export function initLedger(db){
 db.exec(`CREATE TABLE IF NOT EXISTS shared_carts(host TEXT PRIMARY KEY, cart_id TEXT UNIQUE, shares TEXT);
 CREATE TABLE IF NOT EXISTS shares(id TEXT PRIMARY KEY, order_id TEXT, debtor TEXT, creditor TEXT, body TEXT);
 CREATE INDEX IF NOT EXISTS shares_by_debtor ON shares(debtor);
 CREATE INDEX IF NOT EXISTS shares_by_creditor ON shares(creditor);
 CREATE INDEX IF NOT EXISTS shares_by_order ON shares(order_id);`)
}
export function atomic(db,fn){
 db.exec('BEGIN IMMEDIATE')
 try{const result=fn();db.exec('COMMIT');return result}
 catch(e){db.exec('ROLLBACK');throw e}
}
export function stageGroup(db,host,g){
 const parts=g.members.slice(1).filter(m=>m.items.length)
 if(!parts.length)return null
 const key=randomUUID()
 db.prepare('INSERT INTO shared_carts VALUES(?,?,?)').run(host,key,JSON.stringify(parts))
 return key
}
function insert(db,order,from,to,total,items,refund=false){
 const body={total,items,refund,at:Date.now(),paid:0,pending:0,revision:0,events:[]}
 db.prepare('INSERT INTO shares VALUES(?,?,?,?,?)').run(randomUUID(),order,from,to,JSON.stringify(body))
}
export function book(db,host,key,order){
 if(!key)return
 const row=db.prepare('SELECT shares FROM shared_carts WHERE host=? AND cart_id=?').get(host,key)
 if(!row)throw Error('Group basket unavailable')
 const charge=splitCharge(order)
  const left=new Map(order.items.map(i=>[i.id,i.quantity]))
 for(const m of JSON.parse(row.shares)){
 let total=0
 for(const d of m.items){
 if(!left.get(d.id)||order.items.find(i=>i.id===d.id).price!==d.price)throw Error('Group basket changed')
 left.set(d.id,left.get(d.id)-1);total+=d.price
 }
 if(total)insert(db,order.order_id,m.uid,host,charge(total),m.items)
 }
 db.prepare('DELETE FROM shared_carts WHERE host=?').run(host)
}
function update(db,id,d,action,amount){
 d.events.unshift({action,amount,at:Date.now()})
 d.revision++
 db.prepare('UPDATE shares SET body=? WHERE id=?').run(JSON.stringify(d),id)
}
export function voidOrder(db,order){
 for(const row of db.prepare('SELECT * FROM shares WHERE order_id=?').all(order)){
 const d=JSON.parse(row.body)
 if(d.cancelled||d.refund)continue
 d.cancelled=true
 if(d.paid)insert(db,order,row.creditor,row.debtor,d.paid,[],true)
 d.pending=0;update(db,row.id,d,'Order cancelled',d.total)
 }
}
const request=z.object({id:z.string().uuid(),revision:z.number().int(),action:z.enum(['report','withdraw','accept','reject']),amount:z.number().int().positive().optional()})
export function installLedger(app,db,state,save){
 function list(uid){
 const people=new Map()
 let owe=0,due=0
 for(const row of db.prepare('SELECT * FROM shares WHERE debtor=? OR creditor=? ORDER BY rowid DESC').all(uid,uid)){
 const outgoing=uid===row.debtor,other=outgoing?row.creditor:row.debtor
 if(!people.has(other))people.set(other,{name:state(other).profile.name||'Table member',owe:0,due:0,entries:[]})
 const p=people.get(other),d=JSON.parse(row.body)
 const remaining=d.cancelled?0:d.total-d.paid
 if(outgoing){p.owe+=remaining;owe+=remaining}else{p.due+=remaining;due+=remaining}
 p.entries.push({...d,id:row.id,order:row.order_id.slice(0,8),remaining,outgoing})
 }
 return {owe,due,people:[...people.values()].sort((a,b)=>b.owe+b.due-a.owe-a.due)}
 }
 app.get('/balances',(req,res)=>res.json(list(req.uid)))
 app.post('/balances',(req,res)=>{
 const uid=req.uid,{id,revision,action,amount}=request.parse(req.body)
 atomic(db,()=>{
 const row=db.prepare('SELECT * FROM shares WHERE id=? AND (debtor=? OR creditor=?)').get(id,uid,uid)
 if(!row||((action==='report'||action==='withdraw')!==(row.debtor===uid)))throw Error('Action unavailable')
 const d=JSON.parse(row.body)
 if(d.cancelled||revision!==d.revision||d.paid>=d.total)throw Error('Balance changed. Check your latest balance.')
 if(action==='report'){
 if(d.pending||!amount||amount>d.total-d.paid)throw Error('Check payment amount')
 d.pending=amount;update(db,id,d,'Payment reported',amount)
 }else{
 const value=d.pending
 if(!value)throw Error('No pending payment')
 if(action==='accept')d.paid+=value
 d.pending=0
 update(db,id,d,{accept:'Receipt confirmed',reject:'Payment declined',withdraw:'Report withdrawn'}[action],value)
 }
 settlement(db,state,row,d,action)
 })
 res.json(list(uid))
 })
 app.post('/discard-group',(req,res)=>{
 atomic(db,()=>{
 const s=state(req.uid)
 if(!s.groupCart||s.groupCart!==req.body.id)throw Error('Cart changed. Refresh first.')
 db.prepare('DELETE FROM shared_carts WHERE host=?').run(req.uid)
 delete s.groupCart;delete s.cartLimit;s.cart={};s.preview=null;save(req.uid,s)
 })
 res.json({ok:true})
 })
}
