import {z} from "zod";
import {imageCameraSchema} from "./camera";
import {studioSpatialRecipeSchema,resizeStudioSpatial} from "./studio-spatial";
import type {Project} from "./project";
import {createImagePreset,imageProgramFromPoses,type ImagePreset} from "../engine/camera";
export const studioLimits=Object.freeze({photos:24,scenes:48,photoBytes:12*1024*1024,audioBytes:32*1024*1024,totalBytes:96*1024*1024,manifestBytes:256*1024,maxPhotoSide:8192,maxPhotoPixels:32_000_000,maxAudioSeconds:600});
const id=z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),hash=z.string().regex(/^[a-f0-9]{64}$/),label=z.string().min(1).max(200).refine(s=>!/[\u0000-\u001f\u007f]/.test(s));
const photoMime=z.enum(["image/jpeg","image/png","image/webp"]),audioMime=z.enum(["audio/mpeg","audio/wav","audio/ogg"]);
export type StudioMime=z.infer<typeof photoMime>|z.infer<typeof audioMime>;
const positiveInt=z.number().int().positive();
const mediaBase={id:hash,sha256:hash,name:label,provenance:z.literal("user-selected-local")};
export const studioAssetSchema=z.discriminatedUnion("kind",[
 z.object({...mediaBase,kind:z.literal("photo"),mime:photoMime,bytes:positiveInt.max(studioLimits.photoBytes),width:positiveInt.max(studioLimits.maxPhotoSide),height:positiveInt.max(studioLimits.maxPhotoSide)}).strict(),
 z.object({...mediaBase,kind:z.literal("audio"),mime:audioMime,bytes:positiveInt.max(studioLimits.audioBytes),duration:z.number().finite().min(.1).max(studioLimits.maxAudioSeconds)}).strict()
]);
export type StudioAsset=z.infer<typeof studioAssetSchema>;
export const studioTransitionSchema=z.discriminatedUnion("type",[
 z.object({type:z.literal("cut"),duration:z.literal(0)}).strict(),
 z.object({type:z.literal("dissolve"),duration:z.number().finite().min(.1).max(4)}).strict()
]);
const sceneSchemaV1=z.object({id,title:label,assetId:hash,duration:z.number().finite().min(.5).max(60),transition:studioTransitionSchema,camera:imageCameraSchema,caption:z.string().max(260)}).strict();
const sceneSchema=sceneSchemaV1.extend({spatial:studioSpatialRecipeSchema.optional()}).strict();
export type StudioScene=z.infer<typeof sceneSchema>;
const projectFields={id,title:label,aspectRatio:z.literal("4:3"),fps:z.literal(24),assets:z.array(studioAssetSchema).max(studioLimits.photos+1),audio:z.object({assetId:hash,volume:z.number().finite().min(0).max(1)}).strict().nullable()};
const baseV2=z.object({...projectFields,schemaVersion:z.literal(2),scenes:z.array(sceneSchema).max(studioLimits.scenes)}).strict();
type ProjectFields=Omit<z.infer<typeof baseV2>,"schemaVersion">;
function validateProject(p:ProjectFields,ctx:z.RefinementCtx){
 const issue=(message:string,path:(number|string)[])=>ctx.addIssue({code:"custom",message,path});
 const assets=new Map<string,StudioAsset>();let photos=0,audios=0,total=0;
 p.assets.forEach((a,i)=>{if(assets.has(a.id)||a.id!==a.sha256)issue("Duplicate or invalid content identity",["assets",i]);assets.set(a.id,a);total+=a.bytes;if(a.kind==="photo"){photos++;if(a.width*a.height>studioLimits.maxPhotoPixels)issue("Photo dimensions exceed budget",["assets",i]);}else audios++;});
 if(photos>studioLimits.photos||audios>1||total>studioLimits.totalBytes)issue("Media budget exceeded",["assets"]);
 if(p.audio&&assets.get(p.audio.assetId)?.kind!=="audio")issue("Invalid audio reference",["audio"]);
 if(audios!==Number(!!p.audio))issue("Project must reference its single audio asset",["assets"]);
 const ids=new Set<string>();let duration=0;
 p.scenes.forEach((s,i)=>{if(ids.has(s.id))issue("Duplicate scene ID",["scenes",i]);ids.add(s.id);
 if(assets.get(s.assetId)?.kind!=="photo")issue("Invalid photo reference",["scenes",i,"assetId"]);
 if(s.camera.duration!==s.duration)issue("Camera duration mismatch",["scenes",i,"camera"]);
 if(s.camera.keyframes.length!==2||s.camera.keyframes.some(k=>k.pose.scale>1.3))issue("Studio requires two restrained image camera keyframes",["scenes",i,"camera"]);
 if(s.spatial&&s.spatial.camera.duration!==s.duration)issue("Spatial camera duration mismatch",["scenes",i,"spatial","camera"]);
 const fade=s.transition.duration,next=p.scenes[i+1],incoming=p.scenes[i-1]?.transition.duration??0;
 if(fade&&(!next||fade>=s.duration||fade>=next.duration))issue("Outgoing dissolve exceeds adjacent scene",["scenes",i,"transition"]);
 if(incoming+fade>=s.duration)issue("Overlapping dissolves unsupported",["scenes",i,"transition"]);
 duration+=s.duration-fade;});
 if(duration>600)issue("Film exceeds 600 seconds",["scenes"]);
}
export const studioProjectSchemaV1=z.object({...projectFields,schemaVersion:z.literal(1),scenes:z.array(sceneSchemaV1).max(studioLimits.scenes)}).strict().superRefine((p,ctx)=>validateProject(p,ctx));
export const studioProjectSchema=baseV2.superRefine((p,ctx)=>validateProject(p,ctx));
export type StudioProject=z.infer<typeof studioProjectSchema>;
/** Explicit legacy project migration; no write to storage or original bytes. */
export function parseStudioProject(input:unknown):StudioProject{
 if(input&&typeof input==="object"&&"schemaVersion" in input&&input.schemaVersion===1){const old=studioProjectSchemaV1.parse(input);return studioProjectSchema.parse({...old,schemaVersion:2});}
 return studioProjectSchema.parse(input);
}
export type StudioSnapshot={project:StudioProject;media:{assetId:string;blob:Blob}[]};
export const emptyStudio=():StudioSnapshot=>({project:{schemaVersion:2,id:crypto.randomUUID(),title:"Untitled photographic film",aspectRatio:"4:3",fps:24,assets:[],scenes:[],audio:null},media:[]});
export function createStudioScene(asset:StudioAsset,id:string,duration=4):StudioScene{
 if(asset.kind!=="photo")throw Error("Scenes require a photograph");
 return {id,title:asset.name.slice(0,120),assetId:asset.id,duration,transition:{type:"cut",duration:0},camera:createImagePreset("static",duration),caption:""};
}
export function normalizeStudioCuts(scenes:StudioScene[]):{scenes:StudioScene[];adjusted:number}{
 let adjusted=0;const copy=scenes.map((s,i)=>{
  const t=s.transition.duration,next=scenes[i+1];
  if(t&&(!next||t>=s.duration||t>=next.duration)){adjusted++;return {...s,transition:{type:"cut" as const,duration:0 as const}};}return s;
 });
 for(let i=0;i<copy.length;i++){if((copy[i-1]?.transition.duration??0)+copy[i].transition.duration>=copy[i].duration&&copy[i].transition.duration){copy[i]={...copy[i],transition:{type:"cut",duration:0}};adjusted++;}}
 return {scenes:copy,adjusted};
}
export function resizeStudioScene(s:StudioScene,duration:number):StudioScene{return {...s,duration,camera:imageProgramFromPoses(s.camera.keyframes[0].pose,s.camera.keyframes[1].pose,duration,s.camera.keyframes[0].easing),...(s.spatial?{spatial:resizeStudioSpatial(s.spatial,duration)}:{})};}
export function setStudioPreset(s:StudioScene,preset:ImagePreset):StudioScene{return {...s,camera:createImagePreset(preset,s.duration,s.camera.keyframes[0].easing)};}
/** Strictly validate metadata before bridging to existing bundled-cinema timeline types.
 * The bundled demo URL validator is NOT widened. Only caller-owned local object URLs
 * produced from verified Blobs enter this separate in-memory projection. */
export function studioPlaybackProject(project:StudioProject,urls:ReadonlyMap<string,string>):Project|null{
 if(!project.scenes.length)return null;
 const p=studioProjectSchema.parse(project);
 const src=(id:string)=>{const u=urls.get(id);if(!u?.startsWith("blob:"))throw Error("Verified local media URL unavailable");return u};
 return {schemaVersion:1,id:p.id,title:p.title,aspectRatio:p.aspectRatio,fps:p.fps,
  assets:p.assets.map(a=>({id:a.id,type:a.kind==="photo"?"photograph":"audio",src:src(a.id),label:a.name,provenance:"owned",alt:a.name})),
  scenes:p.scenes.map(s=>({type:"photograph",id:s.id,title:s.title,assetId:s.assetId,duration:s.duration,caption:s.caption,transition:s.transition,camera:s.camera})),
  audio:p.audio??undefined};
}
export const studioMimeExtension:Record<StudioMime,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","audio/mpeg":"mp3","audio/wav":"wav","audio/ogg":"ogg"};
export const studioMediaPath=(a:StudioAsset)=>`media/${a.id}.${studioMimeExtension[a.mime]}`;
