"use client";
import { demoAssetUrl } from "./demo-asset-url";
import {useEffect,useRef,useState} from "react";
import type {Asset,Project} from "../domain/project";
import {sceneCameraPose,type Presentation,type Layer} from "../engine/timeline";
import {imageTransform} from "../engine/camera";
import type {cinemaPreparedChair} from "../domain/cinema-motion";
import {resolveLayer} from "../engine/scene-dispatch";
import {SpatialSceneLayer,type SpatialDisposeEvent} from "./SpatialSceneLayer";
import styles from "./cinema.module.css";
import {opticalOpacity,type OpticalLook} from "../engine/optical";

function PhotoLayer({layer,asset,reducedMotion,preserveFraming}:{layer:Layer;asset:Asset;reducedMotion:boolean;preserveFraming:boolean}){
  const [failed,setFailed]=useState(false);
  const image=useRef<HTMLImageElement>(null);
  // SSR may initiate a failed image request before React hydration attaches onError.
  useEffect(()=>{const img=image.current;if(img?.complete&&img.naturalWidth===0)setFailed(true);},[asset.src]);
  return failed?<div className={styles.empty} role="status"><span>MEDIA UNAVAILABLE</span><p>{asset.alt??asset.label}</p></div>:
    <img ref={image} className={styles.photograph} src={demoAssetUrl(asset.src)} alt={asset.alt??asset.label}
      onError={()=>setFailed(true)} style={{transform:imageTransform(sceneCameraPose(layer,reducedMotion,preserveFraming))}} draggable={false}/>;
}
export function PhotoStage({project,frame,reducedMotion=false,spatialEnabled=false,onSpatialDisposed,preparedChair,preserveFraming=false,opticalLook}:{project:Project;frame:Presentation;reducedMotion?:boolean;spatialEnabled?:boolean;onSpatialDisposed?:SpatialDisposeEvent;preparedChair?:typeof cinemaPreparedChair;preserveFraming?:boolean;opticalLook?:OpticalLook}){
  return <div className={styles.stage} data-testid="stage" data-scene={frame.primary.scene.id} data-layer-count={frame.layers.length} data-tone={opticalLook?.tone} data-grain={opticalLook?.grain||undefined} data-vignette={opticalLook?.vignette||undefined} data-soft-dissolve={opticalLook?.softDissolve||undefined}
      style={{aspectRatio:project.aspectRatio.replace(":"," / ")}}>
    {frame.layers.map((entry,i)=>{
      const scene=entry.clip.scene;
      const descriptor=resolveLayer(project,entry);
      return <div key={scene.id} className={styles.layer} data-testid="visual-layer" data-scene={scene.id} style={{opacity:opticalOpacity(entry.opacity,opticalLook?.softDissolve??false)}} aria-hidden={i!==frame.layers.length-1}>
        {descriptor.kind==="photograph"?(preparedChair?.sceneId===scene.id&&spatialEnabled&&!reducedMotion?
          <SpatialSceneLayer sceneId={scene.id} fallback={descriptor.asset} foreground={preparedChair.foreground} background={preparedChair.background} camera={preparedChair.camera} localTime={entry.localTime} enabled={true} reducedMotion={false} onDisposed={onSpatialDisposed} fallbackTransform={imageTransform(sceneCameraPose(entry,false))} cinemaQuiet/>:
          <PhotoLayer layer={entry} asset={descriptor.asset} reducedMotion={reducedMotion} preserveFraming={preserveFraming}/>):
          descriptor.kind==="multiplane"?<SpatialSceneLayer sceneId={scene.id} fallback={descriptor.fallback} foreground={descriptor.foreground} background={descriptor.background} camera={descriptor.camera} localTime={descriptor.localTime} enabled={spatialEnabled} reducedMotion={reducedMotion} onDisposed={onSpatialDisposed}/>:
          descriptor.kind==="title"?<div className={styles.titleFrame}>{descriptor.text}</div>:
          descriptor.kind==="missing"?<div className={styles.empty} role="status">{descriptor.reason}</div>:<div className={styles.black}/>}
      </div>;
    })}
  </div>;
}
