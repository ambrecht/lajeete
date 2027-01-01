"use client";
import {useEffect,useRef} from "react";
import {originalLook,opticalTones,type OpticalLook,type OpticalTone} from "../engine/optical";
import styles from "./cinema.module.css";
const toneLabels:Record<OpticalTone,string>={original:"Original / bypass",silver:"Silver / luminous",noir:"Noir / deep blacks",matte:"Matte / soft print"};
export function OpticalControls({look,onChange,continuity=false}:{look:OpticalLook;onChange:(value:OpticalLook)=>void;continuity?:boolean}){
  const details=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(e.key==="Escape"&&details.current?.open){details.current.open=false;details.current.querySelector("summary")?.focus();}};
    document.addEventListener("keydown",key);return ()=>document.removeEventListener("keydown",key);
  },[]);
  const bypass=look.tone==="original"&&!look.grain&&!look.vignette&&!look.softDissolve;
  return <div className={styles.lookBar} aria-label="Photographic darkroom">
    <label className={styles.lookSelect}><span>PRINT / BILD</span><select aria-label="Photographic tone" value={look.tone} onChange={e=>{const tone=e.target.value;if(opticalTones.includes(tone as OpticalTone))onChange({...look,tone:tone as OpticalTone});}}>{opticalTones.map(tone=><option key={tone} value={tone}>{toneLabels[tone]}</option>)}</select></label>
    <details ref={details} className={styles.opticalDetails}><summary>OPTICS <span>{Number(look.grain)+Number(look.vignette)+Number(look.softDissolve)}</span></summary>
      <div className={styles.opticalPanel}>
        <strong>Photographic darkroom</strong>
        <p>{continuity?"Same print treatment across both edits and all negatives. Non-destructive preview.":"Same negative, same time. A non-destructive preview across A, B and C."}</p>
        <label><input type="checkbox" checked={look.grain} onChange={e=>onChange({...look,grain:e.target.checked})}/> Fine static grain</label>
        <label><input type="checkbox" checked={look.vignette} onChange={e=>onChange({...look,vignette:e.target.checked})}/> Gentle edge falloff</label>
        <label><input type="checkbox" checked={look.softDissolve} onChange={e=>onChange({...look,softDissolve:e.target.checked})}/> Soft dissolve curve</label>
        <button type="button" onClick={()=>onChange(originalLook)} disabled={bypass}>Original · all effects off</button>
        <button type="button" onClick={()=>{if(details.current)details.current.open=false;details.current?.querySelector("summary")?.focus();}}>Close</button>
      </div>
    </details>
  </div>;
}
