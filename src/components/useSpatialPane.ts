"use client";
import {useEffect,useRef,useState} from "react";
import {demoAssetUrl} from "./demo-asset-url";
import {spatialAssets} from "../engine/spatial-demo";
import {authoredDepthRecipe as chairRecipe} from "../domain/depth-recipe";
import {ballroomGeometry as ballroomRecipe} from "../engine/ballroom-geometry";
import {shouldRenderSpatialFrame,type SpatialQuality} from "../engine/spatial-budget";
import type {SceneRenderer,RendererDiagnostics,DisposalDiagnostics} from "../renderers/contracts";
import type {DepthProjectionRenderer} from "../renderers/depth-projection";
type Status="inactive"|"loading"|"ready"|"fallback";
export type PaneKind="multiplane"|"depth"|"ballroom-planes"|"ballroom-depth";
export function useSpatialPane(kind:PaneKind,enabled:boolean,generation:number,time:number,reduced:boolean,fill:boolean,playing:boolean,quality:SpatialQuality){
  const [status,setStatus]=useState<Status>("inactive"),[reason,setReason]=useState("");
  const [diagnostics,setDiagnostics]=useState<RendererDiagnostics|null>(null),[disposal,setDisposal]=useState<DisposalDiagnostics|null>(null);
  const [renderVisible,setRenderVisible]=useState(true);
  const surface=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),renderer=useRef<SceneRenderer|null>(null);
  const latest=useRef({time,reduced,fill,playing,quality});latest.current={time,reduced,fill,playing,quality};
  const drawRef=useRef<()=>void>(()=>{}),resizeRef=useRef<()=>void>(()=>{});
  useEffect(()=>{
    if(!enabled){setStatus("inactive");setReason("");setDiagnostics(null);return;}
    const element=canvas.current,box=surface.current;
    if(!element||!box)return;
    let cancelled=false,released=false,visible=true,documentVisible=!document.hidden;
    let instance:SceneRenderer|null=null,sizeObserver:ResizeObserver|null=null,visibilityObserver:IntersectionObserver|null=null;
    setStatus("loading");setReason("");setDiagnostics(null);setDisposal(null);setRenderVisible(documentVisible);
    const release=()=>{
      sizeObserver?.disconnect();visibilityObserver?.disconnect();document.removeEventListener("visibilitychange",updateDocumentVisibility);
      if(instance&&!released){
        released=true;const counts=instance.dispose();if(renderer.current===instance)renderer.current=null;
        setDisposal(counts);
      }
    };
    const fail=(message:string)=>{if(!cancelled){release();setStatus("fallback");setReason(message);setDiagnostics(null);}};
    const draw=(force=false)=>{
      if(cancelled||released||!instance||renderer.current!==instance)return;
      const state=latest.current;
      if(!force&&!shouldRenderSpatialFrame(state.playing,visible,documentVisible))return;
      try{
        if(kind==="depth")(instance as DepthProjectionRenderer).setFill(state.fill);
        setDiagnostics(instance.renderAt(state.time,state.reduced));
      }catch(e){fail(e instanceof Error?e.message:"Renderer failed.");}
    };
    const resize=(force=false)=>{
      if(cancelled||released||!instance||renderer.current!==instance)return;
      const rect=box.getBoundingClientRect();
      try{instance.resize(rect.width,rect.height,window.devicePixelRatio,latest.current.quality);draw(force);}
      catch(e){fail(e instanceof Error?e.message:"Renderer resize failed.");}
    };
    const updateDocumentVisibility=()=>{documentVisible=!document.hidden;setRenderVisible(visible&&documentVisible);if(documentVisible)draw();};
    drawRef.current=()=>draw();resizeRef.current=()=>resize();
    void (async()=>{
      try{
        if(kind==="depth"){
          const {DepthProjectionRenderer}=await import("../renderers/depth-projection");
          if(cancelled)return;instance=new DepthProjectionRenderer(element,fail,{original:demoAssetUrl(spatialAssets.original),depth:demoAssetUrl(chairRecipe.raw),fill:demoAssetUrl(spatialAssets.background)});
        }else if(kind==="ballroom-planes"||kind==="ballroom-depth"){
          const {BallroomRenderer}=await import("../renderers/ballroom");
          if(cancelled)return;instance=new BallroomRenderer(element,fail,kind==="ballroom-planes"?"planes":"depth",{source:demoAssetUrl(ballroomRecipe.source),raw:demoAssetUrl(ballroomRecipe.raw)});
        }else{
          const {MultiplaneRenderer}=await import("../renderers/multiplane");
          if(cancelled)return;instance=new MultiplaneRenderer(element,fail,{background:demoAssetUrl(spatialAssets.background),foreground:demoAssetUrl(spatialAssets.foreground)});
        }
        await instance.load();if(cancelled||released){release();return;}
        renderer.current=instance;resize(true);if(released)return;
        setStatus("ready");sizeObserver=new ResizeObserver(()=>resize());sizeObserver.observe(box);
        visibilityObserver=new IntersectionObserver(entries=>{
          if(cancelled||released)return;const next=entries[entries.length-1]?.isIntersecting??true;
          if(next!==visible){visible=next;setRenderVisible(visible&&documentVisible);if(visible)draw();}
        });visibilityObserver.observe(box);document.addEventListener("visibilitychange",updateDocumentVisibility);
      }catch(e){if(!cancelled)fail(e instanceof Error?e.message:"Renderer unavailable.");else release();}
    })();
    return()=>{cancelled=true;release();drawRef.current=()=>{};resizeRef.current=()=>{};};
  },[kind,enabled,generation]);
  // One transport time, no per-pane clock. During playback only intersecting
  // panes draw. Paused scrubbing renders exact current pose in both.
  useEffect(()=>{if(status==="ready")drawRef.current();},[time,reduced,fill,playing,status]);
  useEffect(()=>{if(status==="ready")resizeRef.current();},[quality,status]);
  return {surface,canvas,status,reason,diagnostics,disposal,renderVisible};
}
