import {describe,expect,it} from "vitest";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {demoProject} from "../src/domain/demo";
import {createTimeline} from "../src/engine/timeline";
import shots from "../src/domain/demo-shots.json";
import noir from "../public/demo/audio/noir-track.json";
import guide from "../public/demo/audio/guide-track.json";
describe("NOIR exact original voice and cue integrity",()=>{
 it("selects owner-selected NOIR by default and preserves original GUIDE and 82s timeline",()=>{
  expect(demoProject.audio).toEqual({assetId:"noir-track",volume:.85});
  expect(demoProject.assets.filter(a=>a.type==="audio").map(a=>a.id)).toEqual(["guide-track","noir-track"]);
  expect(createTimeline(demoProject).duration).toBe(82);
  expect(noir.kind).toContain("voice-only");
  expect(noir.verification.decodedMp3DurationSeconds).toBe(82);
 });
 it("matches all original guide cue starts and verbatim original shot text",()=>{
  expect(noir.cues).toHaveLength(12);
  for(const [i,c] of noir.cues.entries()){
   expect([c.scene,c.text,c.voiceStartSeconds]).toEqual([guide.cues[i].scene,guide.cues[i].text,guide.cues[i].voiceStartSeconds]);
   expect([c.scene,c.text]).toEqual([shots[i][0],shots[i][2]]);
   expect(c.voiceEndSeconds).toBeLessThan(c.sceneEndSeconds);
  }
 });
 it("matches the exact supplied MP3 bytes",()=>{
  const bytes=readFileSync("public/demo/audio/noir-track.mp3");
  expect(bytes.byteLength).toBe(1149164);
  expect(createHash("sha256").update(bytes).digest("hex")).toBe("424e29c56e96ccffe0f3f9b565b7e51bd1e612c702b579aceba0ed0ad2a193d6");
 });
});
