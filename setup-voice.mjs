import {readFileSync,existsSync,copyFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {parseEnv} from 'node:util'
const root=process.cwd()
const src=fileURLToPath(new URL('.',import.meta.url))
const files='Atmosphere.jsx GenieTalk.jsx app.jsx server.mjs chat.mjs speech.mjs speech-test.mjs tts.mjs tts-test.mjs voice-player-test.mjs AI-VOICE.md'.split(' ')
for(const f of ['package.json','auth.mjs','commerce.mjs','Inbox.jsx','GenieTalk.jsx','node_modules/esbuild'])if(!existsSync(f))throw Error('Open the existing TwiggyGenie project first. Missing '+f)
const backup=join(homedir(),'TwiggyBackup-'+Date.now())
mkdirSync(backup)
for(const f of files)if(existsSync(f))copyFileSync(f,join(backup,f))
console.log('Backup:',backup)
for(const f of files)copyFileSync(join(src,f),join(root,f))
for(const f of ['tts-test.mjs','voice-player-test.mjs','speech-test.mjs'])execFileSync(process.execPath,[f],{stdio:'inherit'})
const key=process.env.NEW_TWIGGY_VOICE_KEY?.trim()
const env=existsSync('.env')?readFileSync('.env','utf8'):''
if(key){
 if(!/^[A-Za-z0-9._+\/=-]{12,512}$/.test(key))throw Error('Check key format. Existing .env unchanged.')
 const updated=env.replace(/^[ \t]*(?:export[ \t]+)?SARVAM_API_KEY[ \t]*=.*$/gm,'').trimEnd()+'\nSARVAM_API_KEY='+key+'\n'
 if(parseEnv(updated).SARVAM_API_KEY!==key)throw Error('Check .env syntax.')
 writeFileSync('.env',updated,{mode:0o600})
}
console.log(key||parseEnv(env).SARVAM_API_KEY?'Sarvam key configured.':'No key. Device fallback only.')
