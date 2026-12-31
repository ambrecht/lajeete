"use client";
import { demoAssetUrl } from "./demo-asset-url";
import {useEffect,useRef,useState} from "react";
import type {WorldCamera} from "../domain/camera";
import type {Asset} from "../domain/project";
import {matchedReferenceScale} from "../engine/spatial-demo";
import type {SceneRenderer,RendererDiagnostics,DisposalDiagnostics} from "../renderers/contracts";
import styles from "./spatial-scene-layer.module.css";

type Status="disabled"|"loading"|"ready"|"fallback";
export type SpatialDisposeEvent=(sceneId:string,diagnostics:DisposalDiagnostics)=>void;

/** A single scene-owned renderer. The timeline controls time and opacity; this adapter never owns a playback clock. */
export function SpatialSceneLayer({sceneId,fallback,background,foreground,camera,localTime,enabled,reducedMotion,onDisposed,fallbackTransform,cinemaQuiet=false}:{
  sceneId:string;fallback:Asset;background:Asset;foreground:Asset;camera:WorldCamera;localTime:number;
  enabled:boolean;reducedMotion:boolean;onDisposed?:SpatialDisposeEvent;fallbackTransform?:string;cinemaQuiet?:boolean;
}){
  const [status,setStatus]=useState<Status>(enabled?"loading":"disabled");
  const [reason,setReason]=useState(""),[imageFailed,setImageFailed]=useState(false);
  const [diagnostics,setDiagnostics]=useState<RendererDiagnostics|null>(null);
  const box=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),image=useRef<HTMLImageElement>(null);
  const renderer=useRef<SceneRenderer|null>(null);
  const current=useRef({localTime,reducedMotion});current.current={localTime,reducedMotion};
  const disposeCallback=useRef(onDisposed);disposeCallback.current=onDisposed;
  const failCallback=useRef<(message:string)=>void>(()=>{});

  useEffect(()=>{
    const img=image.current;
    if(img?.complete&&img.naturalWidth===0)setImageFailed(true);
  },[fallback.src]);

  useEffect(()=>{
    if(!enabled){
      setStatus("disabled");setReason("");setDiagnostics(null);return;
    }
    const element=canvas.current,surface=box.current;
    if(!element||!surface)return;
    let cancelled=false,released=false;
    let instance:SceneRenderer|null=null,observer:ResizeObserver|null=null;
    setStatus("loading");setReason("");setDiagnostics(null);
    const release=()=>{
      observer?.disconnect();
      if(instance&&!released){
        released=true;
        const counts=instance.dispose();
        if(renderer.current===instance)renderer.current=null;
        disposeCallback.current?.(sceneId,counts);
      }
    };
    const fail=(message:string)=>{
      if(cancelled)return;
      release();setStatus("fallback");setReason(message);setDiagnostics(null);
    };
    failCallback.current=fail;
    const render=()=>{
      if(cancelled||released||!instance)return;
      const rect=surface.getBoundingClientRect();
      try{
        instance.resize(rect.width,rect.height,window.devicePixelRatio);
        setDiagnostics(instance.renderAt(current.current.localTime,current.current.reducedMotion));
      }catch(e){fail(e instanceof Error?e.message:"Spatial render failed.");}
    };
    void (async()=>{
      try{
        const {MultiplaneRenderer}=await import("../renderers/multiplane");
        if(cancelled)return;
        instance=new MultiplaneRenderer(element,fail,{background:demoAssetUrl(background.src),foreground:demoAssetUrl(foreground.src)},camera);
        await instance.load();
        if(cancelled||released){release();return;}
        renderer.current=instance;
        render();
        if(released)return;
        setStatus("ready");
        observer=new ResizeObserver(render);observer.observe(surface);
      }catch(error){if(!cancelled)fail(error instanceof Error?error.message:"Spatial scene unavailable.");else release();}
    })();
    return()=>{cancelled=true;release();failCallback.current=()=>{};};
  },[enabled,sceneId,background.src,foreground.src,camera]);

  useEffect(()=>{
    if(status!=="ready"||!renderer.current)return;
    try{setDiagnostics(renderer.current.renderAt(localTime,reducedMotion));}
    catch(e){failCallback.current(e instanceof Error?e.message:"Spatial render failed.");}
  },[status,localTime,reducedMotion]);

  const actual=enabled&&status==="ready",renderState=enabled?status:"disabled";
  return <div ref={box} className={styles.surface} data-testid="spatial-scene-layer" data-spatial-scene={sceneId}
    data-render-state={renderState} data-local-time={localTime.toFixed(3)}
    data-rendered-time={actual?diagnostics?.time.toFixed(3):""}
    data-camera-x={actual?diagnostics?.cameraX.toFixed(3):""} data-textures={actual?diagnostics?.textures:""}
    data-geometries={actual?diagnostics?.geometries:""} data-draw-calls={actual?diagnostics?.drawCalls:""}
    data-render-count={actual?diagnostics?.renderCount:""} data-buffer-allocations={actual?diagnostics?.bufferAllocations:""} data-frame-reused={actual?diagnostics?.frameReused:""}>
    {enabled&&<canvas ref={canvas} className={actual?styles.active:styles.inactive} aria-label="Actual WebGL2 prepared two-plane scene"/>}
    {!actual&&(imageFailed?<div className={styles.empty} role="status">MEDIA UNAVAILABLE · original photograph missing</div>:
      <img ref={image} className={styles.photo} src={demoAssetUrl(fallback.src)} alt={fallback.alt??fallback.label} style={{transform:fallbackTransform??`scale(${matchedReferenceScale})`}} onError={()=>setImageFailed(true)} draggable={false}/>)}
    <div className={cinemaQuiet&&actual?styles.quiet:styles.badge} role="status">
      {actual?"WEBGL2 / TWO PREPARED PLANES":renderState==="loading"?`${cinemaQuiet?"2D MOTION":"STATIC"} FALLBACK · loading prepared planes`:renderState==="disabled"?`${cinemaQuiet?"2D MOTION":"STATIC"} FALLBACK · spatial off`:`${cinemaQuiet?"2D MOTION":"STATIC"} FALLBACK · ${reason}`}
    </div>
  </div>;
}
