import {describe,expect,it} from "vitest";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {calibratedPlaneSize,matchedReferenceScale,multiplaneProgram,neutralWorldPose,spatialCalibration} from "../src/engine/spatial-demo";
import {sampleWorldCamera} from "../src/engine/camera";

describe("authored two-plane calibration",()=>{
  const c=spatialCalibration;
  it("scales near plane to align with original source at the calibration eye",()=>{
    const far=calibratedPlaneSize(c.backgroundZ,c.sourceWidth,c.sourceHeight);
    const near=calibratedPlaneSize(c.foregroundZ,c.sourceWidth,c.sourceHeight);
    expect(far.width).toBeCloseTo(3.6);expect(far.height).toBeCloseTo(2.7);
    expect(near.width/far.width).toBeCloseTo((c.cameraZ-c.foregroundZ)/(c.cameraZ-c.backgroundZ));
    expect(near.width/near.height).toBeCloseTo(4/3);
  });
  it("padded background preserves original source-pixel density",()=>{
    const padded=calibratedPlaneSize(0,c.backgroundWidth,c.backgroundHeight);
    const source=calibratedPlaneSize(0,c.sourceWidth,c.sourceHeight);
    expect(padded.width/source.width).toBeCloseTo(1088/960);
    expect(padded.height/source.height).toBeCloseTo(848/720);
  });
  it("matched 1.08 crop keeps bounded camera truck inside original background width",()=>{
    expect(matchedReferenceScale).toBeCloseTo(1.08);
    const calibration=calibratedPlaneSize(0,c.sourceWidth,c.sourceHeight);
    const visibleWidth=c.cameraZ*c.sensorWidthMm/c.previewFocalLengthMm;
    expect((calibration.width-visibleWidth)/2).toBeGreaterThan(c.maxTruckMeters);
  });
  it("has same central first, middle and last pose and bounded left/right excursion",()=>{
    expect(sampleWorldCamera(multiplaneProgram,0)).toEqual(neutralWorldPose);
    expect(sampleWorldCamera(multiplaneProgram,3.5)).toEqual(neutralWorldPose);
    expect(sampleWorldCamera(multiplaneProgram,7)).toEqual(neutralWorldPose);
    expect(sampleWorldCamera(multiplaneProgram,1.75).position[0]).toBeCloseTo(-.12);
    expect(sampleWorldCamera(multiplaneProgram,5.25).position[0]).toBeCloseTo(.12);
    for(let i=0;i<701;i++)expect(Math.abs(sampleWorldCamera(multiplaneProgram,i/100).position[0])).toBeLessThanOrEqual(.12+1e-8);
  });
  it("has genuine theoretical relative parallax for the two different distances",()=>{
    const x=.12, near=c.cameraZ-c.foregroundZ,far=c.cameraZ-c.backgroundZ;
    const projectedNear=-x/(near*c.sensorWidthMm/c.previewFocalLengthMm);
    const projectedFar=-x/(far*c.sensorWidthMm/c.previewFocalLengthMm);
    expect(Math.abs(projectedNear-projectedFar)).toBeGreaterThan(.015);
  });
  it("rejects invalid plane distances",()=>{expect(()=>calibratedPlaneSize(5,960,720)).toThrow();});
  it("bundled original and prepared layers match their provenance hashes",()=>{
    const meta=JSON.parse(readFileSync("public/demo/spatial/PROVENANCE.json","utf8"));
    const hash=(path:string)=>createHash("sha256").update(readFileSync(path)).digest("hex");
    expect(hash("public/demo/images/09-chair.jpg")).toBe(meta.sourceSha256);
    for(const [name,info] of Object.entries(meta.assets) as [string,{sha256:string}][])expect(hash("public/demo/spatial/"+name)).toBe(info.sha256);
    expect(meta.syntheticFillPixelCount).toBeGreaterThan(0);
  });
});
