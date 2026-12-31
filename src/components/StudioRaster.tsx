"use client";
import {useEffect,useRef} from "react";
import type {Project} from "../domain/project";
import type {Presentation} from "../engine/timeline";
import {sceneCameraPose} from "../engine/timeline";
import type {StudioProject} from "../domain/studio";
import styles from "./studio.module.css";
const width=960,height=720;
type Decoded={image:HTMLImageElement;ready:boolean;load:Promise<HTMLImageElement>};
/** Actual fixed-size CPU Canvas2D raster for Studio only. Existing pure frameAt
 * and sceneCameraPose determine every source crop and layer alpha. No renderer
 * state participates in scene selection. Neither media bytes nor demo changed. */
export function StudioRaster({project,metadata,frame,reduced}:{project:Project;metadata:StudioProject;frame:Presentation;reduced:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null),display=useRef<HTMLCanvasElement>(null),presentRef=useRef<()=>void>(()=>{}),registry=useRef(new Map<string,Decoded>()),token=useRef(0);
 useEffect(()=>()=>{token.current++;for(const entry of registry.current.values())entry.image.src="";registry.current.clear()},[]);
 // CPU-resample to an integer physical-pixel-aligned visible canvas. Scaling a
 // backing canvas through CSS produced one-level compositor differences even
 // when the canonical raster was byte-identical. Both canvases are actual
 // render surfaces; the canonical source is fixed and its display copy never
 // invokes browser texture interpolation at mismatched backing dimensions.
 useEffect(()=>{
  const src=canvas.current,dst=display.current,box=dst?.parentElement;
  if(!src||!dst||!box)return;
  const present=()=>{
   const rect=box.getBoundingClientRect(),dpr=Math.max(1,window.devicePixelRatio||1);
   const left=(Math.ceil(rect.left*dpr)-rect.left*dpr)/dpr,top=(Math.ceil(rect.top*dpr)-rect.top*dpr)/dpr;
   const physical=Math.max(4,Math.floor(Math.min((rect.width-left)*dpr,(rect.height-top)*dpr*4/3)/4)*4);
   const pixels=Math.min(1660,physical),rows=pixels*3/4;
   if(dst.width!==pixels||dst.height!==rows){dst.width=pixels;dst.height=rows;}
   dst.style.cssText=`position:absolute;left:${left}px;top:${top}px;width:${physical/dpr}px;height:${physical*3/4/dpr}px`;
   const target=dst.getContext("2d",{alpha:false,willReadFrequently:true});if(!target)return;
   target.globalAlpha=1;target.fillStyle="#000";target.fillRect(0,0,pixels,rows);target.imageSmoothingEnabled=true;target.imageSmoothingQuality="high";target.drawImage(src,0,0,pixels,rows);
   dst.dataset.renderedTime=src.dataset.renderedTime??"";dst.dataset.renderState=src.dataset.renderState??"loading";
  };
  presentRef.current=present;const observer=new ResizeObserver(present);observer.observe(box);window.addEventListener("resize",present);present();
  return()=>{observer.disconnect();window.removeEventListener("resize",present);presentRef.current=()=>{};};
 },[]);

 useEffect(()=>{
  const el=canvas.current;if(!el)return;
  const generation=++token.current,ctx=el.getContext("2d",{alpha:false,willReadFrequently:true});if(!ctx){el.dataset.renderState="fallback";return;}
  const active=new Set(frame.layers.flatMap(layer=>{const s=layer.clip.scene;if(s.type!=="photograph")return [];const a=project.assets.find(a=>a.id===s.assetId);return a?[a.src]:[];}));
  // Retain at most the two currently visible source decodes, not a decoded
  // 24-camera-roll cache. Original immutable Blobs remain in the project.
  for(const [src,entry] of registry.current)if(!active.has(src)){entry.image.src="";registry.current.delete(src);}
  const layers=frame.layers.flatMap(layer=>{
   const scene=layer.clip.scene;if(scene.type!=="photograph")return [];
   const asset=project.assets.find(a=>a.id===scene.assetId),info=metadata.assets.find(a=>a.id===scene.assetId);
   if(!asset||!info||info.kind!=="photo")return [];
   let decoded=registry.current.get(asset.src);
   if(!decoded){
    const image=new Image();image.src=asset.src;
    const entry:Decoded={image,ready:false,load:Promise.resolve(image)};entry.load=image.decode().then(()=>{entry.ready=true;return image});
    // An obsolete frame may be cancelled before its decode finishes. The
    // consumer still observes failures; a separate catch prevents unhandled rejection.
    void entry.load.catch(()=>{});registry.current.set(asset.src,entry);decoded=entry;
   }
   return [{layer,decoded,info,pose:sceneCameraPose(layer,reduced)}];
  });
  const paint=()=>{
   if(token.current!==generation)return;
   ctx.globalAlpha=1;ctx.fillStyle="#000";ctx.fillRect(0,0,width,height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
   for(const {layer,decoded,info,pose} of layers){
    const ratio=info.width/info.height,dw=Math.min(width,height*ratio),dh=Math.min(height,width/ratio),dx=(width-dw)/2,dy=(height-dh)/2;
    const sw=info.width/pose.scale,sh=info.height/pose.scale,sx=Math.max(0,Math.min(info.width-sw,pose.centerX*info.width-sw/2)),sy=Math.max(0,Math.min(info.height-sh,pose.centerY*info.height-sh/2));
    ctx.globalAlpha=layer.opacity;ctx.fillStyle="#000";
    // Composite the layer exactly once at its alpha. Fill only its letterbox
    // bars, never black under image pixels (which would blend twice).
    if(dx>0){ctx.fillRect(0,0,dx,height);ctx.fillRect(dx+dw,0,width-(dx+dw),height);}
    if(dy>0){ctx.fillRect(dx,0,dw,dy);ctx.fillRect(dx,dy+dh,dw,height-(dy+dh));}
    ctx.drawImage(decoded.image,sx,sy,sw,sh,dx,dy,dw,dh);
   }
   ctx.globalAlpha=1;el.dataset.renderedTime=frame.time.toFixed(3);el.dataset.renderState="ready";presentRef.current();
  };
  if(layers.every(l=>l.decoded.ready)){try{paint()}catch{el.dataset.renderState="fallback";}}else{
   el.dataset.renderState="loading";
   void Promise.all(layers.map(l=>l.decoded.load)).then(paint,()=>{if(token.current===generation){ctx.globalAlpha=1;ctx.fillStyle="#000";ctx.fillRect(0,0,width,height);el.dataset.renderState="fallback";presentRef.current();}}).catch(()=>{if(token.current===generation)el.dataset.renderState="fallback";});
  }
  return()=>{if(token.current===generation)token.current++;};
 },[project,metadata,frame,reduced]);
 const title=frame.primary.scene.title;
 return <><canvas ref={canvas} width={width} height={height} hidden aria-hidden="true" data-testid="studio-raster" data-render-state="loading"/><canvas ref={display} width={width} height={height} className={styles.previewRaster} role="img" aria-label={`Photographic scene: ${title}`} data-testid="studio-display" data-render-state="loading"/></>;
}
