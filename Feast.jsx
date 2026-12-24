import React,{useRef,useState} from 'react'
import {Canvas,useFrame} from '@react-three/fiber'
import {RoundedBox} from '@react-three/drei'
import {Layers,Rotate3D} from 'lucide-react'
const enabled=!matchMedia('(prefers-reduced-motion:reduce)').matches&&!!document.createElement('canvas').getContext('webgl2')
const seq=n=>Array.from({length:n},(_,i)=>i)
function Ball({color,...props}){return <mesh {...props}><sphereGeometry args={[1,40,24]}/><meshStandardMaterial color={color} roughness={.57}/></mesh>}
function Stack({open,angle}){
 const ref=useRef(),layers=useRef()
 useFrame(({clock,pointer},dt)=>{
 const t=clock.elapsedTime,g=ref.current
 g.position.y=.09*Math.sin(t*1.6)
 g.rotation.y=t*.23+angle.current+pointer.x*.32
 g.rotation.z=.1+.06*Math.sin(t)+pointer.y*.1
 layers.current.children.forEach((l,i)=>{
 const y=[-.86,-.59,-.31,-.08,.09,.3,.56][i]+(open?(i-3)*.26:0)
 if(!l.userData.started){l.position.y=y+(i-3)*.92;l.userData.started=true}
 l.position.y+=(y-l.position.y)*Math.min(1,dt*8)
 })
 })
 return <group rotation={[.27,0,-.2]}><group ref={ref}>
 <group ref={layers}>
 <Ball scale={[1.32,.31,1.32]} color="#e78323"/>
 <group>{seq(14).map(i=><Ball key={i} color={i%2?'#83b815':'#50a223'} scale={[.46,.115,.44]} position={[1.04*Math.cos(i*.45),.05*Math.sin(i*4),1.04*Math.sin(i*.45)]} rotation={[.23,i,.19]}/>)}</group>
 <mesh><cylinderGeometry args={[1.32,1.32,.42,64]}/><meshStandardMaterial color="#6b2511"/></mesh>
 <RoundedBox args={[2.43,.105,2.43]} radius={.05} rotation={[0,.55,0]}><meshStandardMaterial color="#ffbc09"/></RoundedBox>
 <group>{seq(4).map(i=><Ball key={i} color="#e5240c" position={[.76*Math.cos(i*1.57),0,.76*Math.sin(i*1.57)]} scale={[.71,.16,.71]}/>)}</group>
 <group>{seq(5).map(i=><mesh key={i} position={[.78*Math.cos(i*1.26),0,.78*Math.sin(i*1.26)]} rotation={[1.57,.13,0]}><torusGeometry args={[.46,.07,10,40]}/><meshStandardMaterial color="#cb6288"/></mesh>)}</group>
 <group><Ball color="#da7218" scale={[1.38,.62,1.38]} position={[0,.24,0]}/>
 {seq(44).map(i=>{const a=i*2.4,r=Math.sqrt(i/44)*1.23;return <Ball key={i} color="#ffe7a1" position={[r*Math.cos(a),.24+.62*Math.sqrt(1-(r/1.38)**2),r*Math.sin(a)]} rotation={[0,i,0]} scale={[.075,.026,.035]}/>})}</group>
 </group></group></group>
}
function Special({kind,open,angle}){
 const ref=useRef()
 useFrame(({clock,pointer},dt)=>{
 const g=ref.current
 g.rotation.y=pointer.x*.6+angle.current+Math.sin(clock.elapsedTime*.6)*.42
 g.rotation.x=.35+pointer.y*.2
 g.position.y=Math.sin(clock.elapsedTime*2)*.09
 g.children.forEach((o,i)=>{const y=(i-1)*(open?.84:.43);o.position.y+=(y-o.position.y)*Math.min(1,dt*9)})
 })
 const disk=(r,h,color)=><mesh><cylinderGeometry args={[r,r,h,48]}/><meshStandardMaterial color={color}/></mesh>
 return <group ref={ref}>
 <group>{disk(1.62,.13,'#fff6d9')}</group>
 {kind==='cake'?<group>{disk(1.04,.68,'#622f20')}</group>:<group>
 {[-.38,.38].map(x=><mesh key={x} position={[0,0,x]} rotation={[0,.13,1.57]}><cylinderGeometry args={[.32,.39,2.67,40,1,true]}/><meshStandardMaterial color="#e99123" side={2}/></mesh>)}
 </group>}
 {kind==='cake'?<group>{disk(1.06,.21,'#ffbea2')}{seq(8).map(i=><Ball key={i} position={[.81*Math.cos(i*.785),.19,.81*Math.sin(i*.785)]} color="#ae1524" scale={.155}/>)}</group>:
 <group>{[-1,1].map(x=><group key={x} position={[x*.47,.02,.03]}>{disk(.38,.18,'#fff9e5')}<Ball position={[0,.1,0]} color={x===1?'#739222':'#bd421f'} scale={[.31,.06,.31]}/></group>)}</group>}
 </group>
}
export default function Feast({query=''}){
 const kind=/dessert|custard|brownie|jamun|rasmalai|chikki/i.test(query)?'cake':/dosa/i.test(query)?'dosa':'burger'
 const [open,set]=useState(false),angle=useRef(0)
 return <div className="feast" onPointerMove={e=>{if(e.buttons)angle.current+=e.movementX*.02}}>
 {enabled?<Canvas dpr={[1,1.25]} camera={{position:[0,0,7],fov:42}}>
 <hemisphereLight args={['#fff6ec','#ffbc9b',1.65]}/><directionalLight position={[4,5,4]} intensity={2.25}/>
 <directionalLight position={[-3,3,-4]} intensity={3}/>
 {kind==="burger"?<Stack open={open} angle={angle}/>:<Special kind={kind} open={open} angle={angle}/>}</Canvas>:<span>{kind==='cake'?'🍰':kind==='dosa'?'🥞':'🍔'}</span>}
 {enabled&&<button type="button" onClick={()=>set(!open)}>{open?<Rotate3D/>:<Layers/>}{open?'Stack it':'Explore layers'}</button>}
 </div>
}
