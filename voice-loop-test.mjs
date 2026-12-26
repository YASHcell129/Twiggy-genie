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

// Desktop speaker bleed. SpeechRecognition can invent words, punctuate a
// price like a selection, and deliver a late final after audio.onended.
let mode='speaker'
const desktop=voiceLoop({Recognition,locale:()=>'en-IN',outputMode:()=>mode,
 play:(line,language,onend)=>{playing=onend},stop:()=>cuts++,phase:s=>phase=s,
 partial:()=>{},problem:()=>{},submit:async t=>{orders.push(t)},review:()=>reviews++})
const previous=orders.length
for(const [line,noise] of [
 ['Hi! What are you craving?',['high water','how are you grieving','what a craving','hi']],
 ['One. Chilli Paneer, 250 rupees. Two. Masala Dosa, 120 rupees. Which number?',['1','chilly pioneer','too','watch number','which number','which no','masala dollar 120 rs']],
 ['कार्ट में जोड़ूँ?',['card main','jodun','कार्ट में जोड़ूँ']],
 ['Your total is 220 rupees. Anything else, or checkout?',['a total is','anything else','checkout','220']]
]){
 desktop.speak(line)
 const captured=input
 for(const t of noise){input.say(t,false);input.say(t)}
 assert.equal(phase,'Speaking',line)
 playing();captured.say('option one')
 await new Promise(resolve=>setTimeout(resolve,215))
 assert.equal(phase,'Listening')
 assert.equal(orders.length,previous)
 assert.notEqual(captured,input)
}
desktop.speak('Which option would you prefer?')
input.say('show me something cheaper',false)
assert.equal(phase,'Listening')
input.say('show me something cheaper')
await tick()
assert.equal(orders.at(-1),'show me something cheaper')
desktop.speak('Option two. Kadai paneer.')
input.say('रुको',false);input.say('रुको')
assert.equal(phase,'Listening')
mode='turns'
desktop.speak('I will finish speaking first')
assert.equal(tracks,0)
playing()
desktop.destroy()
await new Promise(resolve=>setTimeout(resolve,210))
assert.equal(tracks,0)
console.log('PASS laptop echo guard, stale recognizer, spoken cut-in and turn-taking mode')

const {menuSpeech}=await import('./voice-loop.mjs')
const options=[{name:'Paneer Tikka Salad (Special)',price:338},{name:'Paneer Tikka Salad (Regular)',price:270}]
for(const hi of [true,false]){
 const line=menuSpeech(options,hi)
 assert.equal(line.match(/Paneer Tikka Salad/g)?.length,1)
 assert(line.includes('270'))
 const multiple=menuSpeech([...options,{name:'Kadai Paneer',price:184}],hi)
 assert.equal(multiple.match(/Paneer Tikka Salad/g)?.length,1)
 assert(multiple.includes('3, Kadai Paneer'))
}
const phoneTurns=[]
const phone=voiceLoop({Recognition,locale:()=>'hi-IN',outputMode:()=>'speaker',
 play:(line,language,onend)=>{playing=onend},stop:()=>cuts++,phase:s=>phase=s,
 partial:()=>{},problem:()=>{},submit:async t=>phoneTurns.push(t),review:()=>reviews++})
phone.speak('मेन्यू में Paneer Tikka Salad है। 270 रुपये, करीब 33 मिनट। कार्ट में जोड़ूँ?')
const mobile=input
for(const phrase of ['first','one','1','पनीर टिक्का','paneer tika','option one','पनीर टिक्का सलाद','270 रुपए','cart mein jodu']){
 mobile.say(phrase,false);mobile.say(phrase)
 assert.equal(phase,'Speaking',phrase)
}
playing()
await new Promise(resolve=>setTimeout(resolve,220))
mobile.say('पहला वाला')
assert.deepEqual(phoneTurns,[])
input.say('पहला वाला')
input.say('पहला वाला')
await tick()
assert.deepEqual(phoneTurns,['पहला वाला'])
phone.destroy()
console.log('PASS mobile playback fragments, one spoken name per dish, actual choice numbers and fresh selection')
