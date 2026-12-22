import {z} from 'zod'

const request=z.object({
 text:z.string().trim().min(1).max(600),
 language:z.enum(['hi-IN','en-IN']),
 speaker:z.enum(['priya','shubh','kavya','rahul']).default('priya')
}).strict()

// Install after session authentication. Bound provider use across all sessions.
export function installTts(app){
 const key=process.env.SARVAM_API_KEY?.trim()
 const users=new Map()
 let start=0,total=0
 app.get('/voice/status',(req,res)=>res.json({configured:!!key}))
 app.post('/voice/speak',async(req,res)=>{
  if(!key)return res.sendStatus(503)
  const parsed=request.safeParse(req.body)
  if(!parsed.success)return res.sendStatus(400)
  const now=Date.now()
  if(now-start>=60000){users.clear();total=0;start=now}
  const count=users.get(req.uid)||0
  if(count>=15||total>=50)return res.sendStatus(429)
  users.set(req.uid,count+1);total++
  const {text,language,speaker}=parsed.data
  const abort=new AbortController()
  res.once('close',()=>abort.abort())
  try{
   const r=await fetch('https://api.sarvam.ai/text-to-speech',{
    method:'POST',redirect:'error',
    headers:{'Content-Type':'application/json','api-subscription-key':key},
    signal:AbortSignal.any([abort.signal,AbortSignal.timeout(7000)]),
    body:JSON.stringify({model:'bulbul:v3',text,language_code:language,speaker,pace:0.96,speech_sample_rate:24000})
   })
   if(!r.ok)return res.sendStatus(r.status===429?429:r.status===401||r.status===403?424:502)
   const encoded=(await r.json()).audios?.[0]
   if(typeof encoded!=='string'||encoded.length>5000000)return res.sendStatus(502)
   const wav=Buffer.from(encoded,'base64')
   if(wav.length<=44||wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,12)!=='WAVE')return res.sendStatus(502)
   res.type('audio/wav').send(wav)
  }catch{if(!res.destroyed)res.sendStatus(502)}
 })
}
