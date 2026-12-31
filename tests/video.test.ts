import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";import {createHash} from "node:crypto";
import {ballroomVideoRecipe as recipe} from "../src/domain/video-recipe";
import {inspectLocalVideoFile,validateVideoMetadata,clampVideoTime,videoTimeToCameraTime} from "../src/engine/video-import";
describe("bounded local native video",()=>{
 it("actual authored MP4 and WebM exact original source provenance, headers and byte sizes",()=>{
  const root='public/demo/video/',p=JSON.parse(readFileSync(root+'PROVENANCE.json','utf8')),sha=(path:string)=>createHash('sha256').update(readFileSync(path)).digest('hex');
  expect(p.kind).toBe(recipe.kind);expect(sha(root+p.source)).toBe(p.sourceSha256);expect(p.frames).toBe(168);expect(p.silent).toBe(true);
  for(const [i,s] of recipe.sources.entries()){const bytes=readFileSync('public'+s.src);expect(bytes.length).toBe(s.bytes);expect(sha('public'+s.src)).toBe(p.outputs[i].sha256);expect(inspectLocalVideoFile(p.outputs[i].file,bytes.length,new Uint8Array(bytes.subarray(0,64)))).toBe(s.mime);}
 });
 it("rejects unsafe sizes, mismatched extension or container",()=>{
  const mp4=Uint8Array.from([0,0,0,24,102,116,121,112,0,0,0,0]),webm=Uint8Array.from([0x1a,0x45,0xdf,0xa3]);
  expect(inspectLocalVideoFile('local.MP4',100,mp4)).toBe('video/mp4');expect(inspectLocalVideoFile('local.webm',100,webm)).toBe('video/webm');
  expect(()=>inspectLocalVideoFile('x.webm',100,mp4)).toThrow(/matching/);expect(()=>inspectLocalVideoFile('x.mp4',100,new Uint8Array(64))).toThrow(/matching/);
  expect(()=>inspectLocalVideoFile('x.mp4',recipe.maxFileBytes+1,mp4)).toThrow(/budget/);expect(()=>inspectLocalVideoFile('x.mp4',5,mp4)).toThrow(/incomplete/);
 });
 it("requires finite bounded actual decoder metadata and preserves aspect",()=>{
  expect(validateVideoMetadata({duration:7,width:960,height:720})).toEqual({duration:7,width:960,height:720});expect(validateVideoMetadata({duration:1,width:720,height:1280}).width).toBe(720);
  for(const duration of [NaN,Infinity,0,120.1])expect(()=>validateVideoMetadata({duration,width:960,height:720})).toThrow(/duration/);
  for(const [width,height] of [[0,720],[1921,720],[1920,1920],[960.2,720]])expect(()=>validateVideoMetadata({duration:7,width,height})).toThrow(/dimensions/);
 });
 it("one native clock maps normalized project time, exact clamping",()=>{
  expect(clampVideoTime(-1,7)).toBe(0);expect(clampVideoTime(Infinity,7)).toBe(0);expect(clampVideoTime(8,7)).toBe(7);
  expect(videoTimeToCameraTime(7,14)).toBe(3.5);expect(videoTimeToCameraTime(1.75,7)).toBe(1.75);expect(videoTimeToCameraTime(0,0)).toBe(0);
 });
});
