import assert from 'node:assert/strict'
import {voiceLoop,playbackEcho} from './voice-loop.mjs'
let input,playing,phase,tracks=0,cuts=0,orders=[],reviews=0,now=0
class Recognition{
 start(){assert.equal(++tracks,1);input=this;this.onstart()}
 abort(){tracks--;this.onend()}
 say(transcript,isFinal=true){this.onresult({results:[Object.assign([{transcript}],{isFinal})]})}
}
const tick=()=>new Promise(resolve=>setImmediate(resolve))
const loop=voiceLoop({
 Recognition,locale:()=>'en-IN',now:()=>now,
 play:(line,language,onend)=>{playing=onend},stop:()=>cuts++,
 phase:s=>phase=s,problem:()=>{},partial:()=>{},
 submit:async t=>{orders.push(t);loop.speak('The cart has changed.')},
 review:()=>reviews++
})
loop.speak('One. Chilli Paneer, 250 rupees. Two. Masala Dosa, 120 rupees. Which number?')
const old=playing,initial=input
assert.equal(phase,'Speaking')
input.say('chilli paneer two hundred fifty rupees')
assert.equal(cuts,0);assert.equal(orders.length,0)
input.say('wait',false)
assert.equal(cuts,1);assert.equal(phase,'Listening');assert.equal(orders.length,0)
old();assert.equal(phase,'Listening')
input.say('wait show me something else')
initial.say('add paneer')
await tick()
assert.deepEqual(orders,['wait show me something else'])
assert.equal(tracks,1)
input.say('रुको')
await tick()
assert.equal(phase,'Listening')
assert.equal(orders.length,1)
input.say('दूसरा वाला ऐड करो')
await tick()
assert.equal(orders.length,2)
loop.pause()
input.say('first');playing()
assert.equal(tracks,0);assert.equal(phase,'Paused')
loop.resume();assert.equal(tracks,1)
loop.speak('Review the order',true)
const stale=playing
input.say('no wait',false);stale();assert.equal(reviews,0)
input.say('change the quantity')
await tick();assert.equal(orders.length,3)
input.onerror({error:'audio-capture'})
assert.equal(tracks,0)
playing();assert.equal(tracks,1)
input.onerror({error:'not-allowed'})
assert.equal(phase,'Paused');assert.equal(tracks,0)
loop.resume()
loop.speak('Review the order',true)
playing();playing()
assert.equal(reviews,1);assert.equal(tracks,0)
loop.destroy()
assert(playbackEcho('मसाला डोसा','Masala Dosa 120 रुपये','hi-IN'))
assert(!playbackEcho('add paneer','Paneer 200 rupees','en-IN'))
console.log('PASS single recognizer, echo, interruption, duplicate finals, Hindi, fallback, pause and checkout')
