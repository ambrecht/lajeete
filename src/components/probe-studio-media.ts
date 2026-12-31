import {verifyScheduledSound} from "../engine/studio-audio";
import {studioLimits,type StudioSnapshot} from "../domain/studio";
export function probeStudioMedia(blob:Blob,kind:"photo"|"audio"):Promise<{width:number;height:number}|{duration:number}>{
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(blob);
  const timer=setTimeout(()=>finish(Error("Local media decode timed out.")),10000);
  const img=kind==="photo"?new Image():null,audio=kind==="audio"?document.createElement("audio"):null;
  let done=false;
  function finish(error?:Error,meta?:{width:number;height:number}|{duration:number}){
   if(done)return;done=true;clearTimeout(timer);
   if(img){img.onload=null;img.onerror=null;img.src="";}
   if(audio){audio.onloadedmetadata=null;audio.onerror=null;audio.pause();audio.removeAttribute("src");audio.load();}
   URL.revokeObjectURL(url);
   if(error)reject(error);else resolve(meta!);
  }
  if(img){img.onload=()=>{const width=img.naturalWidth,height=img.naturalHeight;if(!width||!height||width>studioLimits.maxPhotoSide||height>studioLimits.maxPhotoSide||width*height>studioLimits.maxPhotoPixels)finish(Error("Decoded photo exceeds dimension budget."));else void img.decode().then(()=>finish(undefined,{width,height}),()=>finish(Error("Browser could not decode photograph.")));};img.onerror=()=>finish(Error("Browser could not decode photograph."));img.src=url;}
  if(audio){audio.preload="metadata";audio.onloadedmetadata=()=>{const duration=audio.duration;if(!Number.isFinite(duration)||duration<.1||duration>studioLimits.maxAudioSeconds)finish(Error("Decoded audio duration exceeds budget."));else finish(undefined,{duration});};audio.onerror=()=>finish(Error("Browser could not decode audio."));audio.src=url;audio.load();}
 });
}
export async function verifyStudioDecodedMedia(snapshot:StudioSnapshot){
 for(const a of snapshot.project.assets){
  const media=snapshot.media.find(e=>e.assetId===a.id)!;const meta=await probeStudioMedia(media.blob,a.kind);
  if(a.kind==="photo"){if(!("width" in meta)||meta.width!==a.width||meta.height!==a.height)throw Error("Imported photo dimensions do not match exact original.");}
  else if(!("duration" in meta)||Math.abs(meta.duration-a.duration)>.1)throw Error("Imported audio duration does not match exact original.");
 }
 await verifyScheduledSound(snapshot);
}
