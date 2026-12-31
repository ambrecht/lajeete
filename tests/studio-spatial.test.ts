import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {defaultStudioSpatial,studioSpatialRecipeSchema,studioWorldProgram} from "../src/domain/studio-spatial";
import {buildStudioPlanes} from "../src/engine/studio-planes";
import {emptyStudio,createStudioScene,parseStudioProject,studioProjectSchema,studioProjectSchemaV1,resizeStudioScene,studioMediaPath,type StudioAsset} from "../src/domain/studio";
import {sha256Blob} from "../src/engine/studio-media";
import {encodeStoredZip,importStudioZip,exportStudioZip} from "../src/engine/studio-zip";
import {sampleWorldCamera} from "../src/engine/camera";
describe("Studio authored spatial recipe",()=>{
 it("calibrates every UV ray and partitions original image area without duplicate hidden fill",()=>{
  const r=defaultStudioSpatial(4),p=buildStudioPlanes(r,4/3);expect(p.foreground.quads).toBe(1);expect(p.background.quads).toBe(4);
  let area=0;
  for(const g of [p.foreground,p.background]){
   expect(g.indices.length/3).toBe(g.quads*2);expect(g.indices).toBeInstanceOf(Uint16Array);
   for(let i=0;i<g.positions.length/3;i++){const u=g.uv[i*2],v=1-g.uv[i*2+1],d=5-g.positions[i*3+2];expect(d).toBeCloseTo(g.distanceM,5);expect(g.positions[i*3]).toBeCloseTo((u-.5)*d*.72,5);expect(g.positions[i*3+1]).toBeCloseTo((.5-v)*d*.54,5);}
   for(let i=0;i<g.uv.length;i+=8)area+=Math.abs((g.uv[i+4]-g.uv[i])*(g.uv[i+1]-g.uv[i+3]));
  }expect(area).toBeCloseTo(1,6);
 });
 it("rejects unsafe rectangle, distances, camera path and preserves exact local-time interpolation",()=>{
  const r=defaultStudioSpatial(4);expect(studioSpatialRecipeSchema.safeParse({...r,foreground:{left:.9,top:.2,width:.4,height:.3}}).success).toBe(false);expect(studioSpatialRecipeSchema.safeParse({...r,nearM:r.farM}).success).toBe(false);
  expect(studioSpatialRecipeSchema.safeParse({...r,camera:studioWorldProgram(4,-.13,.08)}).success).toBe(false);
  expect(sampleWorldCamera(r.camera,0).position[0]).toBe(-.08);expect(sampleWorldCamera(r.camera,2).position[0]).toBeCloseTo(0);expect(sampleWorldCamera(r.camera,4).position[0]).toBe(.08);
 });
 it("v1 project ZIP strictly migrates without original byte loss; spatial v2 exact roundtrip and duration integrity",async()=>{
  const snapshot=emptyStudio(),blob=new Blob([Uint8Array.from(readFileSync("public/demo/images/03-ballroom.jpg"))],{type:"image/jpeg"}),sha256=await sha256Blob(blob),asset:StudioAsset={id:sha256,sha256,kind:"photo",mime:"image/jpeg",name:"Ballroom.jpg",bytes:blob.size,width:960,height:720,provenance:"user-selected-local"};
  snapshot.project.assets.push(asset);snapshot.media.push({assetId:sha256,blob});snapshot.project.scenes.push(createStudioScene(asset,"scene-one"));
  const v1=studioProjectSchemaV1.parse({...snapshot.project,schemaVersion:1});expect(parseStudioProject(v1)).toEqual(snapshot.project);
  const old=encodeStoredZip([{name:"project.json",bytes:new TextEncoder().encode(JSON.stringify({format:"photographia-mortalis-studio-archive-v1",project:v1}))},{name:studioMediaPath(asset),bytes:new Uint8Array(await blob.arrayBuffer())}]);
  const migrated=await importStudioZip(old);expect(migrated.project.schemaVersion).toBe(3);expect(migrated.project).toEqual(snapshot.project);
  const scene=snapshot.project.scenes[0];scene.spatial=defaultStudioSpatial(scene.duration);expect(studioProjectSchemaV1.safeParse({...snapshot.project,schemaVersion:1}).success).toBe(false);
  const resized=resizeStudioScene(scene,6);expect(resized.camera.duration).toBe(6);expect(resized.spatial?.camera.duration).toBe(6);expect(studioProjectSchema.safeParse({...snapshot.project,scenes:[{...scene,duration:5}]}).success).toBe(false);
  const zip=await exportStudioZip(snapshot),restored=await importStudioZip(zip);expect(restored.project).toEqual(snapshot.project);expect(await sha256Blob(restored.media[0].blob)).toBe(sha256);expect(await sha256Blob(await exportStudioZip(restored))).toBe(await sha256Blob(zip));
 });
});
