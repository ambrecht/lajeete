"use client";
import { demoAssetUrl } from "./demo-asset-url";
import Link from "next/link";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import type {Asset,Project} from "../domain/project";
import {prepareAudioTrack} from "./prepare-audio-track";
import {createTimeline,frameAt,clampTime} from "../engine/timeline";
import {Transport} from "../engine/transport";
import {PhotoStage} from "./PhotoStage";
import {cinemaMotionVersion,cinemaPreparedChair,cinemaMotionDirection} from "../domain/cinema-motion";
import {CINEMA_MOTION_STORAGE_KEY,initialCinemaMotionPreference,cinemaMotionEnabled,parseCinemaMotionPreference,type CinemaMotionPreference} from "../engine/cinema-motion-preference";
import type {DisposalDiagnostics} from "../renderers/contracts";
import styles from "./cinema.module.css";

const now=()=>performance.now()/1000;
const timecode=(sec:number)=>`${String(Math.floor(sec/60)).padStart(2,"0")}:${String(Math.floor(sec%60)).padStart(2,"0")}`;
export default function Cinema({project}:{project:Project}){
  const timeline=useMemo(()=>createTimeline(project),[project]);
  const transport=useMemo(()=>new Transport(timeline.duration),[timeline]);
  const root=useRef<HTMLElement>(null);
  const audio=useRef<HTMLAudioElement>(null);
  const audioClock=useRef(false), generation=useRef(0), pending=useRef(false),pendingResume=useRef(false),trackRequest=useRef<AbortController|null>(null);
  const [time,setTime]=useState(0),[isPlaying,setPlaying]=useState(false),[busy,setBusy]=useState(false);
  const [muted,setMuted]=useState(false),[captions,setCaptions]=useState(true),[loop,setLoop]=useState(false),[rate,setRate]=useState(1);
  const loopRef=useRef(loop); loopRef.current=loop;
  const [notice,setNotice]=useState(""),[reduced,setReduced]=useState(false),[active,setActive]=useState(true);
  const hideTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const frame=frameAt(timeline,time);
  const hybrid=project.scenes.some(scene=>scene.type==="multiplane");
  const photographicFilm=project.id==="pm-demo-001";
  const [motionPreference,setMotionPreference]=useState<CinemaMotionPreference>("auto");
  const [motionReady,setMotionReady]=useState(false);
  const motionActive=motionReady&&cinemaMotionEnabled(motionPreference,reduced);
  const reduceForPresentation=photographicFilm?!motionActive:reduced;
  const motionDirection=frame.primary.scene.type==="photograph"?cinemaMotionDirection[frame.primary.scene.assetId]??"STILL SHOT":"STILL";
  const motionStatus=!motionReady?"AUTO · LOADING":motionActive?`${motionPreference==="on"?"AN / ON":"AUTO · ON"} · ${motionDirection}`:motionPreference==="off"?"AUS / OFF · STILL": "AUTO · SYSTEM STILL";
  const [spatialEnabled,setSpatialEnabled]=useState(false);
  const reportSpatialDisposal=useCallback((sceneId:string,diagnostics:DisposalDiagnostics)=>{
    const node=root.current;if(node){
      node.dataset.lastSpatialReleaseScene=sceneId;
      node.dataset.lastSpatialReleaseTextures=String(diagnostics.textures);
      node.dataset.lastSpatialReleaseGeometries=String(diagnostics.geometries);
    }
  },[]);
  const audioAsset=project.assets.find(a=>a.id===project.audio?.assetId);
  const audioTracks=project.audio?project.assets.filter(a=>a.type==="audio"&&(a.id===project.audio?.assetId||a.id==="noir-track"||a.id==="guide-track")):[];
  const [selectedTrack,setSelectedTrack]=useState(project.audio?.assetId??"");
  const selectedAudio=audioTracks.find(a=>a.id===selectedTrack)??audioAsset;

  useEffect(()=>{
    const query=matchMedia("(prefers-reduced-motion: reduce)");
    const update=()=>setReduced(query.matches);
    update();query.addEventListener("change",update);
    return ()=>query.removeEventListener("change",update);
  },[]);
  useEffect(()=>{
    if(!photographicFilm)return;
    let saved:string|null=null;
    try{saved=localStorage.getItem(CINEMA_MOTION_STORAGE_KEY);}catch{/* preference remains usable in memory */}
    const query=new URLSearchParams(window.location.search).get("motion");
    setMotionPreference(initialCinemaMotionPreference(query,saved));setMotionReady(true);
  },[photographicFilm]);
  const changeMotionPreference=(raw:string)=>{
    const value=parseCinemaMotionPreference(raw);if(!value)return;
    setMotionPreference(value);
    try{localStorage.setItem(CINEMA_MOTION_STORAGE_KEY,value);}catch{/* explicit in-memory choice still works */}
    // A manually selected value supersedes a one-visit URL option. Preserve
    // unrelated query parameters and the existing Next history state.
    try{const url=new URL(window.location.href);if(url.searchParams.has("motion")){url.searchParams.delete("motion");window.history.replaceState(window.history.state,"",url);}}catch{/* no reload needed */}
    reveal();
  };
  useEffect(()=>{
    const element=audio.current;
    if(element&&project.audio)element.volume=project.audio.volume;
  },[project]);
  useEffect(()=>{
    const next=timeline.clips[frame.primary.index+1]?.scene;
    if(next?.type==="photograph"){
      const src=project.assets.find(a=>a.id===next.assetId)?.src;
      if(src){const img=new Image();img.src=demoAssetUrl(src);}
    }
  },[frame.primary.index,project,timeline]);

  const reveal=useCallback(()=>{
    setActive(true);
    if(hideTimer.current)clearTimeout(hideTimer.current);
    hideTimer.current=setTimeout(()=>setActive(false),2800);
  },[]);
  useEffect(()=>()=>{if(hideTimer.current)clearTimeout(hideTimer.current);},[]);

  const start=useCallback(async()=>{
    if(pending.current||transport.status==="playing") return;
    if(transport.status==="ended")transport.seek(0,now());
    const token=++generation.current;
    pending.current=true;pendingResume.current=true;setBusy(true);setNotice("");reveal();
    const element=audio.current;
    audioClock.current=false;
    const position=transport.position(now());
    if(element && audioAsset){
      try{
        element.currentTime=position;
        element.playbackRate=transport.playbackRate;
        await element.play();
        if(token!==generation.current)return;
        audioClock.current=true;
        transport.seek(element.currentTime,now());
      }catch{
        if(token!==generation.current)return;
        element.pause();
        setNotice("Sound unavailable. Silent playback remains available with captions.");
      }
    }
    if(token!==generation.current)return;
    pending.current=false;pendingResume.current=false;setBusy(false);
    transport.play(now());setTime(transport.position(now()));setPlaying(true);
  },[audioAsset,transport,reveal]);

  const pause=useCallback(()=>{
    ++generation.current;trackRequest.current?.abort();trackRequest.current=null;pending.current=false;pendingResume.current=false;setBusy(false);
    const element=audio.current;
    if(audioClock.current&&element)transport.sync(element.currentTime,now());
    element?.pause();audioClock.current=false;
    transport.pause(now());setTime(transport.position(now()));setPlaying(false);reveal();
  },[transport,reveal]);

  useEffect(()=>{
    if(!isPlaying)return;
    let request=0;
    const tick=()=>{
      const timestamp=now(),element=audio.current;
      if(audioClock.current&&element){
        if(element.error || (element.ended && element.currentTime<timeline.duration-.1)){
          audioClock.current=false;
          transport.sync(element.currentTime,timestamp);
          if(transport.status!=="playing")transport.play(timestamp);
          setNotice("Sound ended or failed early. Continuing silently.");
        }else transport.sync(element.currentTime,timestamp);
      }
      const value=transport.tick(timestamp);
      setTime(value);
      if(transport.status==="ended"){
        if(loopRef.current){
          transport.seek(0,timestamp);
          if(audioClock.current&&element){
            element.currentTime=0;
            void element.play().catch(()=>{audioClock.current=false;setNotice("Sound unavailable. Continuing silently.");});
          }
          transport.play(timestamp);setTime(0);
        }else{
          element?.pause();audioClock.current=false;setPlaying(false);return;
        }
      }
      request=requestAnimationFrame(tick);
    };
    request=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(request);
  },[isPlaying,timeline.duration,transport]);

  useEffect(()=>()=>{++generation.current;trackRequest.current?.abort();},[]);
  const seek=useCallback((value:number)=>{
    const target=clampTime(value,timeline.duration);
    const element=audio.current;
    if(pending.current){++generation.current;trackRequest.current?.abort();trackRequest.current=null;pending.current=false;pendingResume.current=false;setBusy(false);element?.pause();}
    if(element){try{element.currentTime=target;}catch{/* fallback clock */}}
    transport.seek(target,now());setTime(target);
    if(target>=timeline.duration){element?.pause();audioClock.current=false;setPlaying(false);}
    reveal();
  },[timeline.duration,transport,reveal]);

  const selectTrack=useCallback(async(asset:Asset)=>{
    const element=audio.current;
    if(!element||asset.id===selectedTrack)return;
    const resume=transport.status==="playing"||pendingResume.current;
    if(audioClock.current)transport.sync(element.currentTime,now());
    const position=transport.position(now()),token=++generation.current;
    trackRequest.current?.abort();
    const controller=new AbortController();trackRequest.current=controller;
    pending.current=true;pendingResume.current=resume;setBusy(true);setNotice("");reveal();
    audioClock.current=false;element.pause();transport.pause(now());setTime(position);setPlaying(false);
    setSelectedTrack(asset.id);
    // Keep the original JSX source stable; changing the native source here owns
    // the same element, current timeline and preserved mute/volume/rate.
    element.src=demoAssetUrl(asset.src);element.load();element.playbackRate=transport.playbackRate;
    try{
      await prepareAudioTrack(element,position,controller.signal);
      if(token!==generation.current)return;
      if(resume&&position<timeline.duration){
        await element.play();
        if(token!==generation.current)return;
        audioClock.current=true;transport.seek(element.currentTime,now());
      }
    }catch{
      if(token!==generation.current)return;
      element.pause();setNotice("Sound unavailable. Silent playback remains available with captions.");
    }
    if(token!==generation.current)return;
    trackRequest.current=null;pending.current=false;pendingResume.current=false;setBusy(false);
    if(resume&&position<timeline.duration){transport.play(now());setTime(transport.position(now()));setPlaying(true);}
  },[selectedTrack,transport,timeline.duration,reveal]);

  const switchPlay=useCallback(()=>{if(transport.status==="playing"||pending.current)pause();else void start();},[pause,start,transport]);
  const changeRate=(value:number)=>{
    if(audioClock.current&&audio.current)transport.sync(audio.current.currentTime,now());
    transport.rateChange(value,now());
    if(audio.current)audio.current.playbackRate=value;
    setRate(value);
  };
  const full=useCallback(async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(root.current?.requestFullscreen)await root.current.requestFullscreen();
      else setNotice("Fullscreen is unavailable in this browser; the cinema view remains fitted.");
    }catch{setNotice("Fullscreen is unavailable in this browser; the cinema view remains fitted.");}
  },[]);
  useEffect(()=>{
    const handle=(event:KeyboardEvent)=>{
      if(event.altKey||event.metaKey||event.ctrlKey||event.repeat||!(event.target instanceof HTMLElement)||event.target.closest("button,input,select,a,textarea,[contenteditable=true]"))return;
      if(event.code==="Space"){event.preventDefault();switchPlay();}
      else if(event.key==="ArrowLeft"){event.preventDefault();seek(transport.position(now())-5);}
      else if(event.key==="ArrowRight"){event.preventDefault();seek(transport.position(now())+5);}
      else if(event.key.toLowerCase()==="f")void full();
      else if(event.key.toLowerCase()==="m")setMuted(v=>!v);
      else if(event.key.toLowerCase()==="c")setCaptions(v=>!v);
    };
    window.addEventListener("keydown",handle);return ()=>window.removeEventListener("keydown",handle);
  },[full,seek,switchPlay,transport]);

  return <main ref={root} className={styles.cinema} data-playing={isPlaying} data-spatial-enabled={hybrid||photographicFilm?spatialEnabled:undefined} data-motion-version={photographicFilm?cinemaMotionVersion:undefined} data-motion-preference={photographicFilm?motionPreference:undefined} data-motion-effective={photographicFilm?String(motionActive):undefined} data-system-reduced={photographicFilm?String(reduced):undefined} onPointerMove={reveal} data-controls={isPlaying&&!active?"hidden":"visible"}>
    <header className={styles.header}><Link href="/">PM / 01 <span>↖</span></Link><div className={styles.headerTitle}><span className={styles.headerMode}>{hybrid?"SPATIAL STUDY":"CINEMA"}</span><strong>{project.title}</strong></div>{hybrid?<Link href="/camera-lab/multiplane">CAMERA LAB <span>→</span></Link>:<div className={styles.headerRight}><Link href="/reader">PHOTO-ROMAN <span>→</span></Link>{photographicFilm&&<div className={styles.motionPanel}>
        <label><span>KAMERA / MOTION</span><select aria-label="Camera motion" title="Kamerabewegung / Camera motion" value={motionPreference} onChange={e=>changeMotionPreference(e.target.value)}><option value="auto">AUTO</option><option value="on">AN / ON</option><option value="off">AUS / OFF</option></select></label>
        <span className={styles.motionState} data-testid="cinema-motion-status" role="status">{motionStatus}</span>
      </div>}</div>}</header>
    <section className={styles.screen} aria-label="Photographic film">
      <PhotoStage project={project} frame={frame} reducedMotion={reduceForPresentation} spatialEnabled={(hybrid||photographicFilm)&&spatialEnabled} onSpatialDisposed={hybrid||photographicFilm?reportSpatialDisposal:undefined} preparedChair={photographicFilm?cinemaPreparedChair:undefined}/>
      {!isPlaying&&time===0&&<button className={styles.initialPlay} onClick={()=>void start()} aria-label="Start film" disabled={busy}><span aria-hidden="true">▶</span><span>{busy?"LOADING SOUND":"START FILM"}</span></button>}
      {captions&&frame.primary.scene.caption&&<div className={styles.caption} data-testid="caption">{frame.primary.scene.caption}</div>}
      {time>=timeline.duration&&<div className={styles.endTitle}>{hybrid?project.title.toUpperCase():"THE HOUSE OF MEMORY"} <button onClick={()=>void start()}>Watch again ↻</button></div>}
    </section>
    {audioAsset&&<audio ref={audio} src={demoAssetUrl(audioAsset.src)} preload="auto" muted={muted} aria-label={selectedAudio?.label??"Original soundtrack"} data-track={selectedTrack}/>}
    <footer className={styles.controls}>
      <input className={styles.scrubber} type="range" min="0" max={timeline.duration} step=".01" value={time} onChange={e=>seek(Number(e.target.value))} aria-label="Seek film timeline"/>
      <div className={styles.controlRow}>
        <div className={styles.transport}>
          <button onClick={switchPlay} aria-label={isPlaying||busy?"Pause film":"Play film"}>{isPlaying||busy?"Ⅱ":"▶"}</button>
          <button onClick={()=>seek(0)} aria-label="Restart film">↺</button>
          <button onClick={()=>seek(timeline.clips[Math.max(0,frame.primary.index-1)].start)} aria-label="Previous scene">|‹</button>
          <button onClick={()=>seek(timeline.clips[Math.min(timeline.clips.length-1,frame.primary.index+1)].start)} aria-label="Next scene">›|</button>
          <span className={styles.clock} data-testid="timecode">{timecode(time)} / {timecode(timeline.duration)}</span>
        </div>
        <div className={styles.chapter}><span>{String(frame.primary.index+1).padStart(2,"0")} / {String(timeline.clips.length).padStart(2,"0")}</span><strong>{frame.primary.scene.title}</strong></div>
        <div className={styles.options}>
          {hybrid?<button onClick={()=>setSpatialEnabled(v=>!v)} aria-label="Enable spatial rendering" aria-pressed={spatialEnabled}>SPAT {spatialEnabled?"ON":"OFF"}</button>:<button onClick={()=>setMuted(v=>!v)} aria-label="Mute sound" aria-pressed={muted}>SND {muted?"OFF":"ON"}</button>}
          {photographicFilm&&<button title="Optional prepared two-plane chair shot; defaults to moving 2D photograph" onClick={()=>setSpatialEnabled(v=>!v)} aria-label="Enable prepared chair spatial shot" aria-pressed={spatialEnabled}>3D {spatialEnabled?"ON":"OFF"}</button>}
          {audioTracks.length>1&&<select aria-label="Narration track" value={selectedTrack} onChange={e=>{const asset=audioTracks.find(a=>a.id===e.target.value);if(asset)void selectTrack(asset);}}>{audioTracks.map(asset=><option key={asset.id} value={asset.id}>{asset.id==="noir-track"?"NOIR":asset.id==="guide-track"?"GUIDE":asset.label}</option>)}</select>}
          <button onClick={()=>setCaptions(v=>!v)} aria-label="Toggle captions" aria-pressed={captions}>CC</button>
          <button onClick={()=>setLoop(v=>!v)} aria-label="Toggle loop" aria-pressed={loop}>↻</button>
          <select aria-label="Playback speed" value={rate} onChange={e=>changeRate(Number(e.target.value))}><option value={.5}>0.5×</option><option value={1}>1×</option><option value={1.5}>1.5×</option></select>
          <button onClick={()=>void full()} aria-label="Fullscreen">⛶</button>
        </div>
      </div>
      {notice&&<p className={styles.notice} role="status">{notice}</p>}
      <div className={styles.credit}>{hybrid?"GENESIS 3.1 · SILENT MIXED STUDY · AUTHORED TWO-PLANE PROJECTION / STATIC FALLBACK":selectedTrack==="noir-track"?"ORIGINAL GENERATED PHOTOGRAPHS · NOIR / SYNTHETIC STOCK VOICE · NO MUSIC":"ORIGINAL GENERATED PHOTOGRAPHS · GUIDE / SYNTHETIC VOICE + NON-MUSICAL AMBIENCE"}</div>
    </footer>
  </main>;
}
