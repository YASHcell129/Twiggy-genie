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
export default function Feast(){
 const [open,set]=useState(false),angle=useRef(0)
 return <div className="feast" onPointerMove={e=>{if(e.buttons)angle.current+=e.movementX*.02}}>
 {enabled?<Canvas dpr={[1,1.5]} camera={{position:[0,0,7],fov:42}}>
 <hemisphereLight args={['#fff6ec','#ffbc9b',1.65]}/><directionalLight position={[4,5,4]} intensity={2.25}/>
 <directionalLight position={[-3,3,-4]} intensity={3}/>
 <Stack open={open} angle={angle}/></Canvas>:<span>🍔</span>}
 {enabled&&<button type="button" onClick={()=>set(!open)}>{open?<Rotate3D/>:<Layers/>}{open?'Stack it':'Explore layers'}</button>}
 </div>
}
