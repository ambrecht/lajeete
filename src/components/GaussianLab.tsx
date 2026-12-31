"use client";
import { demoAssetUrl } from "./demo-asset-url";
import Link from "next/link";
import {useCallback,useEffect,useRef,useState} from "react";
import {ballroomGaussianRecipe as recipe} from "../domain/gaussian-recipe";
import {inspectGaussianPly,maximumGaussianPlyBytes} from "../engine/gaussian-ply";
import {multiplaneProgram,matchedReferenceScale} from "../engine/spatial-demo";
import {sampleWorldCamera,imageTransform} from "../engine/camera";
import {Transport} from "../engine/transport";
import type {SpatialQuality} from "../engine/spatial-budget";
import {useGaussian,type GaussianSource} from "./useGaussian";
import styles from "./depth-lab.module.css";
import lab from "./gaussian-lab.module.css";
const now=()=>performance.now()/1000;
const originalAlt="Original generated photograph of an abandoned ballroom";
function Photo({transform=`scale(${matchedReferenceScale})`}:{transform?:string}){
  const [failed,setFailed]=useState(false),image=useRef<HTMLImageElement>(null);
  useEffect(()=>{const el=image.current;if(el?.complete&&el.naturalWidth===0)setFailed(true);},[]);
  return failed?<p role="status" className={styles.empty}>Original ballroom photograph unavailable.</p>:<img ref={image} alt={originalAlt} src={demoAssetUrl(recipe.original)} style={{transform}} onError={()=>setFailed(true)}/>;
}
export default function GaussianLab(){
  const [transport]=useState(()=>new Transport(multiplaneProgram.duration));
  const [source,setSource]=useState<GaussianSource>({kind:"authored"}),[enabled,setEnabled]=useState(false),[generation,setGeneration]=useState(0);
  const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(false),[quality,setQuality]=useState<SpatialQuality>("reference");
  const [importStatus,setImportStatus]=useState(""),importGeneration=useRef(0),fileInput=useRef<HTMLInputElement>(null);
  const pane=useGaussian(source,enabled,generation,time,reduced,playing,quality),d=pane.diagnostics,actual=enabled&&pane.status==="ready";
  useEffect(()=>{const q=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(q.matches);update();q.addEventListener("change",update);return()=>q.removeEventListener("change",update);},[]);
  const pause=useCallback(()=>{transport.pause(now());setTime(transport.position(now()));setPlaying(false);},[transport]);
  useEffect(()=>{if(!actual&&playing)pause();},[actual,playing,pause]);
  useEffect(()=>{if(!playing)return;let raf=0;const tick=()=>{setTime(transport.tick(now()));if(transport.status==="ended"){setPlaying(false);return;}raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);},[playing,transport]);
  const seek=useCallback((t:number)=>{transport.seek(t,now());setTime(transport.position(now()));if(transport.status==="ended")setPlaying(false);},[transport]);
  const toggle=useCallback(()=>{if(!actual)return;if(transport.status==="playing")pause();else{transport.play(now());setTime(transport.position(now()));setPlaying(true);}},[actual,pause,transport]);
  useEffect(()=>{const handle=(e:KeyboardEvent)=>{if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!(e.target instanceof HTMLElement)||e.target.closest("button,a,input,select,textarea,[contenteditable=true]"))return;if(e.code==="Space"){e.preventDefault();toggle();}if(e.key==="ArrowLeft"){e.preventDefault();seek(transport.position(now())-.25);}if(e.key==="ArrowRight"){e.preventDefault();seek(transport.position(now())+.25);}};window.addEventListener("keydown",handle);return()=>window.removeEventListener("keydown",handle);},[seek,toggle,transport]);
  const activate=()=>{pause();seek(0);setGeneration(v=>v+1);setEnabled(true);};
  const release=()=>{pause();setEnabled(false);};
  const loadFile=async(file:File|undefined)=>{
    const id=++importGeneration.current;if(!file)return;
    setImportStatus("Validating local file…");
    try{
      if(!file.name.toLowerCase().endsWith(".ply")||file.size>maximumGaussianPlyBytes||file.size<100)throw new Error("Choose a compatible bounded .ply file (max 32,768 splats).");
      const bytes=new Uint8Array(await file.arrayBuffer()),info=inspectGaussianPly(bytes);if(id!==importGeneration.current)return;
      release();seek(0);setSource({kind:"local",bytes,name:file.name,count:info.count});setImportStatus("Compatible local file validated. Activate to render; nothing uploaded.");
    }catch(e){if(id===importGeneration.current)setImportStatus(e instanceof Error?e.message:"Local file invalid.");}
    finally{if(id===importGeneration.current&&fileInput.current)fileInput.current.value="";}
  };
  const resetSource=()=>{importGeneration.current++;release();seek(0);setSource({kind:"authored"});setImportStatus("Original authored ballroom source selected.");};
  const programX=sampleWorldCamera(multiplaneProgram,time).position[0],x=reduced?0:programX;
  const imagePose={centerX:.5+x/(7.2*.72),centerY:.5,scale:matchedReferenceScale};
  return <main className={styles.lab}>
    <header className={styles.nav}><Link href="/camera-lab">PM / CAMERA LAB ↖</Link><span>EXPERIMENT D / GENESIS 3.4</span><Link href="/camera-lab/ballroom-spatial">BALLROOM B + C →</Link></header>
    <section className={styles.intro}><div><p className={styles.label}>AUTHORED GAUSSIAN SPLATS / SPARK WEBGL2</p><h1>The empty ballroom.</h1><p className={styles.lead}>The same original generated ballroom photograph, a two-dimensional crop, and a real GPU Gaussian scene on the shared bounded camera path.</p></div><aside className={styles.note}><strong>MANUALLY AUTHORED / NOT REAL 3D RECONSTRUCTION</strong><p>27,648 anisotropic Gaussian primitives, sampled from the original pixels and placed on five manually declared planes. This is a true Gaussian renderer, not AI inference, a measured room or recovered unseen surfaces.</p></aside></section>
    <section className={styles.comparison} aria-label="Ballroom camera comparison">
      <figure><figcaption>01 / MATCHED STATIC REFERENCE</figcaption><div className={styles.frame} data-testid="gaussian-static"><Photo/></div></figure>
      <figure><figcaption>02 / IMAGE-PLANE CAMERA A</figcaption><div className={styles.frame} data-testid="gaussian-image-plane"><Photo transform={imageTransform(imagePose)}/></div></figure>
      <figure><figcaption>03 / GAUSSIAN CAMERA D · {actual?"SPARK WEBGL2":pane.status==="fallback"?"STATIC FALLBACK":pane.status==="loading"?"LOADING":"NOT ACTIVE"}</figcaption>
        <div ref={pane.surface} className={styles.frame} data-testid="gaussian-renderer" data-render-state={pane.status} data-source-kind={source.kind} data-rendered-time={actual?d?.time.toFixed(3):""} data-camera-x={actual?d?.cameraX.toFixed(3):""}
          data-splat-count={actual?d?.decodedSplats:""} data-active-splats={actual?d?.activeSplats:""} data-draw-calls={actual?d?.drawCalls:""} data-triangles={actual?d?.triangles:""} data-textures={actual?d?.textures:""} data-geometries={actual?d?.geometries:""}
          data-buffer-width={actual?d?.bufferWidth:""} data-buffer-height={actual?d?.bufferHeight:""} data-render-count={actual?d?.renderCount:""} data-buffer-allocations={actual?d?.bufferAllocations:""} data-disposed-textures={pane.disposal?.textures??""} data-disposed-geometries={pane.disposal?.geometries??""} data-context-release-requested={pane.disposal?.contextReleaseRequested??""}>
          {enabled&&<canvas key={generation} ref={pane.canvas} className={actual?styles.visibleCanvas:styles.hiddenCanvas} aria-label="Actual Spark Gaussian splat projection"/>}
          {!actual&&<Photo/>}{pane.status==="loading"&&<span className={styles.badge}>Decoding and sorting local Gaussian PLY…</span>}{pane.status==="fallback"&&<span className={styles.badge} role="status">{pane.reason}</span>}
        </div>{actual&&d&&<small className={styles.stats}>{d.decodedSplats.toLocaleString("en-US")} decoded · {d.activeSplats.toLocaleString("en-US")} active · {d.drawCalls} draw calls · rendered {d.time.toFixed(2)} s</small>}
      </figure>
    </section>
    <section className={styles.controls}>
      <div className={styles.playrow}>{enabled?<button onClick={release}>Release Gaussian renderer</button>:<button className={styles.primary} onClick={activate}>Activate Gaussian renderer</button>}
        {pane.status==="fallback"&&enabled&&<button onClick={activate}>Retry Gaussian renderer</button>}
        <button onClick={toggle} disabled={!actual} aria-label={playing?"Pause Gaussian camera":"Play Gaussian camera"}>{playing?"Ⅱ Pause":"▶ Play"}</button><button onClick={()=>seek(0)}>↺ Reset time</button>
        <label className={styles.quality}>Preview quality <select aria-label="Gaussian preview quality" value={quality} onChange={e=>setQuality(e.target.value as SpatialQuality)}><option value="reference">Reference</option><option value="economy">Economy · lower raster</option></select></label><span data-testid="gaussian-time">{time.toFixed(2)} / 7.00 s</span>
      </div><input type="range" min="0" max={multiplaneProgram.duration} step=".01" value={time} onChange={e=>seek(Number(e.target.value))} aria-label="Gaussian camera timeline"/>
      <div className={styles.readout}><span>Program x <strong>{programX.toFixed(3)} m</strong></span><span>Actual Gaussian x <strong>{actual?d?.cameraX.toFixed(3):"—"}</strong></span><span>Source <strong className={lab.sourceName} data-testid="gaussian-source">{source.kind==="authored"?"AUTHORED BALLROOM":`LOCAL FILE · ${source.name}`}</strong></span></div>
      <p className={styles.qualityNote}>Actual asynchronous Spark sort is awaited before displaying a pose; rendered time may lag during playback and converges after pause/seek. Economy lowers raster, not splat count or camera path.</p>
      {reduced&&<p className={styles.warning} role="status">Reduced-motion preference active: numerical time changes, image and Gaussian cameras remain centered.</p>}
      {pane.disposal&&pane.status!=="ready"&&<p className={styles.warning}>Released renderer · Three accounting {pane.disposal.geometries} geometries / {pane.disposal.textures} textures retained before context disposal; context release {pane.disposal.contextReleaseRequested?"requested":"not available"}.</p>}
    </section>
    <section className={styles.notes}>
      <article><span>01 / SOURCE + GEOMETRY</span><h2>One original image.</h2><p>Grayscale source colors sampled on a 192×144 grid; five authored inverse-depth planes (pillar, back, side wall, floor, ceiling). Surface tangent Gaussians overlap. No occluded image content reconstructed; edges may blur or reveal black gaps.</p><p><a href={demoAssetUrl(recipe.ply)} download>Download the authored Gaussian PLY ↓</a></p></article>
      <article className={lab.importPanel}><span>02 / LOCAL FILE ONLY</span><h2>Import a compatible PLY.</h2><p>Binary little-endian Gaussian PLY 1.0, SH DC only, exact documented fields and camera coordinate frame, no extra elements; up to 32,768 splats. Not arbitrary point-cloud, SPZ or compressed PLY. Your bytes remain in browser memory; no upload, no persistence.</p><label>Choose local .ply<input ref={fileInput} type="file" accept=".ply" onChange={e=>void loadFile(e.target.files?.[0])} aria-label="Import compatible Gaussian PLY"/></label><button onClick={resetSource}>Return to authored ballroom</button>{importStatus&&<p role="status" className={lab.importStatus}>{importStatus}</p>}</article>
      <article><span>03 / LIMITS + RIGHTS</span><h2>Real rendering, authored space.</h2><p>Source is original AI-generated still (not a photographed room). Only ±0.12 m illustrative lateral movement, no model calls, no recovered geometry or optical focus. Imported files are not assumed to match the reference photo; ensure your own usage rights.</p><p><Link href="/camera-lab/ballroom-spatial">Same-shot ballroom B + C →</Link><br/><Link href="/camera-lab/video">A image-plane and E prepared video →</Link><br/><Link href="/camera-lab/multiplane">Previous two-plane study →</Link><br/><Link href="/camera-lab/depth-projection">Previous authored depth study →</Link><br/><a href={demoAssetUrl("/licenses/spark-MIT.txt")}>Spark MIT license</a></p></article>
    </section>
  </main>;
}
