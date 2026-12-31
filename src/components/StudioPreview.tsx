"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import type {Project} from "../domain/project";
import {createTimeline,frameAt,sceneCameraPose} from "../engine/timeline";
import {Transport} from "../engine/transport";
import {imageTransform} from "../engine/camera";
import {StudioRaster} from "./StudioRaster";
import type {StudioProject,StudioSnapshot} from "../domain/studio";
import {hasSceneSound,soundEvents,SceneSoundClock} from "../engine/studio-audio";
import type {StudioTimelineBridge} from "../engine/studio-timeline-bridge";
import styles from "./studio.module.css";
const now=()=>performance.now()/1000;
export function StudioPreview({project,metadata,media,spatialEnabled,onSpatialToggle,bridge}:{project:Project;metadata:StudioProject;media:StudioSnapshot["media"];spatialEnabled:boolean;onSpatialToggle:()=>void;bridge:StudioTimelineBridge}){
 const timeline=useMemo(()=>createTimeline(project),[project]),transport=useMemo(()=>new Transport(timeline.duration),[timeline]);
 const mixed=hasSceneSound(metadata),sound=useRef<SceneSoundClock|null>(null);
 const [soundCount,setSoundCount]=useState(0);
 const audio=useRef<HTMLAudioElement>(null),clockAudio=useRef(false),generation=useRef(0),pending=useRef(false);
 const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[busy,setBusy]=useState(false),[reduced,setReduced]=useState(false),[notice,setNotice]=useState(""),[spatialStatus,setSpatialStatus]=useState("");
 const hasSpatial=metadata.scenes.some(s=>!!s.spatial);
 const audioAsset=project.assets.find(a=>a.id===project.audio?.assetId),frame=frameAt(timeline,time);
 const currentSpatial=frame.layers.some(l=>metadata.scenes.some(s=>s.id===l.clip.scene.id&&!!s.spatial));
 useEffect(()=>{const q=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(q.matches);update();q.addEventListener("change",update);return()=>q.removeEventListener("change",update);},[]);
 useEffect(()=>{if(audio.current&&project.audio)audio.current.volume=project.audio.volume;},[project.audio]);
 const pause=useCallback(()=>{
  generation.current++;pending.current=false;setBusy(false);const el=audio.current;
  if(sound.current?.running)transport.sync(sound.current.position,now());sound.current?.stop();setSoundCount(0);
  if(clockAudio.current&&el)transport.sync(el.currentTime,now());el?.pause();clockAudio.current=false;transport.pause(now());setTime(transport.position(now()));setPlaying(false);
 },[transport]);
 const start=useCallback(async()=>{
  if(pending.current||transport.status==="playing")return;if(transport.status==="ended")transport.seek(0,now());
  const token=++generation.current;pending.current=true;setBusy(true);setNotice("");const el=audio.current;clockAudio.current=false;
  const position=transport.position(now());
  if(mixed){
   try{const c=sound.current??(sound.current=new SceneSoundClock(metadata,media,soundEvents(metadata,timeline)));const ok=await c.start(position,()=>token===generation.current);if(token!==generation.current)return;if(!ok)throw Error("Audio clock unavailable");setSoundCount(c.scheduled);}
   catch(error){if(token!==generation.current)return;sound.current?.dispose();sound.current=null;setSoundCount(0);setNotice("Scene sound unavailable; silent preview remains available. "+(error instanceof Error?error.message:"Audio output or decoder failed."));}
  }else if(el&&audioAsset){
   try{
    if(!Number.isFinite(el.duration)||position<el.duration-.01){el.currentTime=position;await el.play();if(token!==generation.current)return;clockAudio.current=true;transport.seek(el.currentTime,now());}
   }catch{if(token!==generation.current)return;el.pause();setNotice("Audio unavailable; silent preview remains available.");}
  }
  if(token!==generation.current)return;pending.current=false;setBusy(false);transport.play(now());setTime(transport.position(now()));setPlaying(true);
 },[audioAsset,transport,mixed,metadata,media,timeline]);
 const toggle=useCallback(()=>{if(pending.current||transport.status==="playing")pause();else void start()},[pause,start,transport]);
 const seek=useCallback((target:number)=>{
  const t=Math.max(0,Math.min(timeline.duration,Number.isFinite(target)?target:0)),el=audio.current;
  if(pending.current){generation.current++;pending.current=false;setBusy(false);el?.pause();}
  if(sound.current?.running){if(t>=timeline.duration){sound.current.stop();setSoundCount(0);}else{try{sound.current.schedule(t);setSoundCount(sound.current.scheduled);}catch{sound.current.dispose();sound.current=null;setSoundCount(0);setNotice("Scene sound unavailable; silent preview remains available.");}}}
  if(el){try{el.currentTime=Math.min(t,Number.isFinite(el.duration)?el.duration:t);}catch{}if(t>=el.duration&&clockAudio.current){el.pause();clockAudio.current=false;}}
  transport.seek(t,now());setTime(t);if(t>=timeline.duration){el?.pause();clockAudio.current=false;setPlaying(false);}
 },[timeline.duration,transport]);
 useEffect(()=>bridge.connect(seek),[bridge,seek]);
 useEffect(()=>{bridge.publish(time);},[bridge,time]);
 useEffect(()=>{
  if(!playing)return;let raf=0;
  const tick=()=>{const el=audio.current,timestamp=now();
   if(sound.current?.running)transport.sync(sound.current.position,timestamp);
   else if(sound.current&&sound.current.scheduled){sound.current.dispose();sound.current=null;setSoundCount(0);setNotice("Scene sound interrupted; continuing silently.");}
   if(clockAudio.current&&el){
    if(el.error||(el.ended&&el.currentTime<timeline.duration-.01)){clockAudio.current=false;transport.sync(el.currentTime,timestamp);if(transport.status!=="playing")transport.play(timestamp);setNotice("Audio ended; continuing silently.");}
    else transport.sync(el.currentTime,timestamp);
   }
   const t=transport.tick(timestamp);setTime(t);
   if(transport.status==="ended"){sound.current?.stop();setSoundCount(0);el?.pause();clockAudio.current=false;setPlaying(false);return;}raf=requestAnimationFrame(tick);
  };raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);
 },[playing,timeline.duration,transport]);
 useEffect(()=>{const el=audio.current;return()=>{generation.current++;sound.current?.dispose();sound.current=null;el?.pause();};},[]);
 return <section className={styles.preview} aria-label="Studio film preview" tabIndex={0} onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.code==="Space"){e.preventDefault();toggle()}if(e.key==="ArrowLeft"){e.preventDefault();seek(time-.25)}if(e.key==="ArrowRight"){e.preventDefault();seek(time+.25)}}}>
  <div className={styles.panelTitle}><span>FILM PREVIEW</span><span>{reduced?"REDUCED MOTION / STATIC":currentSpatial?(spatialStatus.startsWith("Actual WebGL2")?"WEBGL2 PLANES / LOCAL":"SPATIAL SCENE / STILL"):"2D CAMERA / LOCAL"}</span></div>
  <div className={styles.previewFrame} data-testid="studio-stage" data-time={time.toFixed(3)} data-scene={frame.primary.scene.id} data-layer-count={frame.layers.length}>
   <StudioRaster project={project} metadata={metadata} media={media} frame={frame} reduced={reduced} spatialEnabled={spatialEnabled} onSpatialStatus={setSpatialStatus}/>
   {frame.layers.map(l=><span hidden key={l.clip.scene.id} data-testid="studio-preview-layer" data-scene={l.clip.scene.id} data-opacity={l.opacity} data-transform={imageTransform(sceneCameraPose(l,reduced))}/>)}
   {!!frame.primary.scene.caption&&<p className={styles.previewCaption}>{frame.primary.scene.caption}</p>}
  </div>
  {!mixed&&audioAsset&&<audio ref={audio} src={audioAsset.src} preload="metadata" aria-label="Studio local audio" data-testid="studio-audio"/>}
  <div className={styles.transport}><button type="button" onClick={toggle} aria-label={playing||busy?"Pause Studio preview":"Play Studio preview"}>{playing||busy?"Ⅱ Pause":"▶ Play"}</button><button type="button" onClick={()=>seek(0)}>↺ Reset</button><span data-testid="studio-time">{time.toFixed(2)} / {timeline.duration.toFixed(2)} s</span><span>{frame.primary.scene.title}</span></div>
  <input type="range" min={0} max={timeline.duration} step=".01" value={time} onChange={e=>seek(Number(e.target.value))} aria-label="Studio preview timeline"/>
  {hasSpatial&&<div className={styles.transport}><button aria-pressed={spatialEnabled} onClick={onSpatialToggle}>{spatialEnabled?"Release spatial preview":"Activate spatial preview"}</button><span role="status" data-testid="studio-spatial-status">{spatialStatus||"Spatial scene not currently visible."}</span></div>}
  {mixed&&<p role="status" data-testid="studio-scene-sound" data-scheduled={soundCount} data-clock={sound.current?.running?"audio":"silent"}>{sound.current?.running?`LOCAL AUDIO CLOCK / ${soundCount} scheduled clips`:busy?"LOCAL SCENE SOUND / activating…":"LOCAL SCENE SOUND / ready on Play"}</p>}
  {notice&&<p role="status">{notice}</p>}
 </section>
}
