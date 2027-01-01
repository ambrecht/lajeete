"use client";
import { demoAssetUrl } from "./demo-asset-url";
import Link from "next/link";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import type {Easing,ImagePose} from "../domain/camera";
import {constrainImagePose,createImagePreset,imagePresets,imageProgramFromPoses,imageTransform,sampleImageCamera,staticImagePose,type ImagePreset} from "../engine/camera";
import {Transport} from "../engine/transport";
import styles from "./camera-lab.module.css";

const photo=demoAssetUrl("/demo/images/03-ballroom.jpg");
const assetAlt="Original synthetic monochrome photograph of an empty ballroom";
const now=()=>performance.now()/1000;
const easings:{id:Easing;label:string}[]=[{id:"linear",label:"Linear"},{id:"smooth",label:"Smoothstep"},{id:"ease-in",label:"Ease in"},{id:"ease-out",label:"Ease out"},{id:"hold",label:"Hold until cut"}];

function LabImage({pose,label,testId}:{pose:ImagePose;label:string;testId:string}){
  const [unavailable,setUnavailable]=useState(false);
  const image=useRef<HTMLImageElement>(null);
  useEffect(()=>{const img=image.current;if(img?.complete&&img.naturalWidth===0)setUnavailable(true);},[]);
  return <figure className={styles.figure}>
    <figcaption>{label}</figcaption>
    <div className={styles.frame} data-testid={testId}>
      {unavailable?<div className={styles.fallback} role="status">Image unavailable<br/>{assetAlt}</div>:<img ref={image} src={photo} alt={assetAlt} style={{transform:imageTransform(pose)}} draggable={false} onError={()=>setUnavailable(true)}/>}
    </div>
  </figure>;
}
export default function CameraLab(){
  const [preset,setPreset]=useState<ImagePreset|"custom">("static");
  const [duration,setDuration]=useState(7);
  const [curve,setCurve]=useState<Easing>("smooth");
  const [from,setFrom]=useState<ImagePose>(staticImagePose),[to,setTo]=useState<ImagePose>(staticImagePose);
  const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(false);
  const program=useMemo(()=>imageProgramFromPoses(from,to,duration,curve),[from,to,duration,curve]);
  const transport=useMemo(()=>new Transport(duration),[duration]);
  const pose=sampleImageCamera(program,time);
  const displayPose=reduced?staticImagePose:pose;

  useEffect(()=>{
    const q=matchMedia("(prefers-reduced-motion: reduce)");
    const update=()=>setReduced(q.matches);update();q.addEventListener("change",update);
    return()=>q.removeEventListener("change",update);
  },[]);
  useEffect(()=>{
    if(!playing)return;
    let id=0;
    const tick=()=>{setTime(transport.tick(now()));if(transport.status==="ended"){setPlaying(false);return;}id=requestAnimationFrame(tick);};
    id=requestAnimationFrame(tick);return()=>cancelAnimationFrame(id);
  },[playing,transport]);

  const seek=useCallback((seconds:number)=>{transport.seek(seconds,now());setTime(transport.position(now()));if(transport.status==="ended")setPlaying(false);},[transport]);
  const toggle=useCallback(()=>{
    if(transport.status==="playing"){transport.pause(now());setTime(transport.position(now()));setPlaying(false);}
    else{transport.play(now());setTime(transport.position(now()));setPlaying(true);}
  },[transport]);

  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!(e.target instanceof HTMLElement)||e.target.closest("button,a,input,select,textarea,[contenteditable=true]"))return;
      if(e.code==="Space"){e.preventDefault();toggle();}
      if(e.key==="ArrowLeft"){e.preventDefault();seek(transport.position(now())-.25);}
      if(e.key==="ArrowRight"){e.preventDefault();seek(transport.position(now())+.25);}
    };
    window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);
  },[seek,toggle,transport]);

  function choose(id:ImagePreset){
    const p=createImagePreset(id,duration,curve);
    setFrom(p.keyframes[0].pose);setTo(p.keyframes[1].pose);setPreset(id);
    transport.stop(now());setPlaying(false);setTime(0);
  }
  function changeDuration(value:number){
    const safe=Math.min(20,Math.max(2,Number.isFinite(value)?value:7));
    transport.stop(now());setPlaying(false);setTime(0);setDuration(safe);
  }
  function changePose(which:"from"|"to",key:keyof ImagePose,value:number){
    (which==="from"?setFrom:setTo)(current=>constrainImagePose({...current,[key]:value}));setPreset("custom");
  }
  function download(){
    const blob=new Blob([JSON.stringify(program,null,2)+"\n"],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="photographia-camera-v1.json";document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  return <main className={styles.lab}>
    <header className={styles.nav}><Link href="/">PM / 02 ↖</Link><span>CAMERA LAB / GENESIS 2.0</span><Link href="/cinema">CINEMA →</Link></header>
    <section className={styles.intro}>
      <div><p className={styles.label}>EXPERIMENT A / PHOTOGRAPHIC CAMERA</p><h1>The moving still.</h1><p className={styles.lead}>One photograph. Two fields of view. A fixed frame against a mathematically controlled digital crop.</p></div>
      <div className={styles.note}><strong>2D IMAGE-PLANE PROJECTION</strong><p>No reconstructed depth, optical dolly, perspective change or generated hidden pixels. Every frame is deterministic at its own project time.</p></div>
    </section>
    <section className={styles.comparison} aria-label="Camera comparison">
      <LabImage label="01 / STATIC ORIGINAL" pose={staticImagePose} testId="camera-static"/>
      <LabImage label={`02 / ${preset==="custom"?"CUSTOM KEYFRAMES":imagePresets.find(p=>p.id===preset)?.label.toUpperCase()}`} pose={displayPose} testId="camera-projected"/>
    </section>
    {reduced&&<p role="status" className={styles.reduced}>Reduced-motion preference active. Preview remains still; numerical camera pose and export remain available.</p>}
    <section className={styles.controls}>
      <div className={styles.scrubArea}>
        <div className={styles.playrow}><button onClick={toggle} aria-label={playing?"Pause camera":"Play camera"}>{playing?"Ⅱ Pause":"▶ Play"}</button><button onClick={()=>seek(0)} aria-label="Restart camera">↺ Reset time</button><span data-testid="camera-time">{time.toFixed(2)} / {duration.toFixed(2)} s</span></div>
        <input type="range" min="0" max={duration} step=".01" value={time} onChange={e=>seek(Number(e.target.value))} aria-label="Camera timeline"/>
        <div className={styles.measure}><span>scale <strong data-testid="camera-scale">{pose.scale.toFixed(3)}×</strong></span><span>center x <strong>{pose.centerX.toFixed(3)}</strong></span><span>center y <strong>{pose.centerY.toFixed(3)}</strong></span></div>
      </div>
      <div className={styles.selectors}>
        <label>Movement<select aria-label="Camera preset" value={preset} onChange={e=>choose(e.target.value as ImagePreset)}><option value="custom" disabled>Custom keyframes</option>{imagePresets.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
        <label>Easing<select aria-label="Camera easing" value={curve} onChange={e=>setCurve(e.target.value as Easing)}>{easings.map(e=><option key={e.id} value={e.id}>{e.label}</option>)}</select></label>
        <label>Duration<select aria-label="Camera duration" value={duration} onChange={e=>changeDuration(Number(e.target.value))}>{[2,4,7,10,15,20].map(v=><option key={v} value={v}>{v} s</option>)}</select></label>
      </div>
    </section>
    <details className={styles.inspector} open>
      <summary>KEYFRAME INSPECTOR / TWO KEYFRAMES</summary>
      <div className={styles.keyframes}>
        {([{key:"from",pose:from,time:0},{key:"to",pose:to,time:duration}] as const).map(({key,pose,time:t})=><fieldset key={key}><legend>{key==="from"?"01 / START":"02 / END"} · {t.toFixed(2)} s</legend>
          {([{prop:"scale",name:"Scale",min:1,max:2,step:.01},{prop:"centerX",name:"Center X",min:.5/pose.scale,max:1-.5/pose.scale,step:.001},{prop:"centerY",name:"Center Y",min:.5/pose.scale,max:1-.5/pose.scale,step:.001}] as const).map(({prop,name,min,max,step})=><label key={prop}><span>{name} <small>{pose[prop].toFixed(3)}</small></span><input type="range" aria-label={`${key==="from"?"Start":"End"} ${name}`} min={min} max={max} step={step} value={pose[prop]} disabled={min===max} onChange={e=>changePose(key,prop,Number(e.target.value))}/></label>)}
          </fieldset>)}
      </div>
      <div className={styles.export}><p>Camera program v1 · image-normalized center coordinates · seconds · crop edges constrained.</p><button onClick={download}>Download camera JSON ↓</button></div>
    </details>
    <section className={styles.future} aria-label="Other rendering experiments"><h2>Other rendering experiments</h2><p><Link href="/camera-lab/ballroom-spatial">Same-shot ballroom B + C comparison →</Link> · A–E now share an original ballroom reference; earlier chair studies remain independent. <Link href="/camera-lab/motion-curves">Director curve lab / Hold–Move–Hold →</Link></p><div>
      <Link href="/camera-lab/multiplane" className={styles.available}><span>Experimental / available</span><h3>B / Multiplane →</h3><p>Genuine WebGL2 two-plane parallax, manually prepared original chair frame (different source), static fallback. Includes link to the mixed Cinema study.</p></Link>
      <Link href="/camera-lab/depth-projection" className={styles.available}><span>Experimental / available</span><h3>C / Authored depth →</h3><p>Actual calibrated depth mesh from authored chair grid (different source), not inferred hidden geometry.</p></Link>
      <Link href="/camera-lab/gaussian" className={styles.available}><span>Experimental / available</span><h3>D / Gaussian splat →</h3><p>Actual Spark renderer on the original ballroom, manually authored Gaussian planes, not inference. Compatible local PLY import.</p></Link>
      <Link href="/camera-lab/video" className={styles.available}><span>Experimental / available</span><h3>E / Native video →</h3><p>Same ballroom prepared authored video, actual compatible local MP4/WebM import. No generative-video provider.</p></Link>
    </div></section>
  </main>;
}
