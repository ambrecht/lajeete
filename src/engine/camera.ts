import {imageCameraSchema,type CameraProgram,type Easing,type ImageCamera,type ImagePose,type Quaternion,type Vec3,type WorldCamera,type WorldPose} from "../domain/camera";

export const staticImagePose:ImagePose=Object.freeze({centerX:.5,centerY:.5,scale:1});
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const unit=(t:number)=>Math.min(1,Math.max(0,Number.isFinite(t)?t:0));
export function ease(t:number,easing:Easing):number{
  const p=unit(t);
  switch(easing){
    case "smooth":return p*p*(3-2*p);
    case "ease-in":return p*p;
    case "ease-out":return 1-(1-p)*(1-p);
    case "hold":return p===1?1:0;
    default:return p;
  }
}
function segment<T extends {time:number;easing:Easing}>(frames:readonly T[],time:number){
  const end=frames.at(-1)!;
  const t=Math.min(end.time,Math.max(0,Number.isFinite(time)?time:0));
  let lo=0,hi=frames.length-1;
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(frames[mid].time<=t)lo=mid;else hi=mid-1;}
  const a=frames[lo],b=frames[Math.min(lo+1,frames.length-1)];
  const p=a===b?0:ease((t-a.time)/(b.time-a.time),a.easing);
  return {a,b,p};
}
export function normalizeQuaternion(q:Quaternion):Quaternion{
  const len=Math.hypot(...q);
  if(!Number.isFinite(len)||len<1e-12)throw new RangeError("Invalid quaternion");
  return q.map(v=>v/len) as Quaternion;
}
/** Shortest-arc quaternion SLERP; sign-equivalent endpoints are equivalent rotations. */
export function slerp(from:Quaternion,to:Quaternion,t:number):Quaternion{
  const a=normalizeQuaternion(from);
  let b=normalizeQuaternion(to);
  let dot=a.reduce((sum,v,i)=>sum+v*b[i],0);
  if(dot<0){b=b.map(v=>-v) as Quaternion;dot=-dot;}
  const p=unit(t);
  if(dot>.9995)return normalizeQuaternion(a.map((v,i)=>mix(v,b[i],p)) as Quaternion);
  const theta=Math.acos(Math.min(1,Math.max(-1,dot))),denom=Math.sin(theta);
  const w1=Math.sin((1-p)*theta)/denom,w2=Math.sin(p*theta)/denom;
  return normalizeQuaternion(a.map((v,i)=>v*w1+b[i]*w2) as Quaternion);
}
export function horizontalFovRadians(focalLengthMm:number,sensorWidthMm:number):number{
  if(!Number.isFinite(focalLengthMm)||!Number.isFinite(sensorWidthMm)||focalLengthMm<=0||sensorWidthMm<=0)throw new RangeError("Positive lens and sensor dimensions required");
  return 2*Math.atan(sensorWidthMm/(2*focalLengthMm));
}
export function sampleImageCamera(program:ImageCamera,time:number):ImagePose{
  const {a,b,p}=segment(program.keyframes,time);
  return {centerX:mix(a.pose.centerX,b.pose.centerX,p),centerY:mix(a.pose.centerY,b.pose.centerY,p),scale:mix(a.pose.scale,b.pose.scale,p)};
}
export function sampleWorldCamera(program:WorldCamera,time:number):WorldPose{
  const {a,b,p}=segment(program.keyframes,time);
  return {
    position:a.pose.position.map((v,i)=>mix(v,b.pose.position[i],p)) as Vec3,
    orientation:slerp(a.pose.orientation,b.pose.orientation,p),
    focalLengthMm:mix(a.pose.focalLengthMm,b.pose.focalLengthMm,p),
    sensorWidthMm:mix(a.pose.sensorWidthMm,b.pose.sensorWidthMm,p),
    focusDistanceM:mix(a.pose.focusDistanceM,b.pose.focusDistanceM,p),
  };
}
export function sampleCamera(program:CameraProgram,time:number):ImagePose|WorldPose{
  return program.space==="image-2d"?sampleImageCamera(program,time):sampleWorldCamera(program,time);
}
/** CSS adapter for a normalized crop. Browser applies scale then translate, origin center.
 * Use only where source and frame aspect ratio match; contain remains the default. */
export function imageTransform(pose:ImagePose):string{
  const x=(.5-pose.centerX)*pose.scale*100,y=(.5-pose.centerY)*pose.scale*100;
  const round=(n:number)=>Math.round(n*1e8)/1e8;
  return `translate(${round(x)}%, ${round(y)}%) scale(${round(pose.scale)})`;
}
export function constrainImagePose(input:ImagePose):ImagePose{
  const scale=Math.min(2,Math.max(1,Number.isFinite(input.scale)?input.scale:1));
  const min=.5/scale,max=1-min;
  const bound=(x:number)=>Math.min(max,Math.max(min,Number.isFinite(x)?x:.5));
  return {scale,centerX:bound(input.centerX),centerY:bound(input.centerY)};
}
export const imagePresets=[
  {id:"static",label:"Static",description:"Unaltered still; no camera movement."},
  {id:"zoom-in",label:"Zoom in",description:"A restrained digital crop toward the center."},
  {id:"zoom-out",label:"Zoom out",description:"Release a digital crop back to the full photograph."},
  {id:"crop-left",label:"Crop travel left",description:"2D crop moving across the photograph, not a spatial truck."},
  {id:"crop-right",label:"Crop travel right",description:"2D crop moving across the photograph, not a spatial truck."},
  {id:"crop-up",label:"Crop travel up",description:"Vertical image-plane crop, not a camera tilt."},
  {id:"crop-down",label:"Crop travel down",description:"Vertical image-plane crop, not a camera tilt."},
  {id:"ken-burns",label:"Ken Burns",description:"Combined digital scale and crop travel; no reconstructed depth."},
] as const;
export type ImagePreset=typeof imagePresets[number]["id"];
export function imageProgramFromPoses(from:ImagePose,to:ImagePose,duration:number,easing:Easing="smooth"):ImageCamera{
  return imageCameraSchema.parse({schemaVersion:1,space:"image-2d",duration,keyframes:[{time:0,pose:from,easing},{time:duration,pose:to,easing:"linear"}]});
}
export function createImagePreset(preset:ImagePreset,duration:number,easing:Easing="smooth"):ImageCamera{
  const pose=(scale:number,centerX=.5,centerY=.5)=>constrainImagePose({scale,centerX,centerY});
  let from=staticImagePose,to=staticImagePose;
  switch(preset){
    case "zoom-in":to=pose(1.12);break;
    case "zoom-out":from=pose(1.12);break;
    case "crop-left":from=pose(1.18,.54);to=pose(1.18,.46);break;
    case "crop-right":from=pose(1.18,.46);to=pose(1.18,.54);break;
    case "crop-up":from=pose(1.18,.5,.54);to=pose(1.18,.5,.46);break;
    case "crop-down":from=pose(1.18,.5,.46);to=pose(1.18,.5,.54);break;
    case "ken-burns":from=pose(1.04,.5,.5);to=pose(1.16,.53,.49);break;
  }
  return imageProgramFromPoses(from,to,duration,easing);
}
/** Compatibility adapter for previously published v1 fromScale/toScale, same smoothstep. */
export function legacyImageCamera(fromScale:number,toScale:number,duration:number):ImageCamera{
  return imageProgramFromPoses({...staticImagePose,scale:fromScale},{...staticImagePose,scale:toScale},duration,"smooth");
}
