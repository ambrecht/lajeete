"use client";
import Link from "next/link";
import {demoAssetUrl} from "./demo-asset-url";
import {useEffect,useRef,useState} from "react";
import {ballroomVideoRecipe as recipe} from "../domain/video-recipe";
import {videoTimeToCameraTime} from "../engine/video-import";
import {sampleWorldCamera,imageTransform} from "../engine/camera";
import {multiplaneProgram,matchedReferenceScale} from "../engine/spatial-demo";
import {probeLocalVideo,type VideoSource} from "./probe-local-video";
import {useVideoComparison} from "./useVideoComparison";
import styles from "./depth-lab.module.css";
import lab from "./gaussian-lab.module.css";
const originalAlt="Original generated photograph of an abandoned ballroom";
function Photo({transform=`scale(${matchedReferenceScale})`}:{transform?:string}){
 const [failed,setFailed]=useState(false),image=useRef<HTMLImageElement>(null);useEffect(()=>{const e=image.current;if(e?.complete&&!e.naturalWidth)setFailed(true);},[]);
 return failed?<p role="status" className={styles.empty}>Original ballroom photograph unavailable.</p>:<img ref={image} alt={originalAlt} src={demoAssetUrl(recipe.original)} style={{transform}} onError={()=>setFailed(true)}/>;
}
export default function VideoLab(){
 const [source,setSource]=useState<VideoSource>({kind:"authored"}),[enabled,setEnabled]=useState(false),[generation,setGeneration]=useState(0),[reduced,setReduced]=useState(false),[importStatus,setImportStatus]=useState("");
 const input=useRef<HTMLInputElement>(null),importGeneration=useRef(0);const pane=useVideoComparison(source,enabled,generation),actual=enabled&&pane.status==="ready";
 useEffect(()=>{const q=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(q.matches);update();q.addEventListener("change",update);return()=>q.removeEventListener("change",update);},[]);
 const release=()=>{pane.pause();setEnabled(false);};const activate=()=>{setGeneration(n=>n+1);setEnabled(true);};
 const loadFile=async(file:File|undefined)=>{const id=++importGeneration.current;if(!file)return;setImportStatus("Checking actual local video metadata…");try{const checked=await probeLocalVideo(file);if(id!==importGeneration.current)return;release();setSource(checked);setImportStatus("Local video validated by browser. Activate to view; no upload or persistence.");}catch(e){if(id===importGeneration.current)setImportStatus(e instanceof Error?e.message:"Local video invalid.");}finally{if(id===importGeneration.current&&input.current)input.current.value="";}};
 const resetSource=()=>{importGeneration.current++;release();setSource({kind:"authored"});setImportStatus("Original prepared ballroom video selected.");};
 useEffect(()=>{const handle=(e:KeyboardEvent)=>{if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!(e.target instanceof HTMLElement)||e.target.closest("button,a,input,select,textarea,[contenteditable=true]"))return;if(e.code==="Space"){e.preventDefault();void pane.toggle();}if(e.key==="ArrowLeft"){e.preventDefault();pane.seek(pane.time-.25);}if(e.key==="ArrowRight"){e.preventDefault();pane.seek(pane.time+.25);}};window.addEventListener("keydown",handle);return()=>window.removeEventListener("keydown",handle);},[pane.time,pane.seek,pane.toggle]);
 const x=reduced?0:sampleWorldCamera(multiplaneProgram,videoTimeToCameraTime(pane.time,pane.metadata.duration)).position[0],imagePose={centerX:.5+x/(7.2*.72),centerY:.5,scale:matchedReferenceScale};
 return <main className={styles.lab}>
  <header className={styles.nav}><Link href="/camera-lab">PM / CAMERA LAB ↖</Link><span>EXPERIMENT E / GENESIS 3.5</span><Link href="/camera-lab/gaussian">GAUSSIAN STUDY →</Link></header>
  <section className={styles.intro}><div><p className={styles.label}>NATIVE VIDEO / LOCAL IMPORT</p><h1>The ballroom in time.</h1><p className={styles.lead}>Original ballroom still, live 2D image-plane camera A, and native video E on one media clock.</p></div><aside className={styles.note}><strong>PREPARED AUTHOR CAMERA VIDEO / NOT A GENERATIVE MODEL</strong><p>The bundled silent 7-second sequence is rendered from the same original generated still with an authored 2D crop, 24 frames per second. No inferred geometry or AI video provider. Your compatible local MP4/WebM stays on this device.</p></aside></section>
  <section className={styles.comparison} aria-label="Ballroom video comparison">
   <figure><figcaption>01 / MATCHED STATIC REFERENCE</figcaption><div data-testid="video-static" className={styles.frame}><Photo/></div></figure>
   <figure><figcaption>02 / IMAGE-PLANE CAMERA A</figcaption><div data-testid="video-image-plane" className={styles.frame}><Photo transform={imageTransform(imagePose)}/></div></figure>
   <figure><figcaption>03 / NATIVE VIDEO E · {actual?"ACTIVE":pane.status==="fallback"?"STATIC FALLBACK":pane.status==="loading"?"LOADING":"NOT ACTIVE"}</figcaption>
    <div data-testid="native-video-pane" data-render-state={pane.status} data-source-kind={source.kind} data-format={pane.format} data-native-time={actual?pane.nativeTime.toFixed(3):""} data-presented-time={actual?pane.presentedTime?.toFixed(3)??"":""} data-presented-frames={actual?pane.presentedFrames??"":""} data-seeking={pane.seeking} data-url-released={pane.releasedUrl} data-video-width={actual?pane.metadata.width:""} data-video-height={actual?pane.metadata.height:""} className={styles.frame}>
     {enabled&&<video key={generation} ref={pane.video} muted playsInline preload="auto" aria-label="Actual native video sequence" className={`${lab.video} ${actual?styles.visibleCanvas:styles.hiddenCanvas}`}/>}{!actual&&<Photo/>}
     {pane.status==="loading"&&<span className={styles.badge}>Decoding native video…</span>}{pane.status==="fallback"&&<span role="status" className={styles.badge}>{pane.reason}</span>}{actual&&pane.seeking&&<span className={styles.badge}>Seeking native frame…</span>}
    </div>{actual&&<small className={styles.stats}>{pane.metadata.width}×{pane.metadata.height} · {pane.format} · decoded clock {pane.nativeTime.toFixed(2)}s</small>}
   </figure>
  </section>
  <section className={styles.controls}><div className={styles.playrow}>{enabled?<button onClick={release}>Release video</button>:<button className={styles.primary} onClick={activate}>Activate native video</button>}{enabled&&pane.status==="fallback"&&<button onClick={activate}>Retry video</button>}
   <button onClick={()=>void pane.toggle()} disabled={!actual} aria-label={pane.playing?"Pause video camera":"Play video camera"}>{pane.playing?"Ⅱ Pause":"▶ Play"}</button><button onClick={()=>pane.seek(0)} disabled={!actual}>↺ Reset time</button><span data-testid="video-time">{pane.time.toFixed(2)} / {pane.metadata.duration.toFixed(2)} s</span>
  </div><input type="range" min="0" max={pane.metadata.duration} step=".01" value={pane.time} disabled={!actual} onChange={e=>pane.seek(Number(e.target.value))} aria-label="Native video timeline"/>
   <div className={styles.readout}><span>Native currentTime <strong>{actual?pane.nativeTime.toFixed(3):"—"}</strong></span><span>Presented frame time <strong>{actual&&pane.presentedTime!==null?pane.presentedTime.toFixed(3):"not reported"}</strong></span><span>Source <strong className={lab.sourceName} data-testid="video-source">{source.kind==="authored"?"PREPARED BALLROOM":`LOCAL FILE · ${source.file.name}`}</strong></span></div>
   <p className={styles.qualityNote}>Native video is the only playback clock. Paused seeking waits for the decoder; presented frame timestamps depend on codec/frame rate and browser API. Video comparison is kept muted. No autoplay.</p>
   {reduced&&<p role="status" className={styles.warning}>Reduced motion enabled: A remains centered. Explicit video play/seek retains the video's actual authored frame content.</p>}{pane.playNotice&&<p role="status" className={styles.warning}>{pane.playNotice}</p>}
  </section>
  <section className={styles.notes}><article><span>01 / AUTHORED SAMPLE</span><h2>One original ballroom.</h2><p>Prepared 960×720 silent MP4/H264 and WebM/VP9, actual 168 frames at 24fps. The bounded A crop is rendered offline from the same source; E demonstrates native video transport/clip import, not a second geometry technique.</p><p><a href={demoAssetUrl(recipe.sources[0].src)} download>MP4 sample ↓</a><br/><a href={demoAssetUrl(recipe.sources[1].src)} download>WebM sample ↓</a></p></article>
   <article className={lab.importPanel}><span>02 / LOCAL VIDEO</span><h2>Import a native clip.</h2><p>Compatible MP4 or WebM, ≤32MiB, 0.2–120s, max1920-pixel side and 2.07MP. Actual browser metadata is checked before replacing a selected source. No upload or persistence; local source may differ from ballroom.</p><label>Choose local video<input ref={input} type="file" accept="video/mp4,video/webm,.mp4,.webm" aria-label="Import compatible video" onChange={e=>void loadFile(e.target.files?.[0])}/></label><button onClick={resetSource}>Return to prepared ballroom</button>{importStatus&&<p role="status" className={lab.importStatus}>{importStatus}</p>}</article>
   <article><span>03 / CAMERA LAB</span><h2>Compare actual methods.</h2><p>All five methods now offer the same original ballroom. The earlier B/C chair studies remain independent. External generative-video provider not enabled.</p><p><Link href="/camera-lab">A / image-plane camera →</Link><br/><Link href="/camera-lab/ballroom-spatial">B + C / same-shot ballroom →</Link><br/><Link href="/camera-lab/multiplane">Earlier chair B →</Link><br/><Link href="/camera-lab/depth-projection">Earlier chair C →</Link><br/><Link href="/camera-lab/gaussian">D / ballroom Gaussian →</Link></p></article></section>
 </main>;
}
