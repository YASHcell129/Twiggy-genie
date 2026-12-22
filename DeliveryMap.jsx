import React,{memo,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {LocateFixed,Map,MapPin} from 'lucide-react'

// Schematic streets for the 60-second demo. No customer coordinates or tile requests.
const streets=[
 'M59 172 H124 Q138 172 138 158 V122 Q138 108 152 108 H237 Q251 108 251 94 V72 Q251 58 265 58 H357',
 'M59 172 V123 Q59 109 73 109 H166 Q180 109 180 95 V72 Q180 58 194 58 H357',
 'M59 172 H200 Q214 172 214 158 V122 Q214 108 228 108 H293 Q307 108 307 94 V72 Q307 58 321 58 H357'
]
const trees=[[17,13],[38,30],[17,51],[103,75],[118,86],[267,151],[280,135],[359,188],[391,182],[340,203],[315,194],[376,209],[81,208],[104,195],[33,190],[172,14],[198,24],[394,85]]
const City=memo(function City(){
 return <g>
 <rect width="420" height="236" fill="#f4eadc"/>
 <g fill="#e8dcca">{[0,1,2,3,4,5,6,7].map(i=>[0,1,2,3,4].map(j=>{
 const x=i*56-7,y=j*55-31
 return <g key={i+'-'+j} transform={'translate('+x+' '+y+')'}><rect width="44" height="40" rx="6"/><rect x="3" y="3" width="38" height="17" rx="4" fill="#f9f1e5"/><rect x="4" y="24" width="16" height="11" rx="2" fill="#f7eddb"/></g>
 }))}</g>
 <path fill="#c2dfb5" d="M0 0H58V60H0ZM302 172H420V236H302ZM84 58H138V105H84ZM244 106H306V175H244ZM156 0H218V38H156Z"/>
 <path d="M-12 81 Q83 8 136 38 T238 23 T440 1" fill="none" stroke="#a2d9e7" strokeWidth="24"/>
 <path d="M-12 81 Q83 8 136 38 T238 23 T440 1" fill="none" stroke="#d5f6fb" strokeWidth="2" strokeDasharray="16 11"/>
 {trees.map(([x,y],i)=><g key={i}><circle cx={x+1} cy={y+3} r="7" fill="#80b590"/><circle cx={x} cy={y} r="7" fill={i%2?'#a1cd8c':'#92c59c'}/></g>)}
 <g stroke="#fffdf9" fill="none" strokeWidth="9">
 <path d="M0 58H420 M0 108H420 M0 172H420 M59 0V236 M138 0V236 M180 0V236 M214 0V236 M251 0V236 M307 0V236 M357 0V236"/>
 <path d="M-10 214L160 236 M420 128L278 244 M80 -10L-8 150" strokeWidth="12"/>
 </g>
 <g fill="#847666" fontSize="9" fontWeight="600" letterSpacing="1">
 <text x="80" y="141">MARKET</text><text x="309" y="219" fill="#49715a">GARDENS</text>
 </g>
 </g>
})
function Scooter(){
 return <g stroke="#42251e" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
 <circle r="22" fill="white" stroke="#f9bc89" strokeWidth="2"/>
 <circle cx="-10" cy="8" r="4" fill="#54352c"/><circle cx="11" cy="8" r="4" fill="#54352c"/>
 <path d="M-16 5Q-16 -3 -7 -3H-1L2 5H7L5 -5H10L15 5L6 8H-4Q-8 2 -16 5Z" fill="#fa6635"/>
 <rect x="-17" y="-10" width="9" height="9" rx="2" fill="#ffc057"/>
 <path d="M-5 -3L-2 -11L4 -6H8" stroke="#263e39" strokeWidth="4" fill="none"/>
 <circle cx="0" cy="-13" r="5" fill="#ffa268"/>
 <path d="M-6 -14Q-2 -23 5 -15L6 -13H-6Z" fill="#ef5627"/>
 </g>
}
function Pin({home=false}){
 return <g transform={home?'translate(357 58)':'translate(59 172)'}>
 <path d="M0 0C-6 -7 -18 -17 -18 -27A18 18 0 1 1 18 -27C18 -17 6 -7 0 0Z" fill={home?'#186451':'#a8391f'} stroke="#fff" strokeWidth="2"/>
 <g stroke="white" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 -27)">
 {home?<path d="M-10 0L0 -9L10 0M-7 -2V8H7V-2M0 8V2"/>:<path d="M-10 -2L-7 -8H7L10 -2ZM-7 1V8H7V1M-2 8V2H2V8"/>}
 </g></g>
}
export default function DeliveryMap({order,offset,index}){
 const [follow,F]=useState(false),[next,N]=useState(0)
 const map=useRef(),line=useRef(),rider=useRef(),trail=useRef(),dots=useRef()
 const stops=[...new Set(order.items.map(d=>d.restaurant_id))]
 const path=streets[Array.from(stops.join('')+order.order_id).reduce((n,c)=>n+c.charCodeAt(0),0)%streets.length]
 const list=stops.map(id=>order.items.find(d=>d.restaurant_id===id).restaurant)
 const count=list.length
 useLayoutEffect(()=>{
 const svg=map.current,road=line.current,length=road.getTotalLength()
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const pos=f=>road.getPointAtLength(length*f)
 for(const [i,node] of [...dots.current.children].entries()){
 const pt=pos((i+1)/count)
 node.setAttribute('transform','translate('+pt.x+' '+pt.y+')')
 }
 let timer,last=-1
 function draw(){
 const seconds=Math.max(0,(Date.now()+offset-order.time)/1000)
 const f=Math.min(1,Math.max(0,(seconds-45)/15))
 const pt=pos(f)
 // The rider heads to the first restaurant while food is prepared.
 if(seconds<45){pt.x=59;pt.y=211-39*Math.max(0,(seconds-30)/15)}
 rider.current.setAttribute('transform','translate('+pt.x+' '+pt.y+')')
 rider.current.style.visibility=seconds>=15&&seconds<60?'visible':'hidden'
 trail.current.setAttribute('stroke-dasharray',length*f+' '+(length+1))
 const target=seconds<45?0:Math.min(count,Math.floor(f*count)+1)
 if(target!==last){N(target);last=target}
 const x=Math.min(172,Math.max(0,pt.x-124)),y=Math.min(96,Math.max(0,pt.y-70))
 svg.setAttribute('viewBox',follow&&seconds>=15&&seconds<60?[x,y,248,140].join(' '):'0 0 420 236')
 if(seconds<60)timer=setTimeout(draw,reduce.matches||seconds<30||!svg.getClientRects().length?500:33)
 }
 draw()
 return ()=>clearTimeout(timer)
 },[order.time,offset,follow,path,count])
 const dest=order.destination||'Your address'
 return <div className="tgMap">
 <style>{styles}</style>
 <div className="tgFrame">
 <svg ref={map} viewBox="0 0 420 236" role="img" aria-label={'Simulated delivery from '+list.join(', ')+' to '+dest}>
 <City/>
 <g fill="none" strokeLinecap="round" strokeLinejoin="round">
 <path d={path} stroke="white" strokeWidth="14"/>
 <path ref={line} d={path} stroke="#da5127" strokeWidth="7" strokeDasharray="3 9"/>
 <path d={path} ref={trail} stroke="#1a7961" strokeWidth="7"/>
 </g>
 <g ref={dots}>{list.slice(1).map((name,i)=><g key={stops[i+1]}><title>{name}</title><circle r={count>9?6:11} fill={next>i+1?'#186451':'#ae401e'} stroke="white" strokeWidth="2"/>{count<=9&&<text y="4" fontSize="12" textAnchor="middle" fill="white">{i+2}</text>}</g>)}</g>
 <Pin/><Pin home/>
 <circle className="tgPulse" cx={index<3?59:357} cy={index<3?172:58} r="8" fill={index===4?'#186451':'#dc5428'}/>
 <g ref={rider} data-rider=""><Scooter/></g>
 </svg>
 <span className="tgBadge">{index===4?'Delivered':'Demo route'}</span>
 {index>0&&index<4&&<button type="button" className="tgZoom" aria-pressed={follow} onClick={()=>F(!follow)}>{follow?<Map/>:<LocateFixed/>}{follow?'Full route':'Follow rider'}</button>}
 </div>
 <div className="tgStop"><MapPin/><div><small>{index===4?'DELIVERED TO':next>=count?'NEXT · DROP-OFF':'PICKUP '+(next+1)+' OF '+count}</small><strong>{list[next]||dest}</strong></div></div>
 </div>
}
const styles=`
.tgMap{margin:12px 0;border:1px solid #f3dfcd;background:#fffaf5;border-radius:18px;overflow:hidden}
.tgFrame{position:relative;background:#f4eadc}
.tgFrame>svg{display:block;width:100%;height:auto;aspect-ratio:420/236}
.tgFrame .tgZoom,.tgBadge{position:absolute;display:flex;align-items:center;gap:5px;padding:6px 9px;border-radius:22px;font-size:11px;box-shadow:0 2px 9px #71372024;font-weight:650}
.tgFrame .tgZoom{right:7px;bottom:7px;background:white;color:#7e321e}
.tgZoom svg{width:14px;height:14px}
.tgBadge{top:7px;left:7px;background:#3e2b25;color:white;pointer-events:none}
.tgStop{display:flex;align-items:center;gap:10px;padding:12px;font-size:14px;overflow-wrap:anywhere}
.tgStop svg{color:#b14020}
.tgStop small{font-size:10px;letter-spacing:1px;color:#945037}
.tgFrame [data-rider]{filter:drop-shadow(0 2px 2px #54312036)}
.tgPulse{transform-box:fill-box;transform-origin:center;animation:tgPing 1.8s infinite}
@keyframes tgPing{from{opacity:.55}to{transform:scale(2.8);opacity:0}}
`
