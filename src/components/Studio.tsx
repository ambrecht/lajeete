"use client";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import {createStudioScene,emptyStudio,normalizeStudioCuts,resizeStudioScene,setStudioPreset,studioLimits,studioPlaybackProject,studioProjectSchema,type StudioProject,type StudioScene,type StudioSnapshot} from "../domain/studio";
import {prepareStudioFile,verifyStudioSnapshot} from "../engine/studio-media";
import {exportStudioZip,importStudioZip} from "../engine/studio-zip";
import {loadStudio,saveStudio} from "../engine/studio-storage";
import {constrainImagePose,imagePresets,imageProgramFromPoses,type ImagePreset} from "../engine/camera";
import type {ImagePose,Easing} from "../domain/camera";
import {probeStudioMedia,verifyStudioDecodedMedia} from "./probe-studio-media";
import {StudioPreview} from "./StudioPreview";
import styles from "./studio.module.css";
function errorText(e:unknown){return e instanceof Error?(e.name==="QuotaExceededError"?"Browser storage quota exceeded. Previous saved project retained; export this draft as ZIP.":e.message):"Operation could not complete.";}
function useMediaUrls(snapshot:StudioSnapshot|null){
 const registry=useRef(new Map<string,{blob:Blob,url:string}>()),[urls,setUrls]=useState<ReadonlyMap<string,string>>(new Map());
 useEffect(()=>{
  const map=registry.current,media=new Map((snapshot?.media??[]).map(e=>[e.assetId,e.blob]));
  for(const [id,e] of map)if(media.get(id)!==e.blob){URL.revokeObjectURL(e.url);map.delete(id);}
  for(const [id,blob] of media)if(!map.has(id))map.set(id,{blob,url:URL.createObjectURL(blob)});
  setUrls(new Map([...map].map(([id,e])=>[id,e.url])));
 },[snapshot?.media]);
 useEffect(()=>()=>{for(const e of registry.current.values())URL.revokeObjectURL(e.url);registry.current.clear()},[]);
 return urls;
}
function SceneInspector({scene,index,total,disabled,edit,move,duplicate,remove}:{scene:StudioScene;index:number;total:number;disabled:boolean;edit:(scene:StudioScene,normalize?:boolean)=>void;move:(direction:number)=>void;duplicate:()=>void;remove:()=>void}){
 const {keyframes}=scene.camera,from=keyframes[0].pose,to=keyframes[1].pose,curve=keyframes[0].easing;
 const preset=imagePresets.find(p=>{const test=setStudioPreset(scene,p.id).camera;return JSON.stringify(test.keyframes.map(f=>f.pose))===JSON.stringify(scene.camera.keyframes.map(f=>f.pose));})?.id??"custom";
 const pose=(which:0|1,key:keyof ImagePose,value:number)=>{
  const a=which===0?constrainImagePose({...from,[key]:value}):from,b=which===1?constrainImagePose({...to,[key]:value}):to;
  edit({...scene,camera:imageProgramFromPoses(a,b,scene.duration,curve)});
 };
 return <fieldset className={styles.inspectorFields} disabled={disabled}>
  <legend className={styles.panelTitle}>SCENE {String(index+1).padStart(2,"0")} / INSPECTOR</legend>
  <label>Scene title<input aria-label="Scene title" value={scene.title} maxLength={120} onChange={e=>{if(e.target.value.trim())edit({...scene,title:e.target.value})}}/></label>
  <label>Duration (seconds)<input aria-label="Scene duration" type="number" min=".5" max="60" step=".1" value={scene.duration} onChange={e=>{const v=Number(e.target.value);if(v>=.5&&v<=60)edit(resizeStudioScene(scene,v),true)}}/></label>
  <label>Caption<textarea aria-label="Scene caption" value={scene.caption} maxLength={260} onChange={e=>edit({...scene,caption:e.target.value})}/></label>
  <label>Motion preset<select aria-label="Scene camera preset" value={preset} onChange={e=>edit(setStudioPreset(scene,e.target.value as ImagePreset))}><option value="custom" disabled>Custom keyframes</option>{imagePresets.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
  <label>Easing<select aria-label="Scene easing" value={curve} onChange={e=>edit({...scene,camera:imageProgramFromPoses(from,to,scene.duration,e.target.value as Easing)})}>{["smooth","linear","ease-in","ease-out","hold"].map(v=><option key={v}>{v}</option>)}</select></label>
  {([from,to] as const).map((p,i)=><div className={styles.keyframe} key={i}><strong>{i===0?"START":"END"} / {i===0?"0.00":scene.duration.toFixed(2)} s</strong>{(["scale","centerX","centerY"] as const).map(k=>{
   const min=k==="scale"?1:.5/p.scale,max=k==="scale"?1.3:1-.5/p.scale,label=k==="scale"?"scale":k==="centerX"?"center X":"center Y";
   return <label key={k}>{label} <small>{p[k].toFixed(3)}</small><input type="range" min={min} max={max} step=".001" value={p[k]} disabled={min===max} aria-label={`${i===0?"Start":"End"} ${label}`} onChange={e=>pose(i as 0|1,k,Number(e.target.value))}/></label>
  })}</div>)}
  <label>Outgoing transition<select aria-label="Scene transition" disabled={index>=total-1} value={scene.transition.type} onChange={e=>edit({...scene,transition:e.target.value==="dissolve"?{type:"dissolve",duration:.5}:{type:"cut",duration:0}},true)}><option value="cut">Cut</option><option value="dissolve">Dissolve</option></select></label>
  {scene.transition.type==="dissolve"&&<label>Dissolve seconds<input aria-label="Dissolve duration" type="number" min=".1" max="4" step=".1" value={scene.transition.duration} onChange={e=>{const v=Number(e.target.value);if(v>=.1&&v<=4)edit({...scene,transition:{type:"dissolve",duration:v}},true)}}/></label>}
  <div className={styles.sceneActions}><button onClick={()=>move(-1)} disabled={index===0}>Move earlier</button><button onClick={()=>move(1)} disabled={index===total-1}>Move later</button><button onClick={duplicate}>Duplicate scene</button><button onClick={remove}>Remove scene</button></div>
 </fieldset>
}
export default function Studio(){
 const [snapshot,setSnapshot]=useState<StudioSnapshot|null>(null),[revision,setRevision]=useState(0),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState("Reading local project…"),[blocked,setBlocked]=useState(false);
 const [selected,setSelected]=useState<string|null>(null),[sequence,setSequence]=useState(0),[staged,setStaged]=useState<StudioSnapshot|null>(null);
 const urls=useMediaUrls(snapshot),project=snapshot?.project;
 const preview=useMemo(()=>{if(!project||project.assets.some(a=>!urls.has(a.id)))return null;try{return studioPlaybackProject(project,urls)}catch{return null}},[project,urls]);
 const index=project?.scenes.findIndex(s=>s.id===selected)??-1,scene=index>=0?project!.scenes[index]:undefined;
 useEffect(()=>{let alive=true;void (async()=>{try{const saved=await loadStudio();if(!alive)return;const s=saved?.snapshot??emptyStudio();setSnapshot(s);setRevision(saved?.revision??0);setSelected(s.project.scenes[0]?.id??null);setNotice(saved?"Saved project restored locally.":"Select your own photographs to begin.");}catch(e){if(alive){setBlocked(true);setNotice(errorText(e)+" Existing database not overwritten.");}}})();return()=>{alive=false}},[]);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=""};window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn)},[dirty]);
 const apply=(s:StudioSnapshot,msg="Unsaved edits.",nextSelection=selected)=>{
  try{const p=studioProjectSchema.parse(s.project);setSnapshot({...s,project:p});setDirty(true);setSequence(v=>v+1);setSelected(nextSelection);setNotice(msg);}
  catch(e){setNotice(errorText(e));}
 };
 const editProject=(p:StudioProject,msg?:string,nextSelection=selected)=>{if(snapshot)apply({...snapshot,project:p},msg,nextSelection)};
 const editScene=(s:StudioScene,normalize=false)=>{
  if(!project)return;const all=project.scenes.map(v=>v.id===s.id?s:v),adjust=normalize?normalizeStudioCuts(all):{scenes:all,adjusted:0};
  editProject({...project,scenes:adjust.scenes},adjust.adjusted?"Incompatible dissolve changed to cut; unsaved edits.":"Unsaved scene edits.");
 };
 const changeOrder=(direction:number)=>{
  if(!project||index<0||index+direction<0||index+direction>=project.scenes.length)return;
  const a=[...project.scenes];[a[index],a[index+direction]]=[a[index+direction],a[index]];const q=normalizeStudioCuts(a);editProject({...project,scenes:q.scenes},q.adjusted?"Reordered; incompatible dissolve changed to cut.":"Scene reordered.");
 };
 const duplicate=()=>{if(!project||!scene)return;const copy:StudioScene={...scene,id:crypto.randomUUID(),title:(scene.title+" copy").slice(0,120),transition:{type:"cut",duration:0}};const all=[...project.scenes];all.splice(index+1,0,copy);const q=normalizeStudioCuts(all);editProject({...project,scenes:q.scenes},q.adjusted?"Scene duplicated; incompatible dissolve changed to cut.":"Scene duplicated.",copy.id);};
 const removeScene=()=>{if(!project||!scene)return;const q=normalizeStudioCuts(project.scenes.filter(s=>s.id!==scene.id));editProject({...project,scenes:q.scenes},q.adjusted?"Scene removed; incompatible dissolve changed to cut.":"Scene removed; original photo retained.",q.scenes[Math.min(index,q.scenes.length-1)]?.id??null);};
 const addScene=(id:string)=>{if(!project)return;const a=project.assets.find(a=>a.id===id);if(!a)return;const s=createStudioScene(a,crypto.randomUUID());editProject({...project,scenes:[...project.scenes,s]},"Scene added.",s.id);};
 const importMedia=async(files:File[],kind:"photo"|"audio")=>{
  if(!snapshot||busy||!files.length)return;setBusy(true);setNotice("Validating selected local media…");
  try{
   if(files.length>(kind==="photo"?studioLimits.photos:1))throw Error("Too many files selected.");
   let assets=[...snapshot.project.assets],media=[...snapshot.media],scenes=[...snapshot.project.scenes],audio=snapshot.project.audio;let next=selected;
   for(const f of files){const {asset,blob}=await prepareStudioFile(f,kind,probeStudioMedia);if(kind==="audio"){assets=assets.filter(a=>a.kind!=="audio");media=media.filter(m=>snapshot.project.audio?.assetId!==m.assetId);audio={assetId:asset.id,volume:.8};}
    if(!assets.some(a=>a.id===asset.id)){assets.push(asset);media.push({assetId:asset.id,blob});}
    if(kind==="photo"){const s=createStudioScene(asset,crypto.randomUUID());scenes.push(s);next=s.id;}
   }
   const p={...snapshot.project,assets,scenes,audio};const checked=await verifyStudioSnapshot({project:p,media});apply(checked,kind==="photo"?"Photographs imported locally; scenes added. Save project to persist.":"Audio imported locally. Save project to persist.",next);
  }catch(e){setNotice(errorText(e)+" Current project unchanged.");}finally{setBusy(false);}
 };
 const removeMedia=(id:string)=>{if(!snapshot||!project)return;if(project.scenes.some(s=>s.assetId===id)){setNotice("Remove referencing scenes before removing a photo.");return;}apply({project:{...project,assets:project.assets.filter(a=>a.id!==id),audio:project.audio?.assetId===id?null:project.audio},media:snapshot.media.filter(m=>m.assetId!==id)},"Media removed from draft; saved project unchanged until Save.");};
 const save=async()=>{if(!snapshot||busy||blocked)return;setBusy(true);try{const next=await saveStudio(snapshot,revision);setRevision(next);setDirty(false);setNotice("Saved locally: original media and edits committed together.");}catch(e){setNotice(errorText(e)+" Prior saved project retained.");}finally{setBusy(false);}};
 const download=async()=>{if(!snapshot||busy)return;setBusy(true);try{const zip=await exportStudioZip(snapshot),url=URL.createObjectURL(zip),a=document.createElement("a");a.href=url;a.download="Photographia-Mortalis-Project.zip";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice("Portable project ZIP exported with exact original media and edit metadata.");}catch(e){setNotice(errorText(e));}finally{setBusy(false);}};
 const stageZip=async(file:File|undefined)=>{if(!file||busy||blocked)return;setBusy(true);setStaged(null);setNotice("Validating ZIP and decoding original media…");try{const candidate=await importStudioZip(file);await verifyStudioDecodedMedia(candidate);setStaged(candidate);setNotice("Archive verified. Replace active project only when you choose.");}catch(e){setNotice(errorText(e)+" Current project unchanged.");}finally{setBusy(false);}};
 const acceptZip=async()=>{if(!staged||busy||blocked)return;setBusy(true);try{const next=await saveStudio(staged,revision);setSnapshot(staged);setRevision(next);setSelected(staged.project.scenes[0]?.id??null);setSequence(v=>v+1);setDirty(false);setStaged(null);setNotice("Verified archive imported and saved atomically. Original project media preserved in the ZIP.");}catch(e){setNotice(errorText(e)+" Current project and prior save unchanged.");}finally{setBusy(false);}};
 const disabled=busy||blocked||!project;
 return <main className={styles.studio}>
  <header className={styles.nav}><Link href="/">PM / 03 ↖</Link><span>STUDIO / GENESIS 4.0 · LOCAL FIRST</span><Link href="/camera-lab">CAMERA LAB →</Link></header>
  <section className={styles.heading}><div><p>YOUR PHOTOGRAPHIC FILM / 4:3 / 24 FPS</p><h1>Make a film of stills.</h1></div><div className={styles.topActions}>
   <button onClick={()=>void save()} disabled={disabled}>Save project</button><button onClick={()=>void download()} disabled={!snapshot||busy}>Export ZIP ↓</button><label className={styles.fileButton}>Import ZIP ↑<input type="file" accept=".zip,application/zip" aria-label="Import Studio project ZIP" disabled={disabled} onChange={e=>{const file=e.target.files?.[0];e.target.value="";void stageZip(file)}}/></label>
  </div></section>
  <div className={styles.status} data-testid="studio-save-state" data-dirty={dirty} data-revision={revision}><strong>{busy?"WORKING":blocked?"BLOCKED":dirty?"UNSAVED":revision?"SAVED LOCALLY":"NEW PROJECT"}</strong><span role="status">{notice}</span></div>
  {staged&&<section className={styles.staged}><p><strong>{staged.project.title}</strong> · {staged.project.scenes.length} scenes · {staged.project.assets.length} originals. This replaces the active local project; export the current draft first if you need both.</p><button disabled={busy} onClick={()=>void acceptZip()}>Replace active project from ZIP</button><button disabled={busy} onClick={()=>setStaged(null)}>Cancel import</button></section>}
  {project&&<><label className={styles.projectTitle}>Project title <input aria-label="Project title" disabled={disabled} value={project.title} maxLength={120} onChange={e=>{if(e.target.value.trim())editProject({...project,title:e.target.value})}}/></label>
  <section className={styles.workspace}>
   <aside className={styles.library} aria-label="Original media"><div className={styles.panelTitle}>CONTACT SHEET <span>{project.assets.filter(a=>a.kind==="photo").length} PHOTOS</span></div>
    <label className={styles.fileButton}>+ Import photographs<input type="file" aria-label="Import photographs" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" multiple disabled={disabled} onChange={e=>{const f=Array.from(e.target.files??[]);e.target.value="";void importMedia(f,"photo")}}/></label>
    <div className={styles.contactSheet}>{project.assets.filter(a=>a.kind==="photo").map(a=><div key={a.id} className={styles.contact}><img src={urls.get(a.id)} alt={a.name}/><span>{a.name}</span><button disabled={disabled} onClick={()=>addScene(a.id)} aria-label={`Add scene from ${a.name}`}>+ Scene</button><button disabled={disabled||project.scenes.some(s=>s.assetId===a.id)} onClick={()=>removeMedia(a.id)} aria-label={`Remove original ${a.name}`}>Remove</button></div>)}</div>
    <div className={styles.panelTitle}>SOUND / ONE TRACK</div><label className={styles.fileButton}>{project.audio?"Replace audio":"＋ Import audio"}<input type="file" accept=".mp3,.wav,.ogg,audio/mpeg,audio/wav,audio/ogg" aria-label="Import audio" disabled={disabled} onChange={e=>{const f=Array.from(e.target.files??[]);e.target.value="";void importMedia(f,"audio")}}/></label>
    {project.audio&&<div className={styles.audioInfo}><p>{project.assets.find(a=>a.id===project.audio?.assetId)?.name}</p><label>Volume<input type="range" min={0} max={1} step=".01" aria-label="Audio volume" disabled={disabled} value={project.audio.volume} onChange={e=>editProject({...project,audio:{...project.audio!,volume:Number(e.target.value)}})}/></label><button disabled={disabled} onClick={()=>removeMedia(project.audio!.assetId)}>Remove audio</button></div>}
   </aside>
   <div className={styles.center}>{preview?<StudioPreview key={sequence} project={preview} metadata={project}/>:<div className={styles.emptyPreview}><p>NO SCENES / 4:3</p><h2>Begin with a photograph.</h2><p>Import JPEG, PNG or WebP. Each original becomes a scene, without modifying its bytes.</p></div>}</div>
   <aside className={styles.inspector} aria-label="Scene inspector">{scene?<SceneInspector scene={scene} index={index} total={project.scenes.length} disabled={disabled} edit={editScene} move={changeOrder} duplicate={duplicate} remove={removeScene}/>:<p>Select a scene in the timeline to edit its duration, camera and transition.</p>}</aside>
  </section>
  <section className={styles.timeline} aria-label="Scene timeline"><div className={styles.panelTitle}>SCENE TIMELINE <span>{project.scenes.length} scenes · {project.scenes.reduce((n,s)=>n+s.duration-s.transition.duration,0).toFixed(2)} s</span></div>
   <div className={styles.strip}>{project.scenes.map((s,i)=><button type="button" data-testid="studio-scene" data-scene-id={s.id} aria-pressed={selected===s.id} key={s.id} onClick={()=>setSelected(s.id)} disabled={disabled}><img src={urls.get(s.assetId)} alt=""/><span>#{String(i+1).padStart(2,"0")} · {s.title}</span><small>{s.duration.toFixed(1)} s · {s.transition.type==="cut"?"CUT":`DISSOLVE ${s.transition.duration}s`}</small></button>)}</div>
   {!project.scenes.length&&<p>No scenes yet.</p>}
  </section></>}
  <footer className={styles.footer}><p>Local-only browser storage; no login or upload. Save explicitly; export ZIP for backups. The hosting origin may be shared with other pages on ambrecht.github.io; a path is not a confidentiality boundary. Browser storage may be cleared or limited.</p><p>V1: photographic 2D camera editing; authored spatial media editor and rendered movie export are pending. Imported media must be yours or authorized.</p></footer>
 </main>
}
