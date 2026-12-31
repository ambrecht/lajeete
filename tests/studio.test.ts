import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {studioProjectSchema,createStudioScene,emptyStudio,normalizeStudioCuts,resizeStudioScene,studioPlaybackProject,type StudioAsset,type StudioSnapshot} from "../src/domain/studio";
import {sha256Blob,verifyStudioSnapshot,detectStudioMime,inspectPhotoDimensions} from "../src/engine/studio-media";
import {encodeStudioRecord,decodeStudioRecord} from "../src/engine/studio-storage";
import {exportStudioZip,importStudioZip,decodeStoredZip,encodeStoredZip,crc32} from "../src/engine/studio-zip";
import {createTimeline,frameAt,sceneCameraPose} from "../src/engine/timeline";
async function fixture():Promise<StudioSnapshot>{
 const s=emptyStudio();
 for(const [name,path,mime] of [["Station.jpg","public/demo/images/01-station.jpg","image/jpeg"],["Ballroom.jpg","public/demo/images/03-ballroom.jpg","image/jpeg"],["Guide.mp3","public/demo/audio/guide-track.mp3","audio/mpeg"]] as const){
  const blob=new Blob([Uint8Array.from(readFileSync(path))],{type:mime}),sha256=await sha256Blob(blob),base={id:sha256,sha256,name,bytes:blob.size,provenance:"user-selected-local" as const};
  const a:StudioAsset=mime==="image/jpeg"?{...base,kind:"photo",mime,width:960,height:720}:{...base,kind:"audio",mime,duration:82};
  s.project.assets.push(a);s.media.push({assetId:a.id,blob});if(a.kind==="photo")s.project.scenes.push(createStudioScene(a,crypto.randomUUID()));else s.project.audio={assetId:a.id,volume:.8};
 }
 return s;
}
describe("Studio local first immutable media and portable stored ZIP",()=>{
 it("validates exact media and SHA and round-trips complete versioned metadata and unchanged bytes",async()=>{
  const s=await fixture(),[a,b]=s.project.scenes;s.project.scenes=[b,{...a,transition:{type:"dissolve",duration:1}}, {...a,id:crypto.randomUUID()}];
  const zip=await exportStudioZip(s),entries=await decodeStoredZip(zip);expect(entries.size).toBe(4);
  const reopened=await importStudioZip(zip);expect(reopened.project).toEqual(s.project);
  for(const entry of s.media){const actual=reopened.media.find(e=>e.assetId===entry.assetId)!;expect(await sha256Blob(actual.blob)).toBe(await sha256Blob(entry.blob));expect(actual.blob.type).toBe(entry.blob.type);}
  expect(await sha256Blob(await exportStudioZip(reopened))).toBe(await sha256Blob(zip));
 });
 it("v2 byte record exact original buffers and legacy v1 Blob read without mutation",async()=>{
  const s=await fixture(),legacy={schemaVersion:1,revision:3,snapshot:s} as const,loaded=await decodeStudioRecord(legacy);
  expect(legacy.schemaVersion).toBe(1);expect(loaded.revision).toBe(3);expect(loaded.snapshot.project).toEqual(s.project);
  const bytes=await encodeStudioRecord(loaded.snapshot,4);expect(bytes.schemaVersion).toBe(2);expect(bytes.media.every(e=>e.bytes instanceof ArrayBuffer)).toBe(true);
  const restored=await decodeStudioRecord(bytes);expect(restored.snapshot.project).toEqual(s.project);
  for(const entry of s.media)expect(await sha256Blob(restored.snapshot.media.find(e=>e.assetId===entry.assetId)!.blob)).toBe(await sha256Blob(entry.blob));
  const corrupted=structuredClone(bytes);new Uint8Array(corrupted.media[0].bytes)[100]^=1;await expect(decodeStudioRecord(corrupted)).rejects.toThrow();
 });
 it("preflights original photo dimensions and rejects huge declarations before browser decode",()=>{
  const jpeg=Uint8Array.from(readFileSync("public/demo/images/03-ballroom.jpg"));expect(inspectPhotoDimensions(jpeg,"image/jpeg")).toEqual({width:960,height:720});
  const png=new Uint8Array(33);png.set([137,80,78,71,13,10,26,10]);const view=new DataView(png.buffer);view.setUint32(8,13);png.set([73,72,68,82],12);view.setUint32(16,100000);view.setUint32(20,100000);expect(()=>inspectPhotoDimensions(png,"image/png")).toThrow(/dimension budget/);
 });
 it("rejects wrong media identity, extra payloads, and unsupported media headers",async()=>{
  const s=await fixture();expect(()=>detectStudioMime(new Uint8Array(32))).toThrow(/media header/);
  const corrupt={...s,media:s.media.map((e,i)=>i===0?{...e,blob:s.media[1].blob}:e)};await expect(verifyStudioSnapshot(corrupt)).rejects.toThrow();
  await expect(verifyStudioSnapshot({...s,media:[...s.media,s.media[0]]})).rejects.toThrow();
  s.project.assets[0].sha256="0".repeat(64);expect(()=>studioProjectSchema.parse(s.project)).toThrow();
 });
 it("ZIP CRC, local and central path checks reject corruption/traversal, duplicate and compression",async()=>{
  const zip=encodeStoredZip([{name:"project.json",bytes:new TextEncoder().encode("test")}]);expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  expect(()=>encodeStoredZip([{name:"../bad",bytes:new Uint8Array(1)}])).toThrow();expect(()=>encodeStoredZip([{name:"project.json",bytes:new Uint8Array(1)},{name:"project.json",bytes:new Uint8Array(1)}])).toThrow();
  const raw=new Uint8Array(await zip.arrayBuffer());raw[42]^=1;await expect(decodeStoredZip(new Blob([raw]))).rejects.toThrow(/CRC/);
  const compressed=new Uint8Array(await zip.arrayBuffer());compressed[8]=8;await expect(decodeStoredZip(new Blob([compressed]))).rejects.toThrow(/header mismatch/);
 });
 it("normalizes only incompatible edit transitions and preserves camera keyframe duration, existing deterministic dissolve",async()=>{
  const s=await fixture();s.project.scenes[0].transition={type:"dissolve",duration:1};
  const urls=new Map(s.project.assets.map(a=>[a.id,"blob:local-"+a.id])),project=studioPlaybackProject(s.project,urls)!;
  const timeline=createTimeline(project);expect(timeline.duration).toBe(7);const frame=frameAt(timeline,3.5);expect(frame.layers.map(l=>l.opacity)).toEqual([1,.5]);expect(sceneCameraPose(frame.layers[0]).scale).toBe(1);
  expect(resizeStudioScene(s.project.scenes[0],5).camera.duration).toBe(5);
  const reordered=normalizeStudioCuts([...s.project.scenes].reverse());expect(reordered.adjusted).toBe(1);expect(reordered.scenes.at(-1)?.transition.type).toBe("cut");
  expect(()=>studioPlaybackProject(s.project,new Map(s.project.assets.map(a=>[a.id,"https://external.invalid/path"])))).toThrow(/local media/);
 });
});
