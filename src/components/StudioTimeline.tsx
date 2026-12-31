"use client";
import {useMemo,useSyncExternalStore,type CSSProperties} from "react";
import type {StudioProject} from "../domain/studio";
import type {Project} from "../domain/project";
import {createTimeline} from "../engine/timeline";
import {soundEvents} from "../engine/studio-audio";
import type {StudioTimelineBridge} from "../engine/studio-timeline-bridge";
import styles from "./studio.module.css";
export function StudioTimeline({project,playback,urls,selected,disabled,select,bridge}:{project:StudioProject;playback:Project|null;urls:ReadonlyMap<string,string>;selected:string|null;disabled:boolean;select:(id:string)=>void;bridge:StudioTimelineBridge}){
 const timeline=useMemo(()=>playback?createTimeline(playback):null,[playback]),time=useSyncExternalStore(bridge.subscribe,bridge.read,()=>0);
 const duration=timeline?.duration??0,events=useMemo(()=>timeline?soundEvents(project,timeline):[],[project,timeline]);
 const ticks=useMemo(()=>{if(!duration)return [];const step=[.5,1,2,5,10,20,30,60,120].find(s=>duration/s<=10)??120;return Array.from({length:Math.floor(duration/step)+1},(_,i)=>i*step)},[duration]);
 const pct=(t:number)=>`${100*t/Math.max(duration,.001)}%`;
 const seek=(target:number)=>bridge.seek(Math.round(Math.min(duration,Math.max(0,target))*100)/100);
 return <section className={styles.timeline} aria-label="Scene timeline"><div className={styles.panelTitle}>SCENE TIMELINE <span>{project.scenes.length} scenes · {duration.toFixed(2)} s</span></div>
 {!timeline?<p>{project.scenes.length?"Preparing local timeline…":"No scenes yet."}</p>:<>
 <div className={styles.timelineReadout}><span data-testid="studio-timeline-position">{time.toFixed(2)} / {duration.toFixed(2)} s</span><span>CLICK / DRAG RULER · ← → SEEK</span></div>
 <div className={styles.timelineScroll} tabIndex={0} aria-label="Scrollable time-scaled timeline">
 <div className={styles.timelineTrack} style={{"--track-desktop":`${Math.ceil(duration*48)}px`,"--track-mobile":`${Math.ceil(duration*36)}px`} as CSSProperties}>
 <div className={styles.timelineRuler} role="slider" tabIndex={disabled?-1:0} aria-disabled={disabled} aria-label="Studio time ruler" aria-valuemin={0} aria-valuemax={duration} aria-valuenow={Math.min(duration,time)} aria-valuetext={`${time.toFixed(2)} seconds`} data-testid="studio-time-ruler"
 onPointerDown={e=>{if(disabled||e.button!==0)return;e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);const r=e.currentTarget.getBoundingClientRect();seek((e.clientX-r.left)/r.width*duration)}}
 onPointerMove={e=>{if(disabled||!e.currentTarget.hasPointerCapture(e.pointerId))return;const r=e.currentTarget.getBoundingClientRect();seek((e.clientX-r.left)/r.width*duration)}}
 onPointerUp={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}}
 onKeyDown={e=>{if(disabled)return;const d=e.key==="ArrowLeft"?-.25:e.key==="ArrowRight"?.25:e.key==="PageDown"?-1:e.key==="PageUp"?1:0;if(d||e.key==="Home"||e.key==="End"){e.preventDefault();seek(e.key==="Home"?0:e.key==="End"?duration:time+d)}}}>
 {ticks.map(t=><span key={t} style={{left:pct(t)}}>{Number(t.toFixed(2))}s</span>)}
 </div>
 <div className={styles.visualLane} aria-label="Time-scaled photographs">{timeline.clips.map(c=>{const s=project.scenes[c.index];return <button type="button" className={styles.timelineClip} style={{left:pct(c.start),width:pct(c.end-c.start),top:`${(c.index%2)*52}px`}} data-testid="studio-scene" data-scene-id={s.id} data-start={c.start.toFixed(3)} data-end={c.end.toFixed(3)} aria-pressed={selected===s.id} key={s.id} onClick={()=>{select(s.id);seek(c.start)}} disabled={disabled} title={`${s.title} · ${c.start.toFixed(2)}–${c.end.toFixed(2)}s`}><img src={urls.get(s.assetId)} alt=""/><span>#{String(c.index+1).padStart(2,"0")} · {s.title}</span><small>{s.duration.toFixed(1)} s · {s.spatial?"3D PLANES · ":""}{s.transition.type==="cut"?"CUT":`DISSOLVE ${s.transition.duration}s`}</small></button>})}</div>
 {events.length>0&&<div className={styles.timelineSound} aria-label="Scene audio timeline"><span>SOUND / LOCAL CLIPS</span><div className={styles.soundTracks}>{events.map(e=>{const idx=project.scenes.findIndex(s=>s.id===e.id);return <button key={e.id} type="button" data-testid={idx<0?"global-sound-lane":"scene-sound-lane"} data-start={e.start.toFixed(3)} data-end={(e.start+e.duration).toFixed(3)} style={{left:pct(e.start),width:pct(e.duration),top:`${idx<0?0:26+(idx%2)*26}px`}} disabled={disabled} onClick={()=>{if(idx>=0)select(e.id);seek(e.start)}} title={`${idx<0?"Global sound":project.scenes[idx].title} · ${e.start.toFixed(2)}–${(e.start+e.duration).toFixed(2)}s`}>{idx<0?"GLOBAL":`SOUND ${idx+1}`}</button>})}</div></div>}
 <div aria-hidden="true" data-testid="studio-playhead" data-time={time.toFixed(3)} className={styles.playhead} style={{left:pct(Math.min(duration,time))}}/>
 </div></div></>}
 </section>;
}
