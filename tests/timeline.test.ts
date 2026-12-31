import {describe,expect,it} from "vitest";
import {parseProject,type Project} from "../src/domain/project";
import {demoProject,originalDemoProject} from "../src/domain/demo";
import {clampTime,createTimeline,frameAt,sceneScale} from "../src/engine/timeline";

const testProject=():Project=>parseProject({
  schemaVersion:1,id:"test",title:"Test",fps:24,aspectRatio:"4:3",assets:[],
  scenes:[
    {type:"black",id:"a",title:"A",duration:4,transition:{type:"dissolve",duration:1}},
    {type:"title",id:"b",title:"B",text:"Title",duration:5,transition:{type:"cut",duration:0}},
    {type:"black",id:"c",title:"C",duration:2,transition:{type:"cut",duration:0}}
  ]
});
describe("project validation",()=>{
  it("parses original demo and exactly 82 seconds",()=>{expect(demoProject.scenes).toHaveLength(13);expect(createTimeline(demoProject).duration).toBe(82);});
  it("rejects unknown schema",()=>{expect(()=>parseProject({...testProject(),schemaVersion:2})).toThrow();});
  it("rejects invalid photo reference",()=>{const p=testProject();expect(()=>parseProject({...p,scenes:[{...p.scenes[0],type:"photograph",assetId:"missing"}]})).toThrow();});
  it("rejects duplicate IDs",()=>{const p=testProject();expect(()=>parseProject({...p,scenes:[p.scenes[1],p.scenes[1]]})).toThrow();});
  it("rejects final outgoing fade",()=>{const p=testProject();expect(()=>parseProject({...p,scenes:[{...p.scenes[0],transition:{type:"dissolve",duration:1}}]})).toThrow();});
  it("rejects fade longer than next clip",()=>{const p=testProject();expect(()=>parseProject({...p,scenes:[p.scenes[0],{...p.scenes[1],duration:.5}]})).toThrow();});
  it("rejects triple overlap",()=>{const p=testProject();expect(()=>parseProject({...p,scenes:[p.scenes[0],{...p.scenes[1],duration:1.5,transition:{type:"dissolve",duration:1}},p.scenes[2]]})).toThrow();});
  it("rejects external or traversal assets",()=>{const p=testProject();for(const src of ["https://example.com/image.jpg","/demo/../bad.jpg"])expect(()=>parseProject({...p,assets:[{id:"bad",type:"photograph",src,label:"bad",provenance:"placeholder"}]})).toThrow();});
});
describe("pure timeline",()=>{
  const t=createTimeline(testProject());
  it("compiles overlapping durations",()=>{expect(t.clips.map(c=>[c.start,c.end])).toEqual([[0,4],[3,8],[8,10]]);expect(t.duration).toBe(10);});
  it("starts exactly at zero and clamps",()=>{expect(frameAt(t,-3).time).toBe(0);expect(clampTime(NaN,t.duration)).toBe(0);expect(frameAt(t,12).time).toBe(10);});
  it("begins dissolve with transparent incoming layer",()=>{expect(frameAt(t,3).layers.map(l=>l.opacity)).toEqual([1,0]);});
  it("uses deterministic half dissolve",()=>{const f=frameAt(t,3.5);expect(f.layers.map(l=>l.opacity)).toEqual([1,.5]);expect(f.primary.scene.id).toBe("b");expect(f.layers[1].localTime).toBe(.5);});
  it("hard cuts and dissolves use half-open boundaries",()=>{expect(frameAt(t,4).layers.map(l=>l.clip.scene.id)).toEqual(["b"]);expect(frameAt(t,8).primary.scene.id).toBe("c");});
  it("exact final frame is frozen black",()=>{expect(frameAt(t,10).primary.scene.id).toBe("c");expect(frameAt(t,10).layers[0].progress).toBe(1);});
  it("arbitrary seeking is independent of past frames",()=>{const expected=frameAt(t,3.75);for(let n=0;n<100;n++)frameAt(t,(n*13.7)%10);expect(frameAt(t,3.75)).toEqual(expected);});
  it("all sampled layers have valid local time and alpha",()=>{for(let i=0;i<1000;i++){const f=frameAt(t,i/100);expect(f.layers.length).toBeLessThanOrEqual(2);for(const l of f.layers){expect(l.opacity).toBeGreaterThanOrEqual(0);expect(l.opacity).toBeLessThanOrEqual(1);expect(l.localTime).toBeLessThanOrEqual(l.clip.scene.duration);}}});
  it("original v1 motion is deterministic and reduced motion disables it",()=>{const t=createTimeline(originalDemoProject);const c=t.clips[2];const middle=frameAt(t,c.start+3.5).layers[0];expect(sceneScale(middle)).toBeCloseTo(1.035);expect(sceneScale(middle,true)).toBe(1);});
});
