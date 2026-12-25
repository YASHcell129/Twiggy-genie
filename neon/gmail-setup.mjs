// Desktop-only OAuth provisioning. Never run this on the deployed web server.
import { createServer } from 'node:http'
import { once } from 'node:events'
import { randomBytes, createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { z } from 'zod'
import { exchange, scope } from './gmail.mjs'

export async function authorize(client, show) {
  const verifier = randomBytes(48).toString('base64url')
  const state = randomBytes(32).toString('base64url')
  const server = createServer()
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const host = '127.0.0.1:' + server.address().port
  const redirect_uri = 'http://' + host + '/'
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: client.client_id, redirect_uri, response_type:'code', scope,
    access_type:'offline', prompt:'consent select_account', state,
    code_challenge_method:'S256', code_challenge:createHash('sha256').update(verifier).digest('base64url')
  })
  let timer
  try {
    const code = await new Promise((resolve,reject) => {
      timer=setTimeout(()=>reject(Error('timeout')),300000)
      server.on('request',(req,res)=>{
        res.setHeader('Cache-Control','no-store')
        res.setHeader('Referrer-Policy','no-referrer')
        res.setHeader('Content-Type','text/plain; charset=utf-8')
        const u=new URL(req.url,redirect_uri)
        if (req.method!=='GET'||req.headers.host!==host||u.host!==host||u.protocol!=='http:'||u.pathname!=='/'||u.searchParams.get('state')!==state) {
          res.writeHead(400).end('Invalid OAuth callback.')
          return
        }
        res.end('Return to the Twiggy Genie terminal to check the result. You can close this tab.')
        const value=u.searchParams.get('code')
        if (!value) reject(Error('denied'))
        else resolve(value)
      })
      Promise.resolve(show(url.href)).catch(reject)
    })
    const token=await exchange({client_id:client.client_id,client_secret:client.client_secret,
      grant_type:'authorization_code',redirect_uri,code,code_verifier:verifier})
    if (!token.refresh_token || (token.scope && !token.scope.split(' ').includes(scope))) throw Error('missing_grant')
    return token.refresh_token
  } finally {
    clearTimeout(timer)
    server.close()
    server.closeAllConnections()
  }
}

async function setup() {
  const sender=z.string().email().parse(process.argv[3])
  const client=JSON.parse(readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,'')).installed
  if (!client?.client_id?.endsWith('.apps.googleusercontent.com') || !client.client_secret) throw Error('desktop_required')
  const refresh=await authorize(client, url=>{
    console.log('Choose the same sender account in Google. If needed, open this private URL on this computer:\n'+url)
    if(process.platform==='win32') spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{stdio:'ignore'}).on('error',()=>{})
  })
  const dir=join(homedir(),'TwiggyPrivate')
  mkdirSync(dir,{recursive:true,mode:0o700})
  const destination=join(dir,'gmail.env')
  const values={OTP_MODE:'email',OTP_PROVIDER:'gmail',GMAIL_SENDER:sender,
    GMAIL_CLIENT_ID:client.client_id,GMAIL_CLIENT_SECRET:client.client_secret,GMAIL_REFRESH_TOKEN:refresh}
  const temp=destination+'.'+randomBytes(6).toString('hex')
  writeFileSync(temp,Object.entries(values).map(([k,v])=>k+'='+JSON.stringify(v)).join('\n')+'\n',{mode:0o600,flag:'wx'})
  renameSync(temp,destination)
  console.log('GMAIL AUTHORIZED. Private settings saved outside your project in '+destination)
}
if(import.meta.main) setup().catch(e=>{
  console.error('Setup stopped:', ['invalid_client','invalid_grant','denied','timeout','desktop_required','missing_grant'].includes(e.message)?e.message:'Check the Desktop JSON path, sender email and internet connection.')
  process.exitCode=1
})
