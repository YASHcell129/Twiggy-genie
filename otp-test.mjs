import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {createServer} from 'node:tls'
import {readFileSync} from 'node:fs'
const [key,cert]=process.argv.slice(2)
let code
const smtp=createServer({key:readFileSync(key),cert:readFileSync(cert)},socket=>{
 socket.write('220 localhost SMTP\r\n')
 let body=false
 createInterface({input:socket}).on('line',line=>{
 if(body&&line!=='.'){code=line.match(/code is (\d{6})/)?.[1]||code;return}
 body=line==='DATA'
 if(line==='QUIT')return socket.end('221 Bye\r\n')
 socket.write((line.startsWith('EHLO')?'250-localhost\r\n250 AUTH PLAIN':line.startsWith('AUTH')?'235 OK':body?'354 Go':'250 OK')+'\r\n')
 })
})
smtp.listen(0,'127.0.0.1')
await once(smtp,'listening')
const s=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'3388',DB_PATH:':memory:',OTP_MODE:'email',SMTP_SECURE:'true',SMTP_PORT:String(smtp.address().port),SMTP_HOST:'127.0.0.1',SMTP_USER:'demo@example.org',SMTP_PASS:'mock',NODE_EXTRA_CA_CERTS:cert}})
try{
 await once(s.stdout,'data')
 let cookie=''
 async function post(path,data,expected=200){
 const r=await fetch('http://127.0.0.1:3388/'+path,{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(data)})
 cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie
 const body=await r.json()
 assert.equal(r.status,expected,body.error)
 return body
 }
 const p={email:'a@example.org',register:true,allergens:[],name:'Testing',phone:'9123456789',city:'Delhi',diet:'veg',budget:500,address:'Test lane'}
 await post('auth/request',{register:false,email:p.email},404)
 assert.equal(code,undefined)
 const {id}=await post('auth/request',p)
 assert(code)
 await post('auth/request',p,400)
 await post('auth/verify',{id,code})
 await post('auth/verify',{id,code},400)
 await post('auth/request',p,409)
 await post('profile',{...p,budget:800})
 await post('auth/logout',{})
 await post('profile',p,401)
 console.log('TLS SMTP capture, cooldown, OTP verification, replay rejection, profile and logout passed')
}finally{s.kill();smtp.close()}
