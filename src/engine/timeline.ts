import type { Project, Scene } from "../domain/project";
import type {ImagePose} from "../domain/camera";
import {sampleImageCamera,staticImagePose} from "./camera";

export interface TimelineClip { scene: Scene; index: number; start: number; end: number }
export interface Timeline { clips: readonly TimelineClip[]; duration: number }
export interface Layer { clip: TimelineClip; localTime: number; progress: number; opacity: number }
export interface Presentation { time: number; primary: TimelineClip; layers: readonly Layer[] }

export function clampTime(value:number,duration:number):number {
  return Math.min(duration,Math.max(0,Number.isFinite(value)?value:0));
}
export function createTimeline(project: Project): Timeline {
  let start=0;
  const clips=project.scenes.map((scene,index)=>{
    const clip={scene,index,start,end:start+scene.duration};
    start=clip.end-scene.transition.duration;
    return Object.freeze(clip);
  });
  return {clips:Object.freeze(clips),duration:clips.at(-1)!.end};
}
function layer(clip: TimelineClip,time:number,opacity:number):Layer {
  const localTime=clampTime(time-clip.start,clip.scene.duration);
  return {clip,localTime,progress:localTime/clip.scene.duration,opacity};
}
/** Pure projection: cuts are half-open, end freezes the last frame; dissolves overlap in project time. */
export function frameAt(timeline: Timeline,rawTime:number): Presentation {
  const time=clampTime(rawTime,timeline.duration);
  let lo=0, hi=timeline.clips.length-1;
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(timeline.clips[mid].start<=time)lo=mid;else hi=mid-1;}
  const incoming=timeline.clips[lo], previous=timeline.clips[lo-1];
  if(previous && time<previous.end && previous.scene.transition.type==="dissolve"){
    const fraction=(time-incoming.start)/previous.scene.transition.duration;
    // Outgoing image is the base layer; overlay incoming at its computed alpha.
    return {time,primary:fraction<0.5?previous:incoming,layers:[layer(previous,time,1),layer(incoming,time,fraction)]};
  }
  return {time,primary:incoming,layers:[layer(incoming,time,1)]};
}
export function sceneCameraPose(layer:Layer,reducedMotion=false,preserveFraming=false):ImagePose {
  const scene=layer.clip.scene;
  if(scene.type!=="photograph")return staticImagePose;
  if(reducedMotion)return preserveFraming&&scene.camera?sampleImageCamera(scene.camera,0):staticImagePose;
  if(scene.camera)return sampleImageCamera(scene.camera,layer.localTime);
  if(!scene.motion)return staticImagePose;
  // Exact v1 compatibility: original smoothstep zoom, no schema migration of old input.
  const p=layer.progress;const eased=p*p*(3-2*p);
  return {...staticImagePose,scale:scene.motion.fromScale+(scene.motion.toScale-scene.motion.fromScale)*eased};
}
export function sceneScale(layer:Layer,reducedMotion=false):number{return sceneCameraPose(layer,reducedMotion).scale;}
