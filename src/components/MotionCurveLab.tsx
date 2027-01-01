"use client";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import type {ImageCamera} from "../domain/camera";
import {sampleImageCamera,imageTransform,imageProgramFromPoses,staticImagePose} from "../engine/camera";
import {directorCamera,directorPose,holdMoveHold} from "../engine/montage";
import {Transport} from "../engine/transport";
import {demoAssetUrl} from "./demo-asset-url";
import styles from "./motion-curve-lab.module.css";

const now=()=>performance.now()/1000;
const curves=[
 {id:"linear",label:"Linear",detail:"Uniform velocity throughout the shot."},
 {id:"smooth",label:"Smoothstep",detail:"The previous continuous easing curve."},
 {id:"hold",label:"Hold · move · hold",detail:"Establish the photograph first; move once; settle into another still."},
 {id:"reveal",label:"Delayed revelation",detail:"A longer opening hold, then distinct acceleration and deceleration."},
] as const;
type CurveId=typeof curves[number]["id"];
const image="/demo/images/03-ballroom.jpg";
function progress(program:ImageCamera,time:number,zoom:number){return (sampleImageCamera(program,time).scale-1)/zoom;}
function path(program:ImageCamera,zoom:number){return Array.from({length:101},(_,i)=>`${i===0?"M":"L"} ${(28+344*i/100).toFixed(2)} ${(166-140*progress(program,program.duration*i/100,zoom)).toFixed(2)}`).join(" ");}
function Preview({label,program,time,enabled,testId}:{label:string;program:ImageCamera;time:number;enabled:boolean;testId:string}){
 const pose=enabled?sampleImageCamera(program,time):sampleImageCamera(program,0);
 const img=useRef<HTMLImageElement>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{if(img.current?.complete&&img.current.naturalWidth===0)setFailed(true);},[]);
 return <figure className={styles.preview} data-testid={testId}><div className={styles.image}>{failed?<p className={styles.unavailable} role="status">Original photograph unavailable.</p>:<img ref={img} onError={()=>setFailed(true)} src={demoAssetUrl(image)} alt="Original generated black-and-white abandoned ballroom" style={{transform:imageTransform(pose)}} draggable={false}/>}</div><figcaption><span>{label}</span><strong>{pose.scale.toFixed(3)}×</strong></figcaption></figure>;
}
export default function MotionCurveLab(){
 const [curve,setCurve]=useState<CurveId>("hold"),[duration,setDuration]=useState(12),[zoomPercent,setZoomPercent]=useState(20);
 const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(false),[override,setOverride]=useState(false);
 const zoom=zoomPercent/100;
 const transport=useMemo(()=>new Transport(duration),[duration]);
 const reference=useMemo(()=>imageProgramFromPoses(staticImagePose,directorPose(1+zoom),duration,"smooth"),[duration,zoom]);
 const program=useMemo(()=>{
   const target=directorPose(1+zoom);
   if(curve==="hold")return holdMoveHold(duration,staticImagePose,target,duration*.25,duration*.25);
   if(curve==="reveal")return directorCamera(duration,[
     {time:0,pose:staticImagePose,easing:"linear"},
     {time:duration*.42,pose:staticImagePose,easing:"ease-in"},
     {time:duration*.66,pose:directorPose(1+zoom*.35),easing:"ease-out"},
     {time:duration*.9,pose:target,easing:"linear"},
     {time:duration,pose:target,easing:"linear"},
   ]);
   return imageProgramFromPoses(staticImagePose,target,duration,curve);
 },[curve,duration,zoom]);
 const enabled=!reduced||override;
 useEffect(()=>{const q=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(q.matches);update();q.addEventListener("change",update);return()=>q.removeEventListener("change",update);},[]);
 useEffect(()=>{if(!playing)return;let raf=0;const tick=()=>{const t=transport.tick(now());setTime(t);if(transport.status==="ended"){setPlaying(false);return;}raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);},[playing,transport]);
 function seek(t:number){transport.seek(t,now());setTime(t);if(t>=duration)setPlaying(false);}
 function toggle(){if(playing){transport.pause(now());setTime(transport.position(now()));setPlaying(false);}else{if(transport.status==="ended")transport.seek(0,now());transport.play(now());setPlaying(true);}}
 function resizeTime(t:number){transport.stop(now());setPlaying(false);setTime(0);setDuration(t);}
 function download(){
   const blob=new Blob([JSON.stringify(program,null,2)+"\n"],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
   a.href=url;a.download="photographia-director-camera-v1.json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const graphX=28+344*time/duration,graphY=166-140*progress(program,time,zoom);
 const choice=curves.find(item=>item.id===curve)!;
 return <main className={styles.main}>
   <header className={styles.header}><Link href="/camera-lab">PM / CAMERA LAB ↖</Link><span>GENESIS 5.0 / DIRECTOR ENGINE</span><Link href="/cinema/montage">MONTAGE →</Link></header>
   <section className={styles.intro}><div><p className={styles.kicker}>EXPERIMENT / TIMING &amp; STILLNESS</p><h1>The shape of time.</h1><p>Two identical photographs, one clock. The camera moves when the shot demands it, not simply because time passes.</p></div><p className={styles.note}>2D ROSTRUM CAMERA<br/>An authored crop of an original synthetic photograph; no reconstructed depth.</p></section>
   <div className={styles.layout}>
     <section className={styles.pictures} aria-label="Synchronized camera comparisons"><Preview testId="curve-reference" label="REFERENCE / SMOOTHSTEP" program={reference} time={time} enabled={enabled}/><Preview testId="curve-selected" label={choice.label.toUpperCase()} program={program} time={time} enabled={enabled}/></section>
     <section className={styles.panel} aria-label="Motion curve editor">
       <div className={styles.panelTitle}><span>DIRECTOR CURVE</span><strong>{time.toFixed(2)} / {duration}s</strong></div>
       <div className={styles.curves} role="group" aria-label="Director curve">{curves.map(item=><button key={item.id} aria-pressed={curve===item.id} onClick={()=>setCurve(item.id)}>{item.label}</button>)}</div>
       <p className={styles.detail}>{choice.detail}</p>
       <svg className={styles.graph} viewBox="0 0 400 190" role="img" aria-label="Movement progression, solid selected curve versus dashed smoothstep">
         <path d="M28 26 V166 H372 M28 96 H372 M200 26 V166" stroke="#3d3d3d" fill="none" strokeWidth="1"/>
         <text x="26" y="16">100%</text><text x="28" y="184">0s</text><text textAnchor="end" x="372" y="184">{duration}s</text>
         <path d={path(reference,zoom)} stroke="#7b7771" strokeDasharray="5 5" strokeWidth="1.5" fill="none"/>
         <path d={path(program,zoom)} stroke="#f4eadb" strokeWidth="2.5" fill="none"/>
         {program.keyframes.map(k=><circle key={k.time} cx={28+344*k.time/duration} cy={166-140*(k.pose.scale-1)/zoom} r="3" fill="#ddd"/> )}
         <path d={`M${graphX} 26 V166`} stroke="#9e9a92" strokeWidth="1"/>
         <circle cx={graphX} cy={graphY} r="5" fill="#f4eadb" stroke="#121212" strokeWidth="1.5"/>
       </svg>
       <div className={styles.keyframeList} aria-label="Actual keyframes">{program.keyframes.map(k=><button key={k.time} onClick={()=>seek(k.time)} aria-label={`Seek keyframe ${k.time.toFixed(2)} seconds`}><strong>{k.time.toFixed(2)}s</strong><span>{k.pose.scale.toFixed(2)}× · {k.easing}</span></button>)}</div>
       <label className={styles.rangeLabel}>Shot duration <strong>{duration}s</strong><input type="range" min="4" max="20" step="1" value={duration} onChange={e=>resizeTime(Number(e.target.value))} aria-label="Shot duration"/></label>
       <label className={styles.rangeLabel}>Magnification <strong>{zoomPercent}%</strong><input type="range" min="8" max="35" step="1" value={zoomPercent} onChange={e=>setZoomPercent(Number(e.target.value))} aria-label="Magnification"/></label>
       <label className={styles.rangeLabel}>Time <strong>{time.toFixed(2)}s</strong><input type="range" min={0} max={duration} step=".01" value={time} onChange={e=>seek(Number(e.target.value))} aria-label="Director timeline"/></label>
       <div className={styles.actions}><button onClick={toggle} aria-label={playing?"Pause director preview":"Play director preview"}>{playing?"Ⅱ Pause":"▶ Play"}</button><button onClick={()=>seek(0)}>↺ Reset</button><button onClick={download}>Camera JSON ↓</button></div>
       {reduced&&<label className={styles.reduced}><input type="checkbox" checked={override} onChange={e=>setOverride(e.target.checked)}/> Show camera motion despite system preference</label>}
     </section>
   </div>
   <footer className={styles.footer}><span>Same photograph / shared time / deterministic keyframes</span><Link href="/cinema/montage">See cinematic edit →</Link></footer>
 </main>;
}
