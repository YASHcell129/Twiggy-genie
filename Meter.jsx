import React from 'react'
// CSS animates the meter. SpeechRecognition is the only microphone owner.
export default function Meter({phase}){
 return <div className="aurora"><div key={phase}>{[12,26,39,20,34,22,11].map((height,i)=><span key={i} style={{height,animationDelay:-i*.13+'s'}}/>)}</div></div>
}
