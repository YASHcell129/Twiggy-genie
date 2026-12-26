import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
const js=buildSync({entryPoints:['Atmosphere.jsx'],bundle:true,format:'cjs',platform:'node',write:false}).outputFiles[0].text
const mod={exports:{}}
new Function('module','exports',js)(mod,mod.exports)
const {playVoice,stopVoice}=mod.exports
let replies=0,device=0,player,body
globalThis.window={speechSynthesis:{getVoices:()=>[],speak(v){device++;v.onend()},cancel(){}}}
globalThis.SpeechSynthesisUtterance=class{}
globalThis.Audio=class{constructor(){player=this}async play(){}pause(){this.paused=true}}
const tick=()=>new Promise(r=>setTimeout(r,10))
const done=()=>replies++
globalThis.fetch=async(_,o)=>{body=JSON.parse(o.body);return new Response('mock audio')}
playVoice('Chilli Paneer','hi-IN',done)
await tick()
assert.equal(body.text,'चिली पनीर')
assert.equal(body.speaker,'priya')
assert.equal(replies,0)
player.onended()
assert.equal(replies,1)
playVoice('stop','en-IN',done)
await tick()
stopVoice()
assert(player.paused&&!player.onended)
globalThis.fetch=async()=>new Response(null,{status:429})
playVoice('cart','en-IN',done)
await tick()
assert.equal(device,1)
assert.equal(replies,2)
playVoice('abort','en-IN',done)
stopVoice()
await tick()
assert.equal(replies,2)
let requests=0
globalThis.fetch=async()=>{requests++;throw Error('Unexpected duplicate')}
playVoice('Chilli Paneer','hi-IN',done)
await tick()
assert.equal(requests,0)
player.onended()
assert.equal(replies,3)
console.log('PASS simulated playback, fallback, turn completion and cancellation')
