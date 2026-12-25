// Offline provider and database doubles. No real account, email or database needed.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {registerHooks} from 'node:module'
import {once} from 'node:events'
import express from 'express'
import {authorize} from './gmail-setup.mjs'
import {gmailSender,scope} from './gmail.mjs'
const localFetch=fetch
let refreshCount=0, sends=0, status=200, otp,challenge
const fake={GMAIL_CLIENT_ID:'test',GMAIL_CLIENT_SECRET:'test',GMAIL_REFRESH_TOKEN:'refresh',GMAIL_SENDER:'demo@example.org'}
globalThis.fetch=async (url,init)=>{
 if(url==='https://oauth2.googleapis.com/token'){
  if(init.body.get('grant_type')==='authorization_code'){
   assert.equal(createHash('sha256').update(init.body.get('code_verifier')).digest('base64url'),challenge)
   assert.equal(init.body.get('code'),'code')
   return Response.json({access_token:'a',refresh_token:'refresh',scope})
  }
  assert.equal(init.body.get('refresh_token'),'refresh')
  refreshCount++
  return Response.json({access_token:'a'+refreshCount,expires_in:3600})
 }
 assert.equal(url,'https://gmail.googleapis.com/gmail/v1/users/me/messages/send')
 sends++
 const text=Buffer.from(JSON.parse(init.body).raw,'base64url').toString().replace(/=\r\n/g,'')
 assert.match(text,/To: user@example.org/)
 assert.match(text,/From: Twiggy Genie <demo@example.org>/)
 otp=text.match(/code is (\d{6})/)[1]
 const result=status
 if(status===401)status=200
 return Response.json(result===200?{id:'ok'}:{error:{}},{status:result})
}
const key=await authorize({client_id:'test',client_secret:'test'},async link=>{
 const q=new URL(link).searchParams
 assert.equal(q.get('scope'),scope)
 challenge=q.get('code_challenge')
 const cb=q.get('redirect_uri')
 assert.equal((await localFetch(cb+'?code=bad&state=no')).status,400)
 await localFetch(cb+'?code=code&state='+q.get('state'))
})
assert.equal(key,'refresh')
console.log('PASS OAuth state and PKCE')
const send=gmailSender(fake)
await Promise.all([send('user@example.org','123456'),send('user@example.org','543210')])
assert.equal(refreshCount,1)
status=401
await send('user@example.org','111111')
assert.equal(refreshCount,2)
assert.equal(sends,4)
status=429
await assert.rejects(send('user@example.org','222222'),/gmail_429/)
assert.equal(sends,5)
await assert.rejects(send('user@example.org\r\nBcc: other@example.org','123456'))
console.log('PASS token reuse, 401 recovery, 429 no resend, header validation')
status=200
Object.assign(process.env,fake,{OTP_MODE:'email',OTP_PROVIDER:'gmail'})
registerHooks({resolve(specifier,context,next){
 if(specifier==='./commerce.mjs')return {shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(`
 export const db={prepare(){return {all:async email=>email==='user@example.org'?[{id:'demo'}]:[],run:async()=>{}}}}
 export const cities=['Delhi'],allergies=['soy'],state=null,save=null,run=null
 `)}
 return next(specifier,context)
}})
const {install}=await import('./auth.mjs')
const app=express()
app.use(express.json())
install(app)
app.use((err,req,res,next)=>res.sendStatus(400))
const server=app.listen(0,'127.0.0.1')
await once(server,'listening')
try{
 const post=(path,data)=>localFetch('http://127.0.0.1:'+server.address().port+'/auth/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 assert.equal((await post('request',{email:'unknown@example.org'})).status,404)
 const r=await post('request',{email:'user@example.org'})
 const {id,local}=await r.json()
 assert(id&&!local)
 assert.equal(sends,6)
 assert.equal((await post('request',{email:'user@example.org'})).status,400)
 assert.equal(sends,6)
 assert.equal((await post('verify',{id,code:'000000'})).status,400)
 assert.equal((await post('verify',{id,code:otp})).status,200)
 assert.equal((await post('verify',{id,code:otp})).status,400)
 console.log('PASS login, unknown address, cooldown, incorrect code and replay')
}finally{server.close()}
