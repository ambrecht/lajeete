"use client";
import {useEffect,useRef} from "react";
import type {Project} from "../domain/project";
import type {Presentation} from "../engine/timeline";
import {sceneCameraPose} from "../engine/timeline";
import type {StudioProject,StudioSnapshot} from "../domain/studio";
import type {StudioPlanesRenderer,StudioSpatialDiagnostics} from "../renderers/studio-planes";
import styles from "./studio.module.css";
const width=960,height=720;
type Decoded={image:HTMLImageElement;ready:boolean;load:Promise<HTMLImageElement>};
/** Actual fixed-size CPU Canvas2D raster for Studio only. Existing pure frameAt
 * and sceneCameraPose determine every source crop and layer alpha. No renderer
 * state participates in scene selection. Neither media bytes nor demo changed. */
type SpatialEntry={renderer?:StudioPlanesRenderer;failure?:string;image?:HTMLImageElement;url?:string;load?:Promise<void>};
export function StudioRaster({project,metadata,media,frame,reduced,spatialEnabled=false,onSpatialStatus}:{project:Project;metadata:StudioProject;media:StudioSnapshot["media"];frame:Presentation;reduced:boolean;spatialEnabled?:boolean;onSpatialStatus?:(message:string)=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),display=useRef<HTMLCanvasElement>(null),presentRef=useRef<()=>void>(()=>{}),registry=useRef(new Map<string,Decoded>()),token=useRef(0);
 const spatial=useRef(new Map<string,SpatialEntry>()),stills=useRef(new Map<string,HTMLCanvasElement>()),moduleRef=useRef<Promise<typeof import("../renderers/studio-planes")>|null>(null),paintRef=useRef<()=>void>(()=>{});
 const disposeEntry=(entry:SpatialEntry)=>{
  if(entry.renderer){const counts=entry.renderer.dispose();const el=canvas.current;if(el){el.dataset.lastSpatialDisposalTextures=String(counts.textures);el.dataset.lastSpatialDisposalGeometries=String(counts.geometries);}entry.renderer=undefined;}
  if(entry.image){entry.image.src="";entry.image=undefined;}if(entry.url){URL.revokeObjectURL(entry.url);entry.url=undefined;}entry.load=undefined;
 };
 useEffect(()=>()=>{token.current++;for(const entry of spatial.current.values())disposeEntry(entry);spatial.current.clear();stills.current.clear();for(const entry of registry.current.values())entry.image.src="";registry.current.clear()},[]);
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
  const desired=spatialEnabled&&!reduced?new Set(frame.layers.filter(l=>metadata.scenes.find(s=>s.id===l.clip.scene.id)?.spatial).map(l=>l.clip.scene.id)):new Set<string>();
  for(const [id,entry] of spatial.current)if(!desired.has(id)){disposeEntry(entry);spatial.current.delete(id);}
  const active=new Set(frame.layers.flatMap(layer=>{const s=layer.clip.scene;if(s.type!=="photograph")return [];const a=project.assets.find(a=>a.id===s.assetId);return a?[a.src]:[];}));
  // Retain at most the two currently visible source decodes, not a decoded
  // 24-camera-roll cache. Original immutable Blobs remain in the project.
  for(const [src,entry] of registry.current)if(!active.has(src)){entry.image.src="";registry.current.delete(src);stills.current.delete(src);}
  const layers=frame.layers.flatMap(layer=>{
   const scene=layer.clip.scene;if(scene.type!=="photograph")return [];
   const asset=project.assets.find(a=>a.id===scene.assetId),info=metadata.assets.find(a=>a.id===scene.assetId),recipe=metadata.scenes.find(s=>s.id===scene.id)?.spatial;
   if(!asset||!info||info.kind!=="photo")return [];
   let decoded=registry.current.get(asset.src);
   if(!decoded){
    const image=new Image();image.src=asset.src;
    const entry:Decoded={image,ready:false,load:Promise.resolve(image)};entry.load=image.decode().then(()=>{entry.ready=true;return image});
    void entry.load.catch(()=>{});registry.current.set(asset.src,entry);decoded=entry;
   }
   return [{layer,decoded,info,recipe,id:scene.id,src:asset.src,pose:recipe?{scale:1.08,centerX:.5,centerY:.5}:sceneCameraPose(layer,reduced)}];
  });
  const matchedStill=(l:typeof layers[number])=>{
   const existing=stills.current.get(l.src);if(existing)return existing;
   const still=document.createElement("canvas");still.width=width;still.height=height;
   const g=still.getContext("2d",{alpha:false,willReadFrequently:true});if(!g)throw Error("Local fallback raster unavailable.");
   const ratio=l.info.width/l.info.height,dw=Math.min(width,height*ratio),dh=Math.min(height,width/ratio),sw=l.info.width/1.08,sh=l.info.height/1.08;
   g.fillStyle="#000";g.fillRect(0,0,width,height);g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";
   g.drawImage(l.decoded.image,(l.info.width-sw)/2,(l.info.height-sh)/2,sw,sh,(width-dw)/2,(height-dh)/2,dw,dh);
   stills.current.set(l.src,still);return still;
  };
  const registerFailure=(id:string,message:string)=>{
   const entry=spatial.current.get(id);if(!entry)return;disposeEntry(entry);entry.failure=message;paintRef.current();
  };
  const paint=()=>{
   if(token.current!==generation)return;
   ctx.globalAlpha=1;ctx.fillStyle="#000";ctx.fillRect(0,0,width,height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
   const diagnostics:StudioSpatialDiagnostics[]=[];const failures:string[]=[];let spatialLayers=0;
   for(const l of layers){
    const {layer,decoded,info,recipe,id,pose}=l;
    if(recipe){
     spatialLayers++;const current=spatial.current.get(id);
     if(desired.has(id)&&current?.renderer){
      try{const d=current.renderer.renderAt(layer.localTime);diagnostics.push(d);ctx.globalAlpha=layer.opacity;ctx.drawImage(current.renderer.canvas,0,0,width,height);continue;}
      catch(e){disposeEntry(current);current.failure=e instanceof Error?e.message:"Spatial renderer failed.";}
     }
     if(current?.failure)failures.push(current.failure);
     ctx.globalAlpha=layer.opacity;ctx.drawImage(matchedStill(l),0,0,width,height);continue;
    }
    const ratio=info.width/info.height,dw=Math.min(width,height*ratio),dh=Math.min(height,width/ratio),dx=(width-dw)/2,dy=(height-dh)/2;
    const sw=info.width/pose.scale,sh=info.height/pose.scale,sx=Math.max(0,Math.min(info.width-sw,pose.centerX*info.width-sw/2)),sy=Math.max(0,Math.min(info.height-sh,pose.centerY*info.height-sh/2));
    ctx.globalAlpha=layer.opacity;ctx.fillStyle="#000";
    if(dx>0){ctx.fillRect(0,0,dx,height);ctx.fillRect(dx+dw,0,width-(dx+dw),height);}
    if(dy>0){ctx.fillRect(dx,0,dw,dy);ctx.fillRect(dx,dy+dh,dw,height-(dy+dh));}
    ctx.drawImage(decoded.image,sx,sy,sw,sh,dx,dy,dw,dh);
   }
   ctx.globalAlpha=1;el.dataset.renderedTime=frame.time.toFixed(3);el.dataset.renderState="ready";
   el.dataset.spatialState=diagnostics.length?"ready":spatialLayers?"fallback":"none";
   el.dataset.spatialActiveCount=String(diagnostics.length);el.dataset.spatialDrawCalls=String(diagnostics.reduce((n,d)=>n+d.drawCalls,0));el.dataset.spatialGeometries=String(diagnostics.reduce((n,d)=>n+d.geometries,0));el.dataset.spatialTextures=String(diagnostics.reduce((n,d)=>n+d.textures,0));
   el.dataset.spatialCameraX=diagnostics[0]?.cameraX.toFixed(3)??"";el.dataset.spatialRelativeProjection=diagnostics[0]?.relativeProjectionX.toFixed(6)??"";
   const msg=failures.length?failures[0]:diagnostics.length?"Actual WebGL2 authored planes · black gaps, no recovered pixels.":spatialLayers?(reduced?"Reduced motion: original photograph retained.":"Spatial preview off: original photograph retained."):"";
   onSpatialStatus?.(msg);presentRef.current();
  };
  paintRef.current=paint;
  const needs=layers.some(l=>l.recipe&&desired.has(l.id)&&!spatial.current.get(l.id)?.renderer&&!spatial.current.get(l.id)?.failure);
  const prepare=async()=>{
   if(token.current!==generation)return;
   if(needs){
    try{
     moduleRef.current??=import("../renderers/studio-planes");const {StudioPlanesRenderer}=await moduleRef.current;
     if(token.current!==generation)return;
     for(const l of layers)if(l.recipe&&desired.has(l.id)&&!spatial.current.has(l.id)){
      const entry:SpatialEntry={};spatial.current.set(l.id,entry);
      try{
       // Do not share the CPU decode object with WebGL texture upload; the
       // browser may choose a different resampling backend afterward.
       // Same exact original Blob, a separate local URL, and a pre-rasterized
       // centered fallback guarantee deterministic CPU fallback.
       matchedStill(l);const blob=media.find(m=>m.assetId===l.info.id)?.blob;if(!blob)throw Error("Original local media unavailable.");
       const url=URL.createObjectURL(blob),image=new Image();entry.url=url;entry.image=image;image.src=url;
       entry.load=image.decode();void entry.load.catch(()=>{});
      }catch(e){entry.failure=(e instanceof Error?e.message:"Spatial source unavailable.")+" Original photograph retained.";disposeEntry(entry);}
     }
     await Promise.all(layers.map(async l=>{
      const entry=spatial.current.get(l.id);if(!l.recipe||!desired.has(l.id)||!entry||entry.renderer||entry.failure)return;
      try{await entry.load;if(token.current!==generation||spatial.current.get(l.id)!==entry)return;if(!entry.image)throw Error("Original local media unavailable.");entry.renderer=new StudioPlanesRenderer(entry.image,l.recipe,message=>registerFailure(l.id,message));}
      catch(e){if(spatial.current.get(l.id)===entry){entry.failure=(e instanceof Error?e.message:"Spatial source unavailable.")+" Original photograph retained.";disposeEntry(entry);}}
     }));
     if(token.current!==generation)return;

    }catch{if(token.current!==generation)return;for(const id of desired)if(!spatial.current.has(id))spatial.current.set(id,{failure:"Spatial renderer unavailable; original photograph retained."});}
   }
   paint();
  };
  if(layers.every(l=>l.decoded.ready)&&!needs){try{paint()}catch{el.dataset.renderState="fallback";}}else{
   el.dataset.renderState="loading";
   void Promise.all(layers.map(l=>l.decoded.load)).then(prepare,()=>{if(token.current===generation){ctx.globalAlpha=1;ctx.fillStyle="#000";ctx.fillRect(0,0,width,height);el.dataset.renderState="fallback";onSpatialStatus?.("Original photograph unavailable; original saved bytes are not changed.");presentRef.current();}}).catch(()=>{if(token.current===generation)el.dataset.renderState="fallback";});
  }
  return()=>{if(token.current===generation)token.current++;};
 },[project,metadata,media,frame,reduced,spatialEnabled,onSpatialStatus]);
 const title=frame.primary.scene.title;
 return <><canvas ref={canvas} width={width} height={height} hidden aria-hidden="true" data-testid="studio-raster" data-render-state="loading"/><canvas ref={display} width={width} height={height} className={styles.previewRaster} role="img" aria-label={`Photographic scene: ${title}`} data-testid="studio-display" data-render-state="loading"/></>;
}
