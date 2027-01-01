import {describe,expect,it} from "vitest";
import {montageStudies,montageDuration,montageReferenceTimeline} from "../src/domain/montage-study";
import {createTimeline,frameAt,sceneCameraPose} from "../src/engine/timeline";
import {sampleImageCamera,sampleWorldCamera} from "../src/engine/camera";
import {directorPose,holdMoveHold} from "../src/engine/montage";
import {imagePoseSchema} from "../src/domain/camera";
describe("photographic montage, a single narration window",()=>{
  it("uses identical original audio and excerpt duration in all three projects",()=>{
    for(const s of montageStudies){
      expect(createTimeline(s.project).duration).toBe(montageDuration);
      expect(s.project.audio).toEqual(montageStudies[0].project.audio);
      expect(s.project.assets.find(a=>a.id==="noir-track")).toEqual(montageStudies[0].project.assets.find(a=>a.id==="noir-track"));
    }
    expect(montageReferenceTimeline.duration).toBe(60);
  });
  it("authors irregular cut intervals and variable dissolves, rare image movement",()=>{
    const [a,b,c]=montageStudies;
    expect(a.project.scenes).toHaveLength(9);
    expect(b.project.scenes).toHaveLength(14);
    expect(new Set(b.project.scenes.map(s=>s.duration)).size).toBeGreaterThan(4);
    expect(new Set(b.project.scenes.map(s=>s.transition.duration))).toEqual(new Set([0,1,.5]));
    expect(b.project.scenes.filter(s=>s.type==="photograph"&&s.camera&&JSON.stringify(s.camera.keyframes[0].pose)!==JSON.stringify(s.camera.keyframes.at(-1)!.pose))).toHaveLength(2);
    expect(c.project.scenes.slice(0,-1)).toEqual(b.project.scenes.slice(0,-1));
    expect(c.project.scenes.at(-1)?.type).toBe("multiplane");
  });
  it("holds the same frame at the start and end, and seeks deterministically",()=>{
    const from=directorPose(1.02),to=directorPose(1.24,.52,.49);
    const path=holdMoveHold(7,from,to,2.1,1.05);
    expect(sampleImageCamera(path,0)).toEqual(sampleImageCamera(path,2.1));
    expect(sampleImageCamera(path,5.95)).toEqual(sampleImageCamera(path,7));
    const middle=sampleImageCamera(path,4);
    expect(middle).not.toEqual(from);expect(middle).not.toEqual(to);
    for(let i=0;i<701;i++)expect(imagePoseSchema.safeParse(sampleImageCamera(path,i/100)).success).toBe(true);
    expect(sampleImageCamera(path,4)).toEqual(middle);
    expect(()=>holdMoveHold(7,from,to,3,4)).toThrow();
  });
  it("cuts closer without animated zoom and preserves still framing in reduced motion",()=>{
    const timeline=createTimeline(montageStudies[1].project);
    const a=frameAt(timeline,40.5).layers[0],b=frameAt(timeline,43.5).layers[0],c=frameAt(timeline,45.5).layers[0];
    expect(sceneCameraPose(a).scale).toBe(1);
    expect(sceneCameraPose(b).scale).toBe(1.19);
    expect(sceneCameraPose(c).scale).toBe(1.44);
    expect(sceneCameraPose(c,true,true)).toEqual(sceneCameraPose(c,false));
    expect(sceneCameraPose(c,true).scale).toBe(1);
  });
  it("uses one deliberately rare authored spatial movement with holds",()=>{
    const c=montageStudies[2].project.scenes.at(-1)!;
    if(c.type!=="multiplane")throw Error("Expected authored spatial chair");
    expect(sampleWorldCamera(c.camera,.2)).toEqual(sampleWorldCamera(c.camera,1.2));
    expect(sampleWorldCamera(c.camera,3.5).position[0]).toBeCloseTo(0);
    expect(sampleWorldCamera(c.camera,5.9)).toEqual(sampleWorldCamera(c.camera,7));
  });
});
