import React,{useEffect,useRef} from 'react'
// Keep the additional mic stream only during Listening. The recognizer owns transcription.
export default function Meter({phase}){
 const root=useRef(null)
 useEffect(()=>{
 if(navigator.maxTouchPoints>0||window.matchMedia?.('(pointer: coarse)')?.matches)return
 if(phase!=='Listening'||!navigator.mediaDevices?.getUserMedia||!window.AudioContext||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 let stopped=false,stream,ctx,raf
 function clean(){
 stopped=true;cancelAnimationFrame(raf)
 stream?.getTracks().forEach(t=>t.stop());ctx?.close().catch(()=>{})
 }
 async function monitor(){
 stream=await navigator.mediaDevices.getUserMedia({audio:true})
 if(stopped){clean();return}
 ctx=new AudioContext()
 const meter=ctx.createAnalyser()
 meter.fftSize=256
 ctx.createMediaStreamSource(stream).connect(meter)
 const bins=new Uint8Array(meter.frequencyBinCount)
 function draw(){
 if(stopped)return
 meter.getByteFrequencyData(bins)
 Array.from(root.current.children).forEach((el,i)=>{
 el.style.height=(10+bins[1+Math.abs(3-i)*3]*.27)+'px'
 el.style.animation='none'
 })
 raf=requestAnimationFrame(draw)
 }
 if(ctx.state==='running')draw()
 }
 monitor().catch(clean)
 return clean
 },[phase])
 return <div className="aurora"><div ref={root} key={phase}>{[12,26,39,20,34,22,11].map((height,i)=><span key={i} style={{height,animationDelay:-i*.13+'s'}}/>)}</div></div>
}
