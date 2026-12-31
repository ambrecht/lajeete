import {z} from "zod";

export const easingSchema=z.enum(["linear","smooth","ease-in","ease-out","hold"]);
export type Easing=z.infer<typeof easingSchema>;
const finite=z.number().finite();
const seconds=finite.min(0).max(600);
const duration=finite.positive().max(600);
const coordinate=finite.min(-1_000_000).max(1_000_000);
export const vec3Schema=z.tuple([coordinate,coordinate,coordinate]);
export const quaternionSchema=z.tuple([finite,finite,finite,finite]).refine(q=>Math.abs(Math.hypot(...q)-1)<1e-5,"Quaternion must be normalized (x,y,z,w)");
export const imagePoseSchema=z.object({
  centerX:finite.min(0).max(1),
  centerY:finite.min(0).max(1),
  scale:finite.min(1).max(2)
}).strict().superRefine((p,ctx)=>{
  const margin=.5/p.scale;
  if(p.centerX<margin-1e-9||p.centerX>1-margin+1e-9)ctx.addIssue({code:"custom",message:"Horizontal crop exposes image edges",path:["centerX"]});
  if(p.centerY<margin-1e-9||p.centerY>1-margin+1e-9)ctx.addIssue({code:"custom",message:"Vertical crop exposes image edges",path:["centerY"]});
});
export type ImagePose=z.infer<typeof imagePoseSchema>;
export const worldPoseSchema=z.object({
  position:vec3Schema,
  orientation:quaternionSchema,
  focalLengthMm:finite.min(1).max(1000),
  sensorWidthMm:finite.min(1).max(1000),
  focusDistanceM:finite.positive().max(100000)
}).strict();
export type WorldPose=z.infer<typeof worldPoseSchema>;
export type Vec3=z.infer<typeof vec3Schema>;
export type Quaternion=z.infer<typeof quaternionSchema>;
const imageKeyframe=z.object({time:seconds,pose:imagePoseSchema,easing:easingSchema}).strict();
const worldKeyframe=z.object({time:seconds,pose:worldPoseSchema,easing:easingSchema}).strict();
const imageProgram=z.object({schemaVersion:z.literal(1),space:z.literal("image-2d"),duration,keyframes:z.array(imageKeyframe).min(2).max(256)}).strict();
const worldProgram=z.object({schemaVersion:z.literal(1),space:z.literal("world-3d"),duration,keyframes:z.array(worldKeyframe).min(2).max(256)}).strict();
function verifyTime(program:{duration:number;keyframes:readonly {time:number}[]},ctx:z.RefinementCtx){
  const frames=program.keyframes;
  if(frames[0]?.time!==0)ctx.addIssue({code:"custom",message:"First keyframe must start at zero",path:["keyframes",0,"time"]});
  if(frames.at(-1)?.time!==program.duration)ctx.addIssue({code:"custom",message:"Last keyframe must end at program duration",path:["keyframes",frames.length-1,"time"]});
  frames.forEach((f,i)=>{if(i>0&&f.time<=frames[i-1].time)ctx.addIssue({code:"custom",message:"Keyframes must be strictly increasing",path:["keyframes",i,"time"]});});
}
export const cameraSchema=z.discriminatedUnion("space",[imageProgram,worldProgram]).superRefine(verifyTime);
export const imageCameraSchema=imageProgram.superRefine(verifyTime);
export const worldCameraSchema=worldProgram.superRefine(verifyTime);
export type ImageCamera=z.infer<typeof imageCameraSchema>;
export type WorldCamera=z.infer<typeof worldCameraSchema>;
export type CameraProgram=z.infer<typeof cameraSchema>;
export function parseCamera(input:unknown):CameraProgram{return cameraSchema.parse(input);}
