import {ballroomVideoRecipe as recipe} from "../domain/video-recipe";
export type CompatibleVideoMime="video/mp4"|"video/webm";
export interface VideoMetadata {duration:number;width:number;height:number}
/** Local-only narrow native video input. Browser metadata decoding is still
 * required; container magic does not prove codec, dimensions or integrity. */
export function inspectLocalVideoFile(name:string,size:number,head:Uint8Array):CompatibleVideoMime{
  if(!Number.isSafeInteger(size)||size<16||size>recipe.maxFileBytes)throw new Error("Video exceeds the 32 MiB local preview budget or is incomplete.");
  const lower=name.toLowerCase();
  const mp4=head.length>=12&&head[4]===102&&head[5]===116&&head[6]===121&&head[7]===112;
  const webm=head.length>=4&&head[0]===0x1a&&head[1]===0x45&&head[2]===0xdf&&head[3]===0xa3;
  if(lower.endsWith(".mp4")&&mp4)return "video/mp4";
  if(lower.endsWith(".webm")&&webm)return "video/webm";
  throw new Error("Choose a compatible MP4 or WebM video with a matching container header.");
}
export function validateVideoMetadata(meta:VideoMetadata):VideoMetadata{
  const {duration,width,height}=meta;
  if(!Number.isFinite(duration)||duration<.2||duration>recipe.maxDuration)throw new Error("Video duration must be between 0.2 and 120 seconds.");
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||Math.max(width,height)>recipe.maxLongSide||width*height>recipe.maxPixels)throw new Error("Video dimensions exceed the bounded 1920-pixel / 2.07 megapixel preview budget.");
  return {duration,width,height};
}
export function clampVideoTime(time:number,duration:number){return Math.max(0,Math.min(duration,Number.isFinite(time)?time:0));}
export function videoTimeToCameraTime(time:number,duration:number){return duration>0?clampVideoTime(time,duration)/duration*recipe.duration:0;}
