"use client";
import { demoAssetUrl } from "./demo-asset-url";
import Link from "next/link";
import {useCallback,useEffect,useRef,useState} from "react";
import {multiplaneProgram,matchedReferenceScale,spatialAssets} from "../engine/spatial-demo";
import {authoredDepthRecipe as recipe} from "../domain/depth-recipe";
import {sampleWorldCamera} from "../engine/camera";
import {Transport} from "../engine/transport";
import {shouldRenderSpatialFrame,type SpatialQuality} from "../engine/spatial-budget";
import type {SceneRenderer,RendererDiagnostics,DisposalDiagnostics} from "../renderers/contracts";
import type {DepthDiagnostics,DepthProjectionRenderer} from "../renderers/depth-projection";
import styles from "./depth-lab.module.css";

type Status="inactive"|"loading"|"ready"|"fallback";
type PaneKind="multiplane"|"depth";
const now=()=>performance.now()/1000;
const staticAlt="Original generated chair photograph";
function usePane(kind:PaneKind,enabled:boolean,generation:number,time:number,reduced:boolean,fill:boolean,playing:boolean,quality:SpatialQuality){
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
          if(cancelled)return;instance=new DepthProjectionRenderer(element,fail,{original:demoAssetUrl(spatialAssets.original),depth:demoAssetUrl(recipe.raw),fill:demoAssetUrl(spatialAssets.background)});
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
function Still({alt=staticAlt}:{alt?:string}){
  const [failed,setFailed]=useState(false),img=useRef<HTMLImageElement>(null);
  useEffect(()=>{const el=img.current;if(el?.complete&&el.naturalWidth===0)setFailed(true);},[]);
  return failed?<p className={styles.empty} role="status">Original photograph unavailable.</p>:
    <img ref={img} src={demoAssetUrl(spatialAssets.original)} alt={alt} style={{transform:`scale(${matchedReferenceScale})`}} onError={()=>setFailed(true)}/>;
}
function Pane({kind,title,pane,enabled,generation}:{kind:PaneKind;title:string;pane:ReturnType<typeof usePane>;enabled:boolean;generation:number}){
  const {surface,canvas,status,reason,diagnostics:d,disposal,renderVisible}=pane;
  const active=enabled&&status==="ready",actual=active?d:null;
  const depth=kind==="depth"?actual as DepthDiagnostics|null:null;
  return <figure><figcaption>{title} / {active?"WEBGL2 ACTIVE":status==="fallback"?"STATIC FALLBACK":status==="loading"?"LOADING":"NOT ACTIVE"}</figcaption>
    <div ref={surface} className={styles.frame} data-testid={kind==="depth"?"depth-pane":"planes-pane"} data-render-state={status}
      data-rendered-time={actual?.time.toFixed(3)??""} data-camera-x={actual?.cameraX.toFixed(3)??""}
      data-textures={actual?.textures??""} data-geometries={actual?.geometries??""} data-draw-calls={actual?.drawCalls??""}
      data-buffer-width={actual?.bufferWidth??""} data-buffer-height={actual?.bufferHeight??""}
      data-render-count={actual?.renderCount??""} data-buffer-allocations={actual?.bufferAllocations??""} data-frame-reused={actual?.frameReused??""} data-render-visible={renderVisible}
      data-vertices={depth?.vertices??""} data-triangles={depth?.triangles??""} data-omitted-triangles={depth?.omittedTriangles??""}
      data-disposed-textures={disposal?.textures??""} data-disposed-geometries={disposal?.geometries??""}>
      {enabled&&<canvas key={generation} ref={canvas} className={active?styles.visibleCanvas:styles.hiddenCanvas} aria-label={kind==="depth"?"Actual authored depth mesh projection":"Actual two-plane projection"}/>}
      {!active&&<Still/>}
      {status==="loading"&&<span className={styles.badge}>Preparing local assets…</span>}
      {status==="fallback"&&<span className={styles.badge} role="status">{reason}</span>}
    </div>
    {depth&&<small className={styles.stats}>{depth.vertices.toLocaleString("en-US")} vertices · {depth.triangles.toLocaleString("en-US")} faces · {depth.omittedTriangles.toLocaleString("en-US")} omitted · {depth.fillEnabled?"synthetic fill on":"gaps visible"}</small>}
  </figure>;
}
export default function DepthLab(){
  const [transport]=useState(()=>new Transport(multiplaneProgram.duration));
  const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[enabled,setEnabled]=useState(false),[generation,setGeneration]=useState(0);
  const [reduced,setReduced]=useState(false),[fill,setFill]=useState(true),[quality,setQuality]=useState<SpatialQuality>("reference");
  const planes=usePane("multiplane",enabled,generation,time,reduced,fill,playing,quality);
  const depth=usePane("depth",enabled,generation,time,reduced,fill,playing,quality);
  const ready=planes.status==="ready"||depth.status==="ready";
  useEffect(()=>{const q=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(q.matches);update();q.addEventListener("change",update);return()=>q.removeEventListener("change",update);},[]);
  const pause=useCallback(()=>{transport.pause(now());setTime(transport.position(now()));setPlaying(false);},[transport]);
  useEffect(()=>{if(!ready&&playing)pause();},[ready,playing,pause]);
  useEffect(()=>{
    if(!playing)return;let raf=0;
    const tick=()=>{setTime(transport.tick(now()));if(transport.status==="ended"){setPlaying(false);return;}raf=requestAnimationFrame(tick);};
    raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);
  },[playing,transport]);
  const seek=useCallback((t:number)=>{transport.seek(t,now());setTime(transport.position(now()));if(transport.status==="ended")setPlaying(false);},[transport]);
  const toggle=useCallback(()=>{if(!ready)return;if(transport.status==="playing")pause();else{transport.play(now());setTime(transport.position(now()));setPlaying(true);}},[ready,pause,transport]);
  useEffect(()=>{
    const handle=(e:KeyboardEvent)=>{if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!(e.target instanceof HTMLElement)||e.target.closest("button,a,input,select,textarea,[contenteditable=true]"))return;
      if(e.code==="Space"){e.preventDefault();toggle();}
      if(e.key==="ArrowLeft"){e.preventDefault();seek(transport.position(now())-.25);}
      if(e.key==="ArrowRight"){e.preventDefault();seek(transport.position(now())+.25);}
    };window.addEventListener("keydown",handle);return()=>window.removeEventListener("keydown",handle);
  },[seek,toggle,transport]);
  const activate=()=>{pause();transport.seek(0,now());setTime(0);setGeneration(v=>v+1);setEnabled(true);};
  const release=()=>{pause();setEnabled(false);};
  const x=sampleWorldCamera(multiplaneProgram,time).position[0];
  const d=depth.diagnostics as DepthDiagnostics|null;
  return <main className={styles.lab}>
    <header className={styles.nav}><Link href="/camera-lab">PM / CAMERA LAB ↖</Link><span>EXPERIMENT C / GENESIS 3.3</span><Link href="/cinema/spatial-study">MIXED STUDY →</Link></header>
    <section className={styles.intro}>
      <div><p className={styles.label}>AUTHORED DEPTH / POSITIVE GRID PROJECTION</p><h1>The shape of absence.</h1><p className={styles.lead}>The same photograph and camera path, now compared as a still, two authored planes, and an actual depth-displaced mesh.</p></div>
      <aside className={styles.note}><strong>MANUAL DEPTH FIELD / NOT AI INFERENCE</strong><p>A 240×180 unsigned 16-bit depth grid in illustrative millimetres. Pinhole back-projection reconstructs a non-planar mesh; triangles across abrupt depth jumps are deliberately omitted. The optional fill is the earlier prepared synthetic background, not hidden recovered detail.</p></aside>
    </section>
    <section className={styles.comparison} aria-label="Three method depth comparison">
      <figure><figcaption>01 / MATCHED STATIC REFERENCE</figcaption><div className={styles.frame} data-testid="depth-static"><Still/></div></figure>
      <Pane kind="multiplane" title="02 / TWO PLANES" pane={planes} enabled={enabled} generation={generation}/>
      <Pane kind="depth" title="03 / AUTHORED DEPTH MESH" pane={depth} enabled={enabled} generation={generation}/>
    </section>
    <section className={styles.controls}>
      <div className={styles.playrow}>{enabled?<button onClick={release}>Release both renderers</button>:<button className={styles.primary} onClick={activate}>Activate both renderers</button>}
        <button onClick={toggle} disabled={!ready} aria-label={playing?"Pause depth camera":"Play depth camera"}>{playing?"Ⅱ Pause":"▶ Play"}</button>
        <button onClick={()=>seek(0)}>↺ Reset time</button>
        <button onClick={()=>setFill(v=>!v)} aria-label="Toggle synthetic fill" aria-pressed={fill}>SYNTHETIC FILL {fill?"ON":"OFF"}</button>
        <label className={styles.quality}>Preview quality <select aria-label="Spatial preview quality" value={quality} onChange={e=>setQuality(e.target.value as SpatialQuality)}><option value="reference">Reference</option><option value="economy">Economy · lower raster</option></select></label>
        <span data-testid="depth-time">{time.toFixed(2)} / 7.00 s</span>
      </div>
      <input type="range" min="0" max={multiplaneProgram.duration} step=".01" value={time} onChange={e=>seek(Number(e.target.value))} aria-label="Depth camera timeline"/>
      <div className={styles.readout}><span>Program x <strong>{x.toFixed(3)} m</strong></span><span>Planes x <strong>{planes.diagnostics?.cameraX.toFixed(3)??"—"}</strong></span><span>Depth x <strong>{d?.cameraX.toFixed(3)??"—"}</strong></span><span>Depth range <strong>{d?`${d.minMm}–${d.maxMm} mm`:"—"}</strong></span></div>
      <p className={styles.qualityNote}>{quality==="reference"?"Reference: bounded full preview raster.":"Economy: smaller drawing buffer, softer pixels; identical geometry, camera and timeline."} Offscreen previews pause drawing during playback and catch up when visible. Paused scrubbing updates both.</p>
      {reduced&&<p className={styles.warning} role="status">Reduced-motion preference active: numerical time changes, both actual cameras remain centered.</p>}
      {planes.disposal&&planes.status!=="ready"&&<p className={styles.warning}>Released planes: {planes.disposal.geometries} geometries / {planes.disposal.textures} textures retained.</p>}
      {depth.disposal&&depth.status!=="ready"&&<p className={styles.warning}>Released depth: {depth.disposal.geometries} geometries / {depth.disposal.textures} textures retained.</p>}
    </section>
    <section className={styles.notes}>
      <article><span>01 / DEPTH PREVIEW</span><h2>Authored relative distances.</h2><p>White is nearer, black farther. This 8-bit visualization is not the raw 16-bit depth input. Wall/floor and chair field are manually specified, not recovered from a model.</p><img src={demoAssetUrl(recipe.preview)} alt="Grayscale visualization of authored positive depth grid"/></article>
      <article><span>02 / DISCONTINUITY</span><h2>Omit, do not invent.</h2><p>Triangles with depth jumps beyond {recipe.discontinuityMm} mm are withheld rather than stretched across silhouettes. Turn off synthetic fill to inspect the resulting gaps. No additional content is generated.</p><p className={styles.caption}>Sample grid {recipe.gridWidth}×{recipe.gridHeight}; positive millimetres; source-space UV; calibrated perspective.</p></article>
      <article><span>03 / CAPABILITIES</span><h2>A depth mesh, not a room.</h2><p>The actual GPU mesh samples one authored surface per source coordinate. It can expose depth boundaries; no inferred hidden surfaces, Gaussian splats, arbitrary camera orbit, real-world depth accuracy or optical focus.</p><p className={styles.caption}>Original source unchanged. No model calls, no provider cost, static fallback, manual release.</p></article>
    </section>
  </main>;
}
