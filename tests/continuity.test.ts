import {describe,expect,it} from "vitest";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {continuityStudies,continuityDuration} from "../src/domain/continuity-study";
import {createTimeline,frameAt,sceneCameraPose} from "../src/engine/timeline";
import {staticImagePose} from "../src/engine/camera";
import manifest from "../public/demo/continuity/PROVENANCE.json";
describe("photographic continuity study",()=>{
  it("uses the same thirty-second timing, five settings and silence in both versions",()=>{
    const [a,b]=continuityStudies.map(s=>createTimeline(s.project));
    expect(a.duration).toBe(continuityDuration);expect(b.duration).toBe(30);
    expect(a.clips.map(c=>[c.start,c.end])).toEqual([[0,7],[7,12],[12,16],[16,23],[22,30]]);
    expect(b.clips.map(c=>[c.start,c.end])).toEqual(a.clips.map(c=>[c.start,c.end]));
    for(const s of continuityStudies)expect(s.project.audio).toBeUndefined();
  });
  it("has four independently generated image sources, with a purposeful return to the first",()=>{
    const [a,b]=continuityStudies;
    const ids=(p:typeof a.project)=>p.scenes.map(s=>s.type==="photograph"?s.assetId:null);
    expect(new Set(ids(a.project)).size).toBe(1);
    expect(new Set(ids(b.project)).size).toBe(4);
    expect(ids(b.project)[0]).toBe(ids(b.project)[4]);
    expect(b.project.assets.every(asset=>asset.provenance==="ai-generated")).toBe(true);
    for(const item of [manifest.anchor,...manifest.assets]){
      const bytes=readFileSync("public"+item.file);expect(createHash("sha256").update(bytes).digest("hex")).toBe(item.sha256);
    }
    expect(new Set(manifest.assets.map(a=>a.sourcePngSha256)).size).toBe(3);
  });
  it("keeps all separate-view camera poses untouched and deterministic while A contains actual digital motion",()=>{
    const [a,b]=continuityStudies.map(s=>createTimeline(s.project));
    for(let i=0;i<300;i++)for(const l of frameAt(b,i/10).layers)expect(sceneCameraPose(l)).toEqual(staticImagePose);
    expect(sceneCameraPose(frameAt(a,8).layers[0])).not.toEqual(sceneCameraPose(frameAt(a,10.5).layers[0]));
    expect(frameAt(b,22.25).layers.map(l=>l.opacity)).toEqual([1,.25]);
    expect(frameAt(b,23).layers.map(l=>l.clip.scene.id)).toEqual(["view-return"]);
  });
});
