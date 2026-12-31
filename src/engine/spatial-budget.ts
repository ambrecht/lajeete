import type {WorldPose} from "../domain/camera";
export type SpatialQuality="reference"|"economy";
export const spatialQualityBudgets={
  reference:{maxDpr:1.5,maxPixels:2073600,maxDimension:1920},
  economy:{maxDpr:.5,maxPixels:230400,maxDimension:640},
} as const;
export interface BufferTarget {width:number;height:number;aspect:number}
/** Limits raster work, never camera geometry. Aspect comes from CSS surface,
 * not integer raster rounding. Default preserves the previous 1–1.5 DPR
 * behavior within the declared pixel/dimension caps. */
export function spatialBufferTarget(width:number,height:number,pixelRatio=1,quality:SpatialQuality="reference"):BufferTarget|null{
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1)return null;
  const budget=spatialQualityBudgets[quality],w=Math.round(width),h=Math.round(height);
  const dpr=Math.max(1,Number.isFinite(pixelRatio)?pixelRatio:1);
  const scale=Math.min(dpr,budget.maxDpr,budget.maxDimension/w,budget.maxDimension/h,Math.sqrt(budget.maxPixels/w/h));
  return {width:Math.max(1,Math.floor(w*scale)),height:Math.max(1,Math.floor(h*scale)),aspect:width/height};
}
export function shouldRenderSpatialFrame(playing:boolean,visible:boolean,documentVisible:boolean){return !playing||(visible&&documentVisible);}
/** One owner per renderer. No additional time source, no asynchronous drawing.
 * Invalidates only on changed physical buffer, projection aspect or visual pose.
 * Failed rendering never marks a dirty frame as painted. */
export class SpatialRenderBudget {
  private buffer:BufferTarget|null=null;
  private lastPose:readonly number[]|null=null;
  private dirty=true;
  private allocations=0;
  private renders=0;
  get bufferAllocations(){return this.allocations;}
  get renderCount(){return this.renders;}
  resize(target:BufferTarget,allocate:(width:number,height:number)=>void):boolean{
    const old=this.buffer;
    if(!old||old.width!==target.width||old.height!==target.height){
      allocate(target.width,target.height);this.allocations++;this.dirty=true;
    }
    if(!old||old.aspect!==target.aspect)this.dirty=true;
    this.buffer=target;return this.dirty;
  }
  private poseKey(pose:WorldPose,fill:boolean){return [...pose.position,...pose.orientation,pose.focalLengthMm,pose.sensorWidthMm,Number(fill)];}
  needsRender(pose:WorldPose,fill=false){
    const key=this.poseKey(pose,fill);return this.dirty||!this.lastPose||key.some((v,i)=>v!==this.lastPose![i]);
  }
  painted(pose:WorldPose,fill=false){this.lastPose=this.poseKey(pose,fill);this.renders++;this.dirty=false;}
}
