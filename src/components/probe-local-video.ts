import {inspectLocalVideoFile,validateVideoMetadata,type CompatibleVideoMime,type VideoMetadata} from "../engine/video-import";
import {ballroomVideoRecipe as recipe} from "../domain/video-recipe";
export interface LocalVideo {kind:"local";file:File;mime:CompatibleVideoMime;metadata:VideoMetadata}
export type VideoSource={kind:"authored"}|LocalVideo;
/** Probe selected file with the real local browser decoder before replacing
 * current source. No upload, persistence or network URL. Object URL revoked
 * even for malformed/unsupported/oversized media. */
export async function probeLocalVideo(file:File):Promise<LocalVideo>{
  if(file.size>recipe.maxFileBytes||file.size<16)throw new Error("Video exceeds the 32 MiB local preview budget or is incomplete.");
  const mime=inspectLocalVideoFile(file.name,file.size,new Uint8Array(await file.slice(0,64).arrayBuffer()));
  const element=document.createElement("video");element.muted=true;element.playsInline=true;element.preload="metadata";
  const url=URL.createObjectURL(new Blob([file],{type:mime}));
  try{
    const metadata=await new Promise<VideoMetadata>((resolve,reject)=>{
      const finish=()=>{clearTimeout(timer);element.onloadedmetadata=null;element.onerror=null;};
      const timer=window.setTimeout(()=>{finish();reject(new Error("Video metadata decode timed out."));},12000);
      element.onloadedmetadata=()=>{finish();try{resolve(validateVideoMetadata({duration:element.duration,width:element.videoWidth,height:element.videoHeight}));}catch(e){reject(e);}};
      element.onerror=()=>{finish();reject(new Error("The browser could not decode this local video container or codec."));};
      element.src=url;element.load();
    });
    return {kind:"local",file,mime,metadata};
  }finally{element.pause();element.removeAttribute("src");element.load();URL.revokeObjectURL(url);}
}
