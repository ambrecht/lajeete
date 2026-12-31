"use client";
import Link from "next/link";
import {useEffect,useMemo,useState} from "react";
import type {Project} from "../domain/project";
import {createTimeline,frameAt} from "../engine/timeline";
import {PhotoStage} from "./PhotoStage";
import styles from "./reader.module.css";

export default function Reader({project}:{project:Project}){
  const timeline=useMemo(()=>createTimeline(project),[project]);
  const [index,setIndex]=useState(0);
  const clip=timeline.clips[index];
  const frame=frameAt(timeline,clip.start+clip.scene.duration/2);
  const count=timeline.clips.length;
  useEffect(()=>{
    const listener=(e:KeyboardEvent)=>{
      if(!(e.target instanceof HTMLElement)||e.target.closest("button,a,input,select")||e.metaKey||e.ctrlKey||e.altKey) return;
      if(e.key==="ArrowLeft")setIndex(i=>Math.max(0,i-1));
      if(e.key==="ArrowRight")setIndex(i=>Math.min(count-1,i+1));
    };
    window.addEventListener("keydown",listener);return()=>window.removeEventListener("keydown",listener);
  },[count]);
  return <main className={styles.reader}>
    <header><Link href="/">PM / 01 ↖</Link><span>PHOTO-ROMAN · {project.title}</span><Link href="/cinema">CINEMA →</Link></header>
    <div className={styles.page}>
      <div className={styles.photo}><PhotoStage project={project} frame={frame} reducedMotion/></div>
      <section className={styles.text}><p className={styles.label}>PLATE {String(index+1).padStart(2,"0")} / {count}</p><h1>{clip.scene.title}</h1><p className={styles.prose}>{clip.scene.caption||" "}</p></section>
    </div>
    <footer><button disabled={index===0} onClick={()=>setIndex(i=>i-1)}>← Previous</button><span>Manual reading · no automatic playback</span><button disabled={index===count-1} onClick={()=>setIndex(i=>i+1)}>Next →</button></footer>
  </main>;
}
