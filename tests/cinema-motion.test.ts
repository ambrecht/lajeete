import {describe,expect,it} from "vitest";
import {demoProject,originalDemoProject} from "../src/domain/demo";
import {cinemaMotion,cinemaPreparedChair} from "../src/domain/cinema-motion";
import {imagePoseSchema} from "../src/domain/camera";
import {sampleImageCamera,sampleWorldCamera,staticImagePose} from "../src/engine/camera";
import {createTimeline,frameAt,sceneCameraPose} from "../src/engine/timeline";
describe("Photographic camera plan v2",()=>{
 it("preserves all original non-camera data verbatim and exact 82 seconds including transitions, NOIR and GUIDE",()=>{
  const removeCameras=(p:typeof demoProject)=>({...p,scenes:p.scenes.map(s=>s.type==="photograph"?(({camera,...rest})=>rest)(s):s)});
  expect(removeCameras(demoProject)).toEqual(removeCameras(originalDemoProject));
  expect(createTimeline(demoProject).duration).toBe(82);
  expect(demoProject.audio?.assetId).toBe("noir-track");
  expect(demoProject.assets.filter(a=>a.type==="audio").map(a=>a.id)).toEqual(["guide-track","noir-track"]);
 });
 it("nine moving image-plane paths differ materially and remain bounded for every sampled time; three static holds",()=>{
  expect(Object.keys(cinemaMotion)).toHaveLength(9);
  for(const program of Object.values(cinemaMotion)){
   const a=sampleImageCamera(program,1.1),b=sampleImageCamera(program,3.5),c=sampleImageCamera(program,5.9);
   expect(a).not.toEqual(b);expect(b).not.toEqual(c);expect(a).not.toEqual(c);
   expect(Math.max(Math.abs(a.scale-c.scale),Math.abs(a.centerX-c.centerX),Math.abs(a.centerY-c.centerY))).toBeGreaterThan(.065);
   for(let f=0;f<=168;f++)expect(()=>imagePoseSchema.parse(sampleImageCamera(program,f/24))).not.toThrow();
  }
  const timeline=createTimeline(demoProject);
  for(const id of ["window","portrait","platform"]){const c=timeline.clips.find(c=>c.scene.type==="photograph"&&c.scene.assetId===id)!;expect(sceneCameraPose(frameAt(timeline,c.start+3.5).layers[0])).toEqual(staticImagePose);}
  for(const c of timeline.clips)expect(sceneCameraPose(frameAt(timeline,c.start+3.5).layers.at(-1)!,true)).toEqual(staticImagePose);
 });
 it("optional prepared chair has real bounded one-direction lateral world positions",()=>{
  const p=cinemaPreparedChair.camera;
  expect(p.duration).toBe(7);expect(sampleWorldCamera(p,0).position).toEqual([-.12,0,5]);expect(sampleWorldCamera(p,3.5).position).toEqual([0,0,5]);expect(sampleWorldCamera(p,7).position).toEqual([.12,0,5]);
 });
});

import {cinemaMotionEnabled,initialCinemaMotionPreference,parseCinemaMotionPreference} from "../src/engine/cinema-motion-preference";
describe("explicit motion choice",()=>{
 it("defaults to Auto, honors system reduction, and On/Off require explicit choices",()=>{
  expect(initialCinemaMotionPreference(null,null)).toBe("auto");
  expect(cinemaMotionEnabled("auto",false)).toBe(true);expect(cinemaMotionEnabled("auto",true)).toBe(false);
  for(const system of [true,false]){expect(cinemaMotionEnabled("on",system)).toBe(true);expect(cinemaMotionEnabled("off",system)).toBe(false);}
 });
 it("valid explicit URL choice overrides saved preference; invalid values do not",()=>{
  expect(initialCinemaMotionPreference("on","off")).toBe("on");
  expect(initialCinemaMotionPreference("auto","on")).toBe("auto");
  expect(initialCinemaMotionPreference("bogus","off")).toBe("off");
  expect(initialCinemaMotionPreference(null,"bogus")).toBe("auto");
  expect(parseCinemaMotionPreference("ON")).toBeNull();
 });
});
