import type {Asset,Project,Scene} from "../domain/project";
import type {WorldCamera} from "../domain/camera";
import type {Layer} from "./timeline";

export type SceneDescriptor=
  |{kind:"photograph";asset:Asset;localTime:number}
  |{kind:"multiplane";recipe:"chair-planes-v1";fallback:Asset;foreground:Asset;background:Asset;camera:WorldCamera;localTime:number}
  |{kind:"black";localTime:number}
  |{kind:"title";text:string;localTime:number}
  |{kind:"missing";reason:string;localTime:number};
/** Pure project/timeline adapter descriptor, independent from React, DOM and any GPU renderer. */
export function resolveScene(project:Project,scene:Scene,localTime:number):SceneDescriptor{
  if(scene.type==="black")return {kind:"black",localTime};
  if(scene.type==="title")return {kind:"title",text:scene.text,localTime};
  const asset=(id:string)=>project.assets.find(a=>a.id===id);
  if(scene.type==="photograph"){
    const photo=asset(scene.assetId);
    return photo?{kind:"photograph",asset:photo,localTime}:{kind:"missing",reason:"Original photograph unavailable.",localTime};
  }
  const fallback=asset(scene.spatial.fallbackAssetId),background=asset(scene.spatial.backgroundAssetId),foreground=asset(scene.spatial.foregroundAssetId);
  if(!fallback)return {kind:"missing",reason:"Spatial scene has no original fallback.",localTime};
  if(!background||!foreground)return {kind:"photograph",asset:fallback,localTime};
  return {kind:"multiplane",recipe:scene.spatial.recipe,fallback,background,foreground,camera:scene.camera,localTime};
}
export function resolveLayer(project:Project,layer:Layer):SceneDescriptor{
  return resolveScene(project,layer.clip.scene,layer.localTime);
}
