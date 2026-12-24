import {stageGroup,installLedger} from './ledger.mjs'
import {db,state,run,save} from './commerce.mjs'
import {randomUUID} from 'node:crypto'
import {z} from 'zod'
db.exec('CREATE TABLE IF NOT EXISTS parties(id TEXT PRIMARY KEY, expires INTEGER, body TEXT)')
const ensure=(ok,msg)=>{if(!ok)throw Error(msg)}
const input=z.object({action:z.enum(['create','join','read','add','remove','finish','limit','vote','ready','resolve','accept']),key:z.string().uuid().optional(),dish:z.string().max(24).optional()})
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
 const g=fresh?{live:req.body.live===true,city:profile.city,members:[{uid,items:[]}]}:JSON.parse(row.body)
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
 const label=m=>state(m.uid).profile.name?.trim()||('Seat '+(g.members.indexOf(m)+1))
 const log=text=>{g.log=[{time:now,text:label(me)+' '+text},...(g.log||[])].slice(0,8)}
 if(joining||fresh)log(joining?'joined':'opened the table')
 if(action==='limit')me.limit=z.number().int().min(1).max(profile.budget).parse(req.body.limit)
 const max=m=>Math.min(m.limit??Infinity,state(m.uid).profile.budget)
 
 if(action==='remove'){
 log('removed '+(me.items.find(d=>d.id===dish)?.name||'an item'))
 const i=me.items.findIndex(d=>d.id===dish)
 ensure(i>=0,'Choose one of your items');me.items.splice(i,1)
 }
 const cap=state(host).profile.budget
 const menu=who=>run(who,'search_restaurants',{all_matches:true}).items
 let choices=[]
 if(action==='resolve'){
 const hostIds=new Set(menu(host).map(d=>d.id))
 const votes=g.members.map(m=>m.vote)
 const pools=g.members.map(m=>menu(m.uid).filter(d=>hostIds.has(d.id)&&d.price<=max(m)&&!/brownie|jamun|rasmalai|custard|chikki/i.test(d.name)))
 const floors=pools.map(list=>Math.min(...list.map(d=>d.price)))
 let reserve=floors.reduce((a,b)=>a+b,0),left=cap
 const blocked=g.members.filter((m,i)=>!pools[i].length)
 ensure(!blocked.length,'No compatible main course for '+blocked.map(label).join(', ')+'. Check limits, city and the host menu.')
 ensure(reserve<=cap,'Minimum table budget is ₹'+reserve+'. Host limit is ₹'+cap+'.')
 for(const [i,m] of g.members.entries()){
 reserve-=floors[i]
 const score=d=>d.rating-d.eta/100+votes.filter(x=>x===d.restaurant).length
 const d=pools[i].filter(d=>d.price<=left-reserve).sort((a,b)=>score(b)-score(a))[0]
 left-=d.price
 m.suggestion={id:d.id,name:d.name,price:d.price,restaurant:d.restaurant,allergens:d.allergens}
 }
 log('proposed a compatible meal for each seat')
 }
 if(action==='ready'){
 me.ready=!me.ready;log(me.ready?'is ready':'is still choosing')
 }
 if(['remove','add','limit','accept'].includes(action))me.ready=false
 if(action==='limit')log('updated their limit')

 if(!g.closed&&action!=='read'){
 const allowed=new Map(menu(host).map(d=>[d.id,d]))
 for(const m of g.members){
 if(m!==me&&!m.items.length)continue
 const ids=m.uid===host?null:new Set(menu(m.uid).map(d=>d.id))
 const valid=d=>allowed.has(d.id)&&(!ids||ids.has(d.id))
 if(m===me){
 choices=[...allowed.values()].filter(valid)
 if(action==='vote'){
 ensure(choices.some(d=>d.restaurant===req.body.restaurant),'Choose an available restaurant')
 me.vote=req.body.restaurant;log('voted for '+me.vote)
 }
 if(action==='accept'){
 ensure(me.suggestion&&me.suggestion.id===dish&&valid(me.suggestion),'Request new suggestions')
 me.items=[me.suggestion];delete me.suggestion;log('accepted their meal')
 }
 if(action==='add'){
 log('added '+(allowed.get(dish)?.name||'a dish'))
 ensure(valid({id:dish}),'Dish unavailable for you or the host')
 ensure(m.items.length<20,'20 portions per seat')
 const {name,price,restaurant}=allowed.get(dish)
 m.items.push({id:dish,name,price,restaurant})
 }
 }
 if(['finish','add','accept','limit','ready'].includes(action)){
 ensure(m.items.every(valid),'Preferences changed. Remove unavailable dishes.')
 ensure(m.items.reduce((n,d)=>n+d.price,0)<=max(m),'A member is above budget')
 }
 }
 }
 const seats=g.members.map((m,i)=>({seat:i,ready:!!m.ready,limit:m===me?max(m):m.limit,vote:m.vote,suggestion:m.suggestion,name:state(m.uid).profile.name?.trim()||(i?'Member '+i:'Host'),mine:m===me,items:m.items,total:m.items.reduce((n,d)=>n+d.price,0)}))
 const total=seats.reduce((n,m)=>n+m.total,0)
 if(['add','accept','finish'].includes(action))ensure(total<=cap,'Above the host budget')
 if(action==='finish'){
 ensure(req.body.version===g.version,'Table changed. Check the latest split and try again.')
 ensure(!g.live||g.members.every(m=>m.ready),'Wait for every seat to be ready')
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
 res.json({key:id,activity:g.log||[],live:g.live,version:g.version,isHost,closed:!!g.closed,seats,total,cap,city:g.city,expires,...(action==='read'?{}:{choices})})
 }catch(e){db.exec('ROLLBACK');throw e}
 })
}
