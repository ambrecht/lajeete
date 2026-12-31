import {describe,expect,it} from "vitest";
import {SpatialRenderBudget,spatialBufferTarget,spatialQualityBudgets,shouldRenderSpatialFrame} from "../src/engine/spatial-budget";
import {sampleWorldCamera} from "../src/engine/camera";
import {multiplaneProgram,neutralWorldPose} from "../src/engine/spatial-demo";

describe("bounded drawing buffer and visual dirtiness",()=>{
  it("retains prior normal reference raster; explicit economy reduces only raster",()=>{
    expect(spatialBufferTarget(432,324,1)).toEqual({width:432,height:324,aspect:4/3});
    expect(spatialBufferTarget(432,324,3)).toEqual({width:648,height:486,aspect:4/3});
    expect(spatialBufferTarget(432,324,1,"economy")).toEqual({width:216,height:162,aspect:4/3});
  });
  it("caps independently by pixels, dimension and device scale; preserves CSS projection aspect",()=>{
    for(const quality of ["reference","economy"] as const)for(const [w,h,dpr] of [[4000,3000,4],[12,8000,3],[20000,100,2],[800,600,1.25],[390.51,844.23,1]]){
      const target=spatialBufferTarget(w,h,dpr,quality)!;const b=spatialQualityBudgets[quality];
      expect(target.width*target.height).toBeLessThanOrEqual(b.maxPixels);expect(Math.max(target.width,target.height)).toBeLessThanOrEqual(b.maxDimension);expect(target.aspect).toBe(w/h);
      expect(target.width).toBeGreaterThan(0);expect(target.height).toBeGreaterThan(0);
    }
    expect(spatialBufferTarget(0,100)).toBeNull();expect(spatialBufferTarget(NaN,100)).toBeNull();
  });
  it("allocates only on changed physical pixels, invalidates changed projection even with same buffer",()=>{
    const budget=new SpatialRenderBudget(),sizes:number[][]=[];const allocate=(w:number,h:number)=>sizes.push([w,h]);
    const a=spatialBufferTarget(432,324,1)!;budget.resize(a,allocate);expect(budget.needsRender(neutralWorldPose)).toBe(true);budget.painted(neutralWorldPose);
    for(let i=0;i<20;i++)expect(budget.resize(a,allocate)).toBe(false);
    expect(sizes).toEqual([[432,324]]);expect(budget.bufferAllocations).toBe(1);expect(budget.renderCount).toBe(1);
    budget.resize({...a,aspect:1.32},allocate);expect(budget.needsRender(neutralWorldPose)).toBe(true);expect(sizes).toHaveLength(1);
    budget.painted(neutralWorldPose);budget.resize(spatialBufferTarget(432,324,1,"economy")!,allocate);expect(sizes).toEqual([[432,324],[216,162]]);expect(budget.needsRender(neutralWorldPose)).toBe(true);
  });
  it("same exact camera pose reuses frame across different times, never focus-only or synthetic-fill changes incorrectly",()=>{
    const b=new SpatialRenderBudget(),at0=sampleWorldCamera(multiplaneProgram,0),at7=sampleWorldCamera(multiplaneProgram,7),at1=sampleWorldCamera(multiplaneProgram,1.75);
    b.painted(at0,true);expect(b.needsRender(at7,true)).toBe(false);expect(b.needsRender({...at0,focusDistanceM:3},true)).toBe(false);
    expect(b.needsRender(at7,false)).toBe(true);expect(b.needsRender(at1,true)).toBe(true);expect(b.needsRender({...at0,focalLengthMm:60},true)).toBe(true);
    expect(b.renderCount).toBe(1);b.painted(at1,true);expect(b.renderCount).toBe(2);expect(b.needsRender(at0,true)).toBe(true);
  });
  it("offscreen and hidden playback is deferred; paused explicit seek still draws",()=>{
    expect(shouldRenderSpatialFrame(true,false,true)).toBe(false);expect(shouldRenderSpatialFrame(true,true,false)).toBe(false);expect(shouldRenderSpatialFrame(true,true,true)).toBe(true);
    expect(shouldRenderSpatialFrame(false,false,false)).toBe(true);expect(shouldRenderSpatialFrame(false,true,false)).toBe(true);
  });
});
