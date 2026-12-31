"use client";
import { demoAssetUrl } from "./demo-asset-url";
import Link from "next/link";
import {useCallback,useEffect,useRef,useState} from "react";
import {multiplaneProgram,matchedReferenceScale,spatialAssets,spatialCalibration} from "../engine/spatial-demo";
import {sampleWorldCamera} from "../engine/camera";
import {Transport} from "../engine/transport";
import type {SceneRenderer,RendererDiagnostics,DisposalDiagnostics} from "../renderers/contracts";
import styles from "./multiplane-lab.module.css";

type Status="inactive"|"loading"|"ready"|"fallback";
const now=()=>performance.now()/1000;
const format=(v:number)=>v.toFixed(3);
const STATIC_ALT="Original synthetic photograph of an empty chair beside a wall";

export default function MultiplaneLab(){
  const [transport]=useState(()=>new Transport(multiplaneProgram.duration));
  const [status,setStatus]=useState<Status>("inactive"),[reason,setReason]=useState("");
  const [enabled,setEnabled]=useState(false),[generation,setGeneration]=useState(0);
  const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(false);
  const [diagnostics,setDiagnostics]=useState<RendererDiagnostics|null>(null);
  const [disposal,setDisposal]=useState<DisposalDiagnostics|null>(null);
  const [imageFailed,setImageFailed]=useState(false);
  const renderer=useRef<SceneRenderer|null>(null);
  const surface=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),original=useRef<HTMLImageElement>(null);
  const latest=useRef({time,reduced});latest.current={time,reduced};

  useEffect(()=>{
    const q=matchMedia("(prefers-reduced-motion: reduce)");
    const update=()=>setReduced(q.matches);update();q.addEventListener("change",update);
    return()=>q.removeEventListener("change",update);
  },[]);
  useEffect(()=>{const img=original.current;if(img?.complete&&img.naturalWidth===0)setImageFailed(true);},[]);
  const stop=useCallback(()=>{
    transport.pause(now());setTime(transport.position(now()));setPlaying(false);
  },[transport]);
  const release=useCallback(()=>{
    if(renderer.current){
      const ended=renderer.current.dispose();renderer.current=null;setDisposal(ended);
    }
    setDiagnostics(null);
  },[]);
  const fallback=useCallback((message:string)=>{
    stop();release();setReason(message);setStatus("fallback");
  },[release,stop]);

  useEffect(()=>{
    if(!enabled)return;
    const element=canvas.current,box=surface.current;
    if(!element||!box)return;
    let cancelled=false;
    let instance:SceneRenderer|null=null;
    let observer:ResizeObserver|null=null;
    setStatus("loading");setReason("");setDisposal(null);
    const resize=()=>{
      if(cancelled||!instance)return;
      const rect=box.getBoundingClientRect();
      try{
        instance.resize(rect.width,rect.height,window.devicePixelRatio);
        if(renderer.current===instance)setDiagnostics(instance.renderAt(latest.current.time,latest.current.reduced));
      }catch(e){if(!cancelled)fallback(e instanceof Error?e.message:"Renderer resize failed.");}
    };
    void (async()=>{
      try{
        // Three is dynamically imported only for this explicitly activated experiment.
        const {MultiplaneRenderer}=await import("../renderers/multiplane");
        if(cancelled)return;
        instance=new MultiplaneRenderer(element,message=>{if(!cancelled)fallback(message);},{background:demoAssetUrl(spatialAssets.background),foreground:demoAssetUrl(spatialAssets.foreground)});
        await instance.load();
        if(cancelled){instance.dispose();return;}
        renderer.current=instance;
        resize();
        if(renderer.current!==instance)return;
        setStatus("ready");
        observer=new ResizeObserver(resize);observer.observe(box);
      }catch(e){
        if(!cancelled){
          if(instance&&renderer.current!==instance)instance.dispose();
          fallback(e instanceof Error?e.message:"Spatial rendering unavailable.");
        }
      }
    })();
    return()=>{
      cancelled=true;observer?.disconnect();
      if(instance){instance.dispose();if(renderer.current===instance)renderer.current=null;}
    };
  },[enabled,generation,fallback]);

  useEffect(()=>{
    if(status!=="ready"||!renderer.current)return;
    try{setDiagnostics(renderer.current.renderAt(time,reduced));}
    catch(e){fallback(e instanceof Error?e.message:"Spatial rendering failed.");}
  },[time,reduced,status,fallback]);

  useEffect(()=>{
    if(!playing)return;
    let request=0;
    const tick=()=>{setTime(transport.tick(now()));if(transport.status==="ended"){setPlaying(false);return;}request=requestAnimationFrame(tick);};
    request=requestAnimationFrame(tick);
    return()=>cancelAnimationFrame(request);
  },[playing,transport]);

  const seek=useCallback((position:number)=>{
    transport.seek(position,now());setTime(transport.position(now()));if(transport.status==="ended")setPlaying(false);
  },[transport]);
  const toggle=useCallback(()=>{
    if(status!=="ready")return;
    if(transport.status==="playing")stop();
    else{transport.play(now());setTime(transport.position(now()));setPlaying(true);}
  },[status,stop,transport]);
  useEffect(()=>{
    const keys=(event:KeyboardEvent)=>{
      if(event.metaKey||event.ctrlKey||event.altKey||event.repeat||!(event.target instanceof HTMLElement)||event.target.closest("button,a,input,select,textarea,[contenteditable=true]"))return;
      if(event.code==="Space"){event.preventDefault();toggle();}
      if(event.key==="ArrowLeft"){event.preventDefault();seek(transport.position(now())-.25);}
      if(event.key==="ArrowRight"){event.preventDefault();seek(transport.position(now())+.25);}
    };
    window.addEventListener("keydown",keys);return()=>window.removeEventListener("keydown",keys);
  },[seek,toggle,transport]);

  const activate=()=>{
    stop();transport.seek(0,now());setTime(0);setReason("");setStatus("loading");
    setGeneration(v=>v+1);setEnabled(true);
  };
  const deactivate=()=>{
    stop();release();setEnabled(false);setStatus("inactive");setReason("");
  };
  const authored=sampleWorldCamera(multiplaneProgram,time);
  const displayState=status==="ready"?"WEBGL2 / TWO PLANES":status==="loading"?"LOADING PREPARED LAYERS":status==="fallback"?"STATIC FALLBACK":"SPATIAL VIEW NOT ACTIVE";
  return <main className={styles.lab}>
    <header className={styles.nav}><Link href="/camera-lab">PM / CAMERA LAB ↖</Link><span>EXPERIMENT B / GENESIS 3.0</span><Link href="/cinema/spatial-study">MIXED STUDY →</Link></header>
    <section className={styles.intro}>
      <div><p className={styles.label}>MULTIPLANE / TWO-PLANE PROJECTION</p><h1>The room between.</h1><p className={styles.lead}>One photograph, two manually prepared planes. A real WebGL2 camera moves laterally, revealing relative foreground and background motion.</p></div>
      <aside className={styles.note}><strong>AUTHORED SPACE / NOT RECONSTRUCTION</strong><p>The chair is a manually masked layer. The wall behind it uses synthetic local fill; shadows stay baked into the background. Distances are illustrative, not recovered physical geometry. Both panes use the same intentional 1.08× reference crop.</p></aside>
    </section>
    <section className={styles.comparison} aria-label="Multiplane comparison">
      <figure><figcaption>01 / MATCHED STATIC REFERENCE</figcaption><div className={styles.frame} data-testid="spatial-static">
        {imageFailed?<p className={styles.empty}>Original photograph unavailable.</p>:<img ref={original} src={demoAssetUrl(spatialAssets.original)} alt={STATIC_ALT} style={{transform:`scale(${matchedReferenceScale})`}} onError={()=>setImageFailed(true)}/>}
      </div></figure>
      <figure><figcaption>02 / {displayState}</figcaption>
        <div ref={surface} className={styles.frame} data-testid="spatial-renderer" data-render-state={status}
          data-rendered-time={diagnostics?.time.toFixed(3)??""} data-camera-x={diagnostics?format(diagnostics.cameraX):""}
          data-relative-projection={diagnostics?format(diagnostics.relativeProjectionX):""}
          data-textures={diagnostics?.textures??""} data-geometries={diagnostics?.geometries??""} data-draw-calls={diagnostics?.drawCalls??""}
          data-buffer-width={diagnostics?.bufferWidth??""} data-render-count={diagnostics?.renderCount??""} data-buffer-allocations={diagnostics?.bufferAllocations??""} data-frame-reused={diagnostics?.frameReused??""}
          data-disposed-textures={disposal?.textures??""} data-disposed-geometries={disposal?.geometries??""}>
          {enabled&&<canvas key={generation} ref={canvas} aria-label="Rendered WebGL2 two-plane scene" className={status==="ready"?styles.visibleCanvas:styles.hiddenCanvas}/>}
          {status!=="ready"&&(!imageFailed?<img src={demoAssetUrl(spatialAssets.original)} alt={STATIC_ALT} style={{transform:`scale(${matchedReferenceScale})`}}/>:<p className={styles.empty}>Original photograph unavailable.</p>)}
          {status==="loading"&&<div className={styles.badge}>Preparing local layers…</div>}
          {status==="fallback"&&<div className={styles.badge}>Static fallback</div>}
        </div>
      </figure>
    </section>
    <section className={styles.controls}>
      <div className={styles.playrow}>
        {status==="inactive"||status==="fallback"?<button className={styles.primary} onClick={activate}>{status==="fallback"?"Retry spatial renderer":"Activate spatial renderer"}</button>:<button onClick={deactivate}>Release renderer</button>}
        <button onClick={toggle} disabled={status!=="ready"} aria-label={playing?"Pause spatial camera":"Play spatial camera"}>{playing?"Ⅱ Pause":"▶ Play"}</button>
        <button onClick={()=>seek(0)}>↺ Reset time</button><span data-testid="spatial-time">{time.toFixed(2)} / 7.00 s</span>
      </div>
      <input type="range" min="0" max={multiplaneProgram.duration} step=".01" value={time} onChange={e=>seek(Number(e.target.value))} aria-label="Spatial camera timeline"/>
      <div className={styles.readout}><span>Program x <strong>{format(authored.position[0])} m</strong></span><span>Rendered x <strong>{diagnostics?`${format(diagnostics.cameraX)} m`:"—"}</strong></span><span>Plane depths <strong>0 / {spatialCalibration.foregroundZ.toFixed(1)} m</strong></span><span>Renderer <strong>{status==="ready"?`${diagnostics?.drawCalls??0} draws`:"not active"}</strong></span></div>
      {reduced&&<p className={styles.warning} role="status">Reduced-motion preference active: numerical time changes, rendered camera remains centered.</p>}
      {reason&&<p className={styles.warning} role="status">{reason}</p>}
      {disposal&&status!=="ready"&&<p className={styles.warning} data-testid="disposal-summary">Released renderer: {disposal.geometries} geometries / {disposal.textures} textures retained in renderer accounting.</p>}
    </section>
    <section className={styles.notes}>
      <article><span>01 / FOREGROUND</span><h2>Manually traced chair.</h2><p>The source photograph is original AI-generated material. Alpha mask is manually authored, not neural segmentation.</p><img src={demoAssetUrl(spatialAssets.foreground)} alt="Prepared transparent chair cutout"/></article>
      <article><span>02 / BACKGROUND</span><h2>Prepared synthetic fill.</h2><p>Occluded pixels use a deterministic local interpolation with reflected border padding. Missing detail and fixed shadows constrain the valid camera excursion.</p><img src={demoAssetUrl(spatialAssets.background)} alt="Prepared padded background with synthetic fill"/></article>
      <article><span>03 / CAPABILITIES</span><h2>A small true parallax step.</h2><p>Two independent textured planes at authored relative depths; a Three perspective camera samples pure world keyframes. This is not a depth map, mesh, Gaussian splat, depth-of-field simulation or arbitrary orbit.</p><p className={styles.caption}>No model calls · no paid provider · GPU feature probe · static fallback · manual release.</p><Link href="/camera-lab/depth-projection">Compare authored depth projection →</Link></article>
    </section>
  </main>;
}
