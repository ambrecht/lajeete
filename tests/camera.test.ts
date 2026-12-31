import {describe,expect,it} from "vitest";
import {imageCameraSchema,imagePoseSchema,parseCamera,worldCameraSchema,type ImagePose,type WorldPose} from "../src/domain/camera";
import {constrainImagePose,createImagePreset,ease,horizontalFovRadians,imagePresets,imageProgramFromPoses,imageTransform,legacyImageCamera,normalizeQuaternion,sampleCamera,sampleImageCamera,sampleWorldCamera,slerp,staticImagePose} from "../src/engine/camera";
import {parseProject} from "../src/domain/project";
import {demoProject,originalDemoProject} from "../src/domain/demo";
import {createTimeline,frameAt,sceneCameraPose} from "../src/engine/timeline";

const pose=(scale:number,centerX=.5,centerY=.5):ImagePose=>({scale,centerX,centerY});
const camera=()=>imageProgramFromPoses(pose(1),pose(1.2,.53,.48),10,"linear");
const worldPose=(x=0):WorldPose=>({position:[x,1.6,5],orientation:[0,0,0,1],focalLengthMm:50,sensorWidthMm:36,focusDistanceM:4});
const world=()=>worldCameraSchema.parse({schemaVersion:1,space:"world-3d",duration:10,keyframes:[
  {time:0,pose:worldPose(),easing:"linear"},
  {time:10,pose:{...worldPose(8),orientation:[0,1,0,0],focalLengthMm:80,focusDistanceM:2},easing:"linear"}
]});

describe("versioned camera model",()=>{
  it("parses image and world programs",()=>{expect(parseCamera(camera()).space).toBe("image-2d");expect(parseCamera(world()).space).toBe("world-3d");});
  it("rejects unknown versions/nonfinite values",()=>{expect(()=>parseCamera({...camera(),schemaVersion:2})).toThrow();expect(()=>imagePoseSchema.parse(pose(Infinity))).toThrow();});
  it("rejects exposing image edges",()=>{expect(()=>imagePoseSchema.parse(pose(1,.51))).toThrow();expect(()=>imagePoseSchema.parse(pose(1.2,.1))).toThrow();});
  it("clamps constrained editor pose",()=>{expect(constrainImagePose(pose(1,.9,.1))).toEqual(staticImagePose);expect(constrainImagePose(pose(2,.9,.1))).toEqual(pose(2,.75,.25));});
  it("rejects duplicate, unsorted and missing endpoints",()=>{const p=camera();expect(()=>imageCameraSchema.parse({...p,keyframes:[p.keyframes[0],{...p.keyframes[1],time:0}]})).toThrow();expect(()=>imageCameraSchema.parse({...p,keyframes:[{...p.keyframes[0],time:1},p.keyframes[1]]})).toThrow();expect(()=>imageCameraSchema.parse({...p,keyframes:[p.keyframes[0],{...p.keyframes[1],time:9}]})).toThrow();});
  it("requires normalized quaternion and bounded positions",()=>{const p=world();expect(()=>worldCameraSchema.parse({...p,keyframes:[{...p.keyframes[0],pose:{...worldPose(),orientation:[0,0,0,2]}},p.keyframes[1]]})).toThrow();expect(()=>worldCameraSchema.parse({...p,keyframes:[{...p.keyframes[0],pose:{...worldPose(),position:[1e9,0,0]}},p.keyframes[1]]})).toThrow();});
  it("requires camera duration equal to photograph scene duration",()=>{const p=structuredClone(demoProject);const scene=p.scenes[2];if(scene.type!=="photograph")throw Error("fixture");scene.camera=camera();expect(()=>parseProject(p)).toThrow();});
  it("preserves backward compatibility but rejects both old motion and new camera",()=>{const p=structuredClone(demoProject);const scene=p.scenes[2];if(scene.type!=="photograph")throw Error("fixture");scene.motion={fromScale:1,toScale:1.07};expect(()=>parseProject(p)).toThrow();delete scene.camera;expect(()=>parseProject(p)).not.toThrow();});
  it("rejects world camera in ordinary photo scene",()=>{const p=structuredClone(demoProject);const scene=p.scenes[2];if(scene.type!=="photograph")throw Error("fixture");expect(()=>parseProject({...p,scenes:p.scenes.map(s=>s.id===scene.id?{...s,camera:world()}:s)})).toThrow();});
});
describe("pure image interpolation",()=>{
  it("clamps arbitrary time including nonfinite inputs",()=>{expect(sampleImageCamera(camera(),-5)).toEqual(pose(1));expect(sampleImageCamera(camera(),99)).toEqual(pose(1.2,.53,.48));expect(sampleImageCamera(camera(),NaN)).toEqual(pose(1));});
  it("interpolates scale and center exactly",()=>{const p=sampleImageCamera(camera(),5);expect(p.scale).toBeCloseTo(1.1);expect(p.centerX).toBeCloseTo(.515);expect(p.centerY).toBeCloseTo(.49);});
  it("supports all deterministic easing curves",()=>{expect(ease(.5,"linear")).toBe(.5);expect(ease(.25,"smooth")).toBe(.15625);expect(ease(.5,"ease-in")).toBe(.25);expect(ease(.5,"ease-out")).toBe(.75);expect(ease(.999,"hold")).toBe(0);expect(ease(1,"hold")).toBe(1);});
  it("exact intermediate keyframe and repeat seeks do not depend on history",()=>{const p=camera();p.keyframes.splice(1,0,{time:3,pose:pose(1.15),easing:"ease-out"});const validated=imageCameraSchema.parse(p);const expected=sampleCamera(validated,5.75);for(let n=0;n<100;n++)sampleCamera(validated,n/10);expect(sampleCamera(validated,5.75)).toEqual(expected);expect(sampleCamera(validated,3)).toEqual(pose(1.15));});
  it("all 8 presets remain within crop bounds throughout path",()=>{for(const preset of imagePresets){const p=createImagePreset(preset.id,7);for(let i=0;i<=100;i++)expect(()=>imagePoseSchema.parse(sampleImageCamera(p,i/100*7))).not.toThrow();}});
  it("static does not move; CSS adapter maps crop center correctly",()=>{expect(sampleImageCamera(createImagePreset("static",7),3)).toEqual(staticImagePose);expect(imageTransform(pose(1.25,.55,.44))).toBe("translate(-6.25%, 7.5%) scale(1.25)");});
  it("legacy zoom exactly preserves the published smoothstep; reduced motion uses static pose",()=>{const t=createTimeline(originalDemoProject);const clip=t.clips[2];const frame=frameAt(t,clip.start+1.75).layers[0];expect(sceneCameraPose(frame)).toEqual(sampleImageCamera(legacyImageCamera(1,1.07,7),1.75));expect(sceneCameraPose(frame,true)).toEqual(staticImagePose);});
  it("original v1 ordinary scenes remain static",()=>{const t=createTimeline(originalDemoProject);expect(sceneCameraPose(frameAt(t,3).layers[0])).toEqual(staticImagePose);});
});
describe("world pose mathematics (no renderer)",()=>{
  it("interpolates position, focal, focus and normalized orientation",()=>{const p=sampleWorldCamera(world(),5);expect(p.position).toEqual([4,1.6,5]);expect(p.focalLengthMm).toBe(65);expect(p.focusDistanceM).toBe(3);expect(Math.hypot(...p.orientation)).toBeCloseTo(1);expect(p.orientation[1]).toBeCloseTo(Math.SQRT1_2);expect(p.orientation[3]).toBeCloseTo(Math.SQRT1_2);});
  it("uses shortest path for sign-equivalent rotations",()=>{expect(slerp([0,0,0,1],[0,0,0,-1],.5)).toEqual([0,0,0,1]);});
  it("normalizes near-equal linear branch and rejects zero quaternion",()=>{const q=slerp([0,0,0,1],normalizeQuaternion([0,.001,0,1]),.5);expect(Math.hypot(...q)).toBeCloseTo(1);expect(()=>normalizeQuaternion([0,0,0,0])).toThrow();});
  it("computes expected horizontal FOV in radians",()=>{expect(horizontalFovRadians(18,36)).toBeCloseTo(Math.PI/2);expect(()=>horizontalFovRadians(0,36)).toThrow();});
});
