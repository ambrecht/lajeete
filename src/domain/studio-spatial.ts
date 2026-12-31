import {z} from "zod";
import {worldCameraSchema,type WorldPose,type WorldCamera,type Easing} from "./camera";
export const studioSpatialCalibration=Object.freeze({cameraZ:5,sourceFocalLengthMm:50,previewFocalLengthMm:54,sensorWidthMm:36,maxTruckMeters:.12,minNearM:2,maxFarM:8});
const c=studioSpatialCalibration;
const finite=z.number().finite();
const foreground=z.object({left:finite.min(.03).max(.87),top:finite.min(.03).max(.87),width:finite.min(.1).max(.94),height:finite.min(.1).max(.94)}).strict()
 .superRefine((r,ctx)=>{if(r.left+r.width>.970000001||r.top+r.height>.970000001)ctx.addIssue({code:"custom",message:"Foreground region must leave a background border."});});
export const studioSpatialRecipeSchema=z.object({
 recipeVersion:z.literal(1),kind:z.literal("authored-rectangle-planes"),foreground,
 nearM:finite.min(c.minNearM).max(7.5),farM:finite.min(2.25).max(c.maxFarM),camera:worldCameraSchema
}).strict().superRefine((s,ctx)=>{
 if(s.farM-s.nearM<.249999999)ctx.addIssue({code:"custom",message:"Background must be at least 0.25 m behind foreground.",path:["farM"]});
 if(s.camera.keyframes.length!==2)ctx.addIssue({code:"custom",message:"Spatial author v1 supports two camera keyframes.",path:["camera","keyframes"]});
 for(const [i,k] of s.camera.keyframes.entries()){const p=k.pose;if(Math.abs(p.position[0])>c.maxTruckMeters+1e-9||p.position[1]!==0||p.position[2]!==c.cameraZ||p.orientation[0]!==0||p.orientation[1]!==0||p.orientation[2]!==0||Math.abs(p.orientation[3])!==1||p.focalLengthMm!==c.previewFocalLengthMm||p.sensorWidthMm!==c.sensorWidthMm||p.focusDistanceM!==c.cameraZ)
  ctx.addIssue({code:"custom",message:"Only fixed-orientation bounded lateral world-camera movement is supported.",path:["camera","keyframes",i,"pose"]});}
});
export type StudioSpatialRecipe=z.infer<typeof studioSpatialRecipeSchema>;
const pose=(x:number):WorldPose=>({position:[x,0,c.cameraZ],orientation:[0,0,0,1],focalLengthMm:c.previewFocalLengthMm,sensorWidthMm:c.sensorWidthMm,focusDistanceM:c.cameraZ});
export const studioNeutralWorldPose=pose(0);
export function studioWorldProgram(duration:number,startX:number,endX:number,easing:Easing="smooth"):WorldCamera{
 return worldCameraSchema.parse({schemaVersion:1,space:"world-3d",duration,keyframes:[{time:0,pose:pose(startX),easing},{time:duration,pose:pose(endX),easing:"linear"}]});
}
export function defaultStudioSpatial(duration:number):StudioSpatialRecipe{return studioSpatialRecipeSchema.parse({recipeVersion:1,kind:"authored-rectangle-planes",foreground:{left:.28,top:.2,width:.44,height:.6},nearM:3.2,farM:5.8,camera:studioWorldProgram(duration,-.08,.08)});}
export function resizeStudioSpatial(s:StudioSpatialRecipe,duration:number):StudioSpatialRecipe{return studioSpatialRecipeSchema.parse({...s,camera:studioWorldProgram(duration,s.camera.keyframes[0].pose.position[0],s.camera.keyframes[1].pose.position[0],s.camera.keyframes[0].easing)});}
