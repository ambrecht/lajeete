"use client";
import Link from "next/link";
import {demoAssetUrl} from "./demo-asset-url";
import {useCallback,useEffect,useRef,useState} from "react";
import {ballroomGeometry as recipe} from "../engine/ballroom-geometry";
import {multiplaneProgram,matchedReferenceScale} from "../engine/spatial-demo";
import {sampleWorldCamera} from "../engine/camera";
import {Transport} from "../engine/transport";
import type {SpatialQuality} from "../engine/spatial-budget";
import type {BallroomDiagnostics} from "../renderers/ballroom";
import {useSpatialPane} from "./useSpatialPane";
import styles from "./depth-lab.module.css";
const now=()=>performance.now()/1000;
const originalAlt="Original generated photograph of an abandoned ballroom";
function Still(){
 const [failed,setFailed]=useState(false),image=useRef<HTMLImageElement>(null);
 useEffect(()=>{const el=image.current;if(el?.complete&&el.naturalWidth===0)setFailed(true)},[]);
 return failed?<p role="status" className={styles.empty}>Original ballroom photograph unavailable.</p>:<img ref={image} alt={originalAlt} src={demoAssetUrl(recipe.source)} style={{transform:`scale(${matchedReferenceScale})`}} onError={()=>setFailed(true)}/>;
}
function Pane({kind,title,pane,enabled,generation}:{kind:"planes"|"depth";title:string;pane:ReturnType<typeof useSpatialPane>;enabled:boolean;generation:number}){
 const {surface,canvas,status,reason,diagnostics,disposal}=pane,active=enabled&&status==="ready",d=active?diagnostics as BallroomDiagnostics:null;
 return <figure><figcaption>{title} / {active?"WEBGL2 ACTIVE":status==="fallback"?"STATIC FALLBACK":status==="loading"?"LOADING":"NOT ACTIVE"}</figcaption>
  <div ref={surface} className={styles.frame} data-testid={`ballroom-${kind}`} data-render-state={status}
   data-rendered-time={d?.time.toFixed(3)??""} data-camera-x={d?.cameraX.toFixed(3)??""}
   data-textures={d?.textures??""} data-geometries={d?.geometries??""} data-draw-calls={d?.drawCalls??""}
   data-buffer-width={d?.bufferWidth??""} data-buffer-height={d?.bufferHeight??""} data-render-count={d?.renderCount??""}
   data-buffer-allocations={d?.bufferAllocations??""} data-frame-reused={d?.frameReused??""}
   data-vertices={d?.vertices??""} data-triangles={d?.triangles??""} data-omitted-triangles={d?.omittedTriangles??""} data-surfaces={d?.surfaces??""}
   data-disposed-textures={disposal?.textures??""} data-disposed-geometries={disposal?.geometries??""}>
   {enabled&&<canvas key={generation} ref={canvas} className={active?styles.visibleCanvas:styles.hiddenCanvas} aria-label={kind==="planes"?"Five discrete authored ballroom planes":"Actual authored ballroom positive depth mesh"}/>}
   {!active&&<Still/>}{status==="loading"&&<span className={styles.badge}>Preparing local assets…</span>}{status==="fallback"&&<span className={styles.badge} role="status">{reason}</span>}
  </div>{d&&<small className={styles.stats}>{d.surfaces} {kind==="planes"?"discrete surfaces":"depth mesh"} · {d.triangles.toLocaleString("en-US")} faces · {d.omittedTriangles.toLocaleString("en-US")} omitted · no hidden fill</small>}
 </figure>;
}
export default function BallroomLab(){
 const [transport]=useState(()=>new Transport(multiplaneProgram.duration));
 const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[enabled,setEnabled]=useState(false),[generation,setGeneration]=useState(0);
 const [reduced,setReduced]=useState(false),[quality,setQuality]=useState<SpatialQuality>("reference");
 const planes=useSpatialPane("ballroom-planes",enabled,generation,time,reduced,false,playing,quality);
 const depth=useSpatialPane("ballroom-depth",enabled,generation,time,reduced,false,playing,quality);
 const ready=planes.status==="ready"||depth.status==="ready";
 useEffect(()=>{const q=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(q.matches);update();q.addEventListener("change",update);return()=>q.removeEventListener("change",update);},[]);
 const pause=useCallback(()=>{transport.pause(now());setTime(transport.position(now()));setPlaying(false)},[transport]);
 useEffect(()=>{if(!ready&&playing)pause()},[ready,playing,pause]);
 useEffect(()=>{if(!playing)return;let raf=0;const tick=()=>{setTime(transport.tick(now()));if(transport.status==="ended"){setPlaying(false);return;}raf=requestAnimationFrame(tick)};raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf)},[playing,transport]);
 const seek=useCallback((t:number)=>{transport.seek(t,now());setTime(transport.position(now()));if(transport.status==="ended")setPlaying(false)},[transport]);
 const toggle=useCallback(()=>{if(!ready)return;if(transport.status==="playing")pause();else{transport.play(now());setTime(transport.position(now()));setPlaying(true)}},[ready,pause,transport]);
 useEffect(()=>{
  const handle=(e:KeyboardEvent)=>{if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!(e.target instanceof HTMLElement)||e.target.closest("button,a,input,select,textarea,[contenteditable=true]"))return;
   if(e.code==="Space"){e.preventDefault();toggle()}if(e.key==="ArrowLeft"){e.preventDefault();seek(transport.position(now())-.25)}if(e.key==="ArrowRight"){e.preventDefault();seek(transport.position(now())+.25)}};
  window.addEventListener("keydown",handle);return()=>window.removeEventListener("keydown",handle);
 },[seek,toggle,transport]);
 const activate=()=>{pause();seek(0);setGeneration(v=>v+1);setEnabled(true)},release=()=>{pause();setEnabled(false)};
 const x=sampleWorldCamera(multiplaneProgram,time).position[0];
 return <main className={styles.lab}>
  <header className={styles.nav}><Link href="/camera-lab">PM / CAMERA LAB ↖</Link><span>EXPERIMENTS B + C / GENESIS 3.5.1</span><Link href="/camera-lab/gaussian">SPLAT STUDY →</Link></header>
  <section className={styles.intro}><div><p className={styles.label}>SAME-SHOT BALLROOM / AUTHORED GEOMETRY</p><h1>One room, five surfaces.</h1><p className={styles.lead}>The original ballroom photograph, five separate authored surfaces and a single calibrated depth mesh. Both spatial cameras use the same seven-second path as D Gaussian and E video.</p></div><aside className={styles.note}><strong>MANUAL PLANES / NOT INFERRED DEPTH</strong><p>Both methods use the exact same five hand-declared inverse-depth equations as the D Gaussian experiment. B separates each planar surface; C projects a positive 240×180 grid. No measured room or recovered unseen surfaces. A and E are image-plane only.</p></aside></section>
  <section className={styles.comparison} aria-label="Same-shot ballroom plane and depth comparison">
   <figure><figcaption>01 / MATCHED STATIC REFERENCE</figcaption><div className={styles.frame} data-testid="ballroom-static"><Still/></div></figure>
   <Pane kind="planes" title="02 / B · FIVE PLANAR SURFACES" pane={planes} enabled={enabled} generation={generation}/>
   <Pane kind="depth" title="03 / C · POSITIVE DEPTH MESH" pane={depth} enabled={enabled} generation={generation}/>
  </section>
  <section className={styles.controls}>
   <div className={styles.playrow}>{enabled?<button onClick={release}>Release ballroom renderers</button>:<button className={styles.primary} onClick={activate}>Activate ballroom renderers</button>}
    {enabled&&(planes.status==="fallback"||depth.status==="fallback")&&<button onClick={activate}>Retry ballroom renderers</button>}
    <button onClick={toggle} disabled={!ready} aria-label={playing?"Pause ballroom camera":"Play ballroom camera"}>{playing?"Ⅱ Pause":"▶ Play"}</button><button onClick={()=>seek(0)}>↺ Reset time</button>
    <label className={styles.quality}>Preview quality <select aria-label="Ballroom preview quality" value={quality} onChange={e=>setQuality(e.target.value as SpatialQuality)}><option value="reference">Reference</option><option value="economy">Economy · lower raster</option></select></label>
    <span data-testid="ballroom-time">{time.toFixed(2)} / 7.00 s</span>
   </div><input type="range" min="0" max={7} step=".01" value={time} onChange={e=>seek(Number(e.target.value))} aria-label="Ballroom camera timeline"/>
   <div className={styles.readout}><span>Program x <strong>{x.toFixed(3)} m</strong></span><span>B planes x <strong>{planes.diagnostics?.cameraX.toFixed(3)??"—"}</strong></span><span>C depth x <strong>{depth.diagnostics?.cameraX.toFixed(3)??"—"}</strong></span></div>
   <p className={styles.qualityNote}>Same source and camera geometry as D. Raster quality does not alter geometry; gaps remain black rather than inventing unseen pixels. Offscreen renderers catch up to the shared time.</p>
   {reduced&&<p className={styles.warning} role="status">Reduced-motion preference active: numerical time changes, both actual cameras remain centered.</p>}
   {planes.disposal&&planes.status!=="ready"&&<p className={styles.warning}>Released B: {planes.disposal.geometries} geometries / {planes.disposal.textures} textures retained.</p>}
   {depth.disposal&&depth.status!=="ready"&&<p className={styles.warning}>Released C: {depth.disposal.geometries} geometries / {depth.disposal.textures} textures retained.</p>}
  </section>
  <section className={styles.notes}>
   <article><span>01 / SAME SOURCE A–E</span><h2>One original ballroom.</h2><p>All five methods now offer this identical original source. For the matching fixed seven-second crop, see <Link href="/camera-lab/video">A image-plane and E prepared video →</Link>; for D see <Link href="/camera-lab/gaussian">Gaussian →</Link>. Earlier independent B/C chair studies remain available.</p></article>
   <article><span>02 / AUTHORED DISTANCES</span><h2>Five discrete planes.</h2><p>B omits every triangle crossing region identity. C samples the positive millimetre field and omits triangles across jumps greater than 350mm. Their common geometry is intentional, so results are similar; C is not a recovered depth map.</p><img src={demoAssetUrl(recipe.preview)} alt="Grayscale visualization of authored ballroom depth"/></article>
   <article><span>03 / LIMITS</span><h2>What is not there.</h2><p>Original color samples only, no hidden fill, no 3D scan, generative video or AI model. Positions and depths are illustrative metres; fixed orientation, 50mm source/54mm preview and ±0.12m truck. Compared methods remain opt-in in independent experiments.</p><p><Link href="/camera-lab/multiplane">Earlier chair B →</Link><br/><Link href="/camera-lab/depth-projection">Earlier chair C →</Link></p></article>
  </section>
 </main>
}
