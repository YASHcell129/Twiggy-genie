import {stageGroup,installLedger} from './ledger.mjs'
import {db,state,run,save} from './commerce.mjs'
import {randomUUID} from 'node:crypto'
import {z} from 'zod'
db.exec('CREATE TABLE IF NOT EXISTS parties(id TEXT PRIMARY KEY, expires INTEGER, body TEXT)')
const ensure=(ok,msg)=>{if(!ok)throw Error(msg)}
const input=z.object({action:z.enum(['create','join','read','add','remove','finish']),key:z.string().uuid().optional(),dish:z.string().max(24).optional()})
export function installGroup(app){
 installLedger(app,db,state,save)
 app.post('/party',(req,res)=>{
 const {action,key,dish}=input.parse(req.body)
 const uid=req.uid,now=Date.now()
 db.exec('BEGIN IMMEDIATE')
 try{
 db.prepare('DELETE FROM parties WHERE expires<=?').run(now)
 const fresh=action==='create'
 const id=fresh?randomUUID():key
 ensure(id,'Paste your invite link first')
 const profile=state(uid).profile
 const row=db.prepare('SELECT * FROM parties WHERE id=?').get(id)
 ensure(fresh||row,'Invite expired or missing')
 const g=fresh?{city:profile.city,members:[{uid,items:[]}]}:JSON.parse(row.body)
 const host=g.members[0].uid
 const expires=row?.expires??now+86400000
 const isHost=host===uid
 let me=g.members.find(x=>x.uid===uid)
 const joining=action==='join'&&!me
 if(joining){
 ensure(!g.closed&&g.members.length<8,'This table is closed or full')
 ensure(g.city===profile.city,'Switch to '+g.city+' before joining')
 me={uid,items:[]};g.members.push(me)
 }
 ensure(me,'Join this table first')
 ensure(!g.closed||action==='read'||action==='join','Already transferred')
 if(action==='remove'){
 const i=me.items.findIndex(d=>d.id===dish)
 ensure(i>=0,'Choose one of your items');me.items.splice(i,1)
 }
 const cap=state(host).profile.budget
 const menu=who=>run(who,'search_restaurants',{all_matches:true}).items
 let choices=[]
 if(!g.closed&&action!=='read'){
 const allowed=new Map(menu(host).map(d=>[d.id,d]))
 for(const m of g.members){
 if(m!==me&&!m.items.length)continue
 const ids=m.uid===host?null:new Set(menu(m.uid).map(d=>d.id))
 const valid=d=>allowed.has(d.id)&&(!ids||ids.has(d.id))
 if(m===me){
 choices=[...allowed.values()].filter(valid)
 if(action==='add'){
 ensure(valid({id:dish}),'Dish unavailable for you or the host')
 ensure(m.items.length<20,'20 portions per seat')
 const {name,price,restaurant}=allowed.get(dish)
 m.items.push({id:dish,name,price,restaurant})
 }
 }
 if(action==='finish'||action==='add'){
 ensure(m.items.every(valid),'Preferences changed. Remove unavailable dishes.')
 ensure(m.items.reduce((n,d)=>n+d.price,0)<=state(m.uid).profile.budget,'A member is above budget')
 }
 }
 }
 const seats=g.members.map((m,i)=>({seat:i,name:state(m.uid).profile.name?.trim()||(i?'Member '+i:'Host'),mine:m===me,items:m.items,total:m.items.reduce((n,d)=>n+d.price,0)}))
 const total=seats.reduce((n,m)=>n+m.total,0)
 if(action==='add'||action==='finish')ensure(total<=cap,'Above the host budget')
 if(action==='finish'){
 ensure(req.body.version===g.version,'Table changed. Check the latest split and try again.')
 ensure(isHost&&total,'Only the host can transfer a nonempty basket')
 ensure(!run(host,'view_cart',{}).total,'Empty your personal cart first')
 run(host,'add_bundle',{ids:seats.flatMap(m=>m.items.map(d=>d.id)),limit:cap})
 const keyForCart=stageGroup(db,host,g)
 if(keyForCart)save(host,{...state(host),groupCart:keyForCart})
 g.closed=true
 }
 if((action!=='read'&&action!=='join')||joining)g.version=randomUUID()
 if(action!=='read')db.prepare('INSERT OR REPLACE INTO parties VALUES(?,?,?)').run(id,expires,JSON.stringify(g))
 db.exec('COMMIT')
 res.json({key:id,version:g.version,isHost,closed:!!g.closed,seats,total,cap,city:g.city,expires,...(action==='read'?{}:{choices})})
 }catch(e){db.exec('ROLLBACK');throw e}
 })
}
