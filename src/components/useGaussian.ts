"use client";
import { demoAssetUrl } from "./demo-asset-url";
import {useEffect,useRef,useState} from "react";
import {ballroomGaussianRecipe as recipe} from "../domain/gaussian-recipe";
import {shouldRenderSpatialFrame,type SpatialQuality} from "../engine/spatial-budget";
import type {GaussianRenderer,GaussianDiagnostics,GaussianDisposal} from "../renderers/gaussian";
export type GaussianSource={kind:"authored"}|{kind:"local";bytes:Uint8Array;name:string;count:number};
type Status="inactive"|"loading"|"ready"|"fallback";
export function useGaussian(source:GaussianSource,enabled:boolean,generation:number,time:number,reduced:boolean,playing:boolean,quality:SpatialQuality){
  const [status,setStatus]=useState<Status>("inactive"),[reason,setReason]=useState("");
  const [diagnostics,setDiagnostics]=useState<GaussianDiagnostics|null>(null),[disposal,setDisposal]=useState<GaussianDisposal|null>(null);
  const surface=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
  const latest=useRef({time,reduced,playing,quality});latest.current={time,reduced,playing,quality};
  const requestRef=useRef<()=>void>(()=>{});
  useEffect(()=>{
    if(!enabled){setStatus("inactive");setDiagnostics(null);setReason("");return;}
    const box=surface.current,element=canvas.current;if(!box||!element)return;
    let cancelled=false,released=false,loaded=false,busy=false,pending=false,visible=true,documentVisible=!document.hidden;
    let instance:GaussianRenderer|null=null,probe:WebGL2RenderingContext|null=null,sizeObserver:ResizeObserver|null=null,visibilityObserver:IntersectionObserver|null=null;
    const abort=new AbortController();setStatus("loading");setReason("");setDiagnostics(null);setDisposal(null);
    const release=()=>{abort.abort();sizeObserver?.disconnect();visibilityObserver?.disconnect();document.removeEventListener("visibilitychange",updateVisibility);if(!released){released=true;if(instance)setDisposal(instance.dispose());else try{probe?.getExtension("WEBGL_lose_context")?.loseContext();}catch{}}};
    const fail=(message:string)=>{if(!cancelled){release();setStatus("fallback");setReason(message);setDiagnostics(null);}};
    const request=(force=false)=>{
      if(cancelled||released||!instance||!loaded)return;
      if(!force&&!shouldRenderSpatialFrame(latest.current.playing,visible,documentVisible))return;
      pending=true;if(busy)return;busy=true;
      void (async()=>{
        try{
          while(pending&&!cancelled&&!released&&instance){
            pending=false;
            const state=latest.current,rect=box.getBoundingClientRect();
            // All resize/camera/sort requests serialized. A stale asynchronous
            // result never claims the newer requested time; latest queues next.
            instance.resize(rect.width,rect.height,window.devicePixelRatio,state.quality);
            const rendered=await instance.renderAt(state.time,state.reduced);
            if(cancelled||released)return;setDiagnostics(rendered);setStatus("ready");
          }
        }catch(e){if(!cancelled&&!released)fail(e instanceof Error?e.message:"Gaussian rendering failed.");}finally{busy=false;}
      })();
    };
    const updateVisibility=()=>{documentVisible=!document.hidden;if(documentVisible)request();};
    requestRef.current=()=>request();
    void (async()=>{
      try{
        // Probe the actual target before requesting Spark/WASM, no spare GL context.
        probe=element.getContext("webgl2",{alpha:false,antialias:false,depth:true,powerPreference:"low-power"});if(!probe)throw new Error("WebGL2 unavailable in this browser or device.");
        const {GaussianRenderer}=await import("../renderers/gaussian");if(cancelled||released)return;
        instance=new GaussianRenderer(element,fail);
        let bytes:Uint8Array;
        if(source.kind==="local")bytes=source.bytes;
        else{
          const response=await fetch(demoAssetUrl(recipe.ply),{signal:abort.signal});if(!response.ok)throw new Error("Authored ballroom PLY could not be loaded.");
          const size=response.headers.get("content-length");if(size&&!response.headers.get("content-encoding")&&Number(size)!==recipe.bytes)throw new Error("Authored ballroom PLY byte size mismatch.");
          bytes=new Uint8Array(await response.arrayBuffer());if(bytes.byteLength!==recipe.bytes)throw new Error("Authored ballroom PLY metadata mismatch.");
        }
        if(cancelled||released){release();return;}await instance.load(bytes,source.kind==="authored"?recipe.vertices:source.count);if(cancelled||released){release();return;}
        loaded=true;request(true);sizeObserver=new ResizeObserver(()=>request());sizeObserver.observe(box);
        visibilityObserver=new IntersectionObserver(entries=>{if(cancelled||released)return;const next=entries[entries.length-1]?.isIntersecting??true;if(next!==visible){visible=next;if(visible)request();}});visibilityObserver.observe(box);document.addEventListener("visibilitychange",updateVisibility);
      }catch(e){if(!cancelled&&!released)fail(e instanceof Error?e.message:"Local Gaussian asset unavailable.");else release();}
    })();
    return()=>{cancelled=true;release();requestRef.current=()=>{};};
  },[source,enabled,generation]);
  useEffect(()=>{requestRef.current();},[time,reduced,playing,quality]);
  return {surface,canvas,status,reason,diagnostics,disposal};
}
