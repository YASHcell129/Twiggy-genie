import {z} from 'zod'
export function initNotifications(db){
 db.exec(`CREATE TABLE IF NOT EXISTS notices(
 id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, oid TEXT NOT NULL,
 due INTEGER NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, message TEXT NOT NULL,
 seen INTEGER NOT NULL DEFAULT 0);
 CREATE INDEX IF NOT EXISTS notice_feed ON notices(uid,due DESC,id DESC);
 CREATE INDEX IF NOT EXISTS notice_order ON notices(oid,due);`)
}
function emit(db,uid,oid,due,kind,title,message){
 db.prepare('INSERT INTO notices(uid,oid,due,kind,title,message) VALUES(?,?,?,?,?,?)').run(uid,oid,due,kind,title,message)
}
function participants(db,host,order){
 return new Set([host,...db.prepare('SELECT debtor FROM shares WHERE order_id=? AND creditor=?').all(order,host).map(x=>x.debtor)])
}
// All times follow the same simulator clock as commerce.status. Packing is a
// milestone inside PREPARING so external MCP clients retain the original contract.
export function scheduleOrder(db,host,o){
 const restaurants=[...new Set(o.items.map(d=>d.restaurant))].join(' + ')
 const rider=o.rider||'Your rider'
 const stages=[
 [0,'placed','Order placed',restaurants+' · Your order is in.'],
 [15,'accepted','Kitchen confirmed','Your order was accepted. '+rider+' is your delivery partner.'],
 [30,'preparing','Cooking now','The kitchen is preparing your meal.'],
 [40,'packed','Packed and ready','Your meal is packed and ready for pickup.'],
 [45,'riding','Out for delivery',rider+' is on the way with your food.'],
 [60,'delivered','Your meal is here!',rider+' has delivered your order. Enjoy every bite!']
 ]
 for(const uid of participants(db,host,o.order_id)){
 for(const [seconds,kind,title,message] of stages)emit(db,uid,o.order_id,o.time+seconds*1000,kind,title,message)
 }
}
export function cancelNotices(db,host,oid){
 const now=Date.now()
 db.prepare('DELETE FROM notices WHERE oid=? AND due>?').run(oid,now)
 for(const uid of participants(db,host,oid))emit(db,uid,oid,now,'cancelled','Order cancelled','Delivery stopped. Any confirmed shares are listed as refunds in Balances.')
}
export function settlement(db,state,row,d,action){
 const from=state(row.debtor).profile.name||'Your group member',to=state(row.creditor).profile.name||'Your group member'
 const {amount,at}=d.events[0]
 const sum='₹'+amount.toLocaleString('en-IN')
 const left=d.total-d.paid
 const end=left?' ₹'+left+' still outstanding.':' This share is settled.'
 const [title,payer,recipient]={
 report:['Awaiting confirmation','You reported paying '+sum+' to '+to+'. Waiting for confirmation.',from+' reported paying you '+sum+'. Check receipt in Balances.'],
 accept:[left?'Partial payment confirmed':'Settled up','You paid '+to+' '+sum+'.'+end,'You received '+sum+' from '+from+'.'+end],
 reject:['Payment not confirmed',to+' marked '+sum+' as not received. Your balance is unchanged.','You marked '+from+'’s '+sum+' payment as not received.'],
 withdraw:['Payment report withdrawn','You withdrew the '+sum+' report for '+to+'.',from+' withdrew the '+sum+' payment report.']
 }[action]
 for(const [uid,msg] of [[row.debtor,payer],[row.creditor,recipient]])emit(db,uid,row.order_id,at,'payment',title,msg)
}
export function installNotifications(app,db){
 function feed(uid){
 const now=Date.now()
 const items=db.prepare('SELECT id,substr(oid,1,8) AS ref,due,kind,title,message,seen FROM notices WHERE uid=? AND due<=? ORDER BY due DESC,id DESC LIMIT 100').all(uid,now)
 const unread=db.prepare('SELECT count(*) AS n FROM notices WHERE uid=? AND seen=0 AND due<=?').get(uid,now).n
 return {items,unread,now}
 }
 app.get('/notifications',(req,res)=>res.json(feed(req.uid)))
 app.post('/notifications/read',(req,res)=>{
 const {id,through}=z.union([z.object({id:z.number().int().positive()}).strict(),z.object({through:z.number().int().positive()}).strict()]).parse(req.body)
 if(id)db.prepare('UPDATE notices SET seen=1 WHERE uid=? AND id=? AND due<=?').run(req.uid,id,Date.now())
 else db.prepare('UPDATE notices SET seen=1 WHERE uid=? AND due<=?').run(req.uid,Math.min(through,Date.now()))
 res.json(feed(req.uid))
 })
}
