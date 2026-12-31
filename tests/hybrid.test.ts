import {describe,expect,it} from "vitest";
import {parseProject} from "../src/domain/project";
import {demoProject} from "../src/domain/demo";
import {spatialStudyProject} from "../src/domain/spatial-study";
import {createTimeline,frameAt} from "../src/engine/timeline";
import {resolveLayer} from "../src/engine/scene-dispatch";

describe("bounded mixed project schema and deterministic dispatch",()=>{
  const timeline=createTimeline(spatialStudyProject);
  it("preserves original 82s and creates separate 25s mixed study",()=>{
    expect(createTimeline(demoProject).duration).toBe(82);
    expect(demoProject.scenes.some(s=>s.type==="multiplane")).toBe(false);
    expect(timeline.duration).toBe(25);
    expect(timeline.clips.map(c=>[c.start,c.end])).toEqual([[0,4],[3,10],[9,13],[13,20],[20,23],[23,25]]);
  });
  it("rejects invalid prepared layer role/source or missing original fallback",()=>{
    for(const field of ["backgroundAssetId","foregroundAssetId","fallbackAssetId"] as const){
      const p=structuredClone(spatialStudyProject),scene=p.scenes[1];
      if(scene.type!=="multiplane")throw Error("fixture");
      scene.spatial[field]="ballroom-study";expect(()=>parseProject(p)).toThrow();
    }
  });
  it("rejects unknown recipe version, wrong aspect, and mismatched camera duration",()=>{
    const p=structuredClone(spatialStudyProject),scene=p.scenes[1];if(scene.type!=="multiplane")throw Error("fixture");
    expect(()=>parseProject({...p,aspectRatio:"16:9"})).toThrow();
    expect(()=>parseProject({...p,scenes:p.scenes.map(s=>s.id===scene.id?{...s,spatial:{...scene.spatial,schemaVersion:2}}:s)})).toThrow();
    scene.duration=8;expect(()=>parseProject(p)).toThrow();
  });
  it("rejects unsupported world orbit or arbitrary camera lens/path",()=>{
    const p=structuredClone(spatialStudyProject),scene=p.scenes[1];if(scene.type!=="multiplane")throw Error("fixture");
    scene.camera.keyframes[1].pose.position[0]=.3;expect(()=>parseProject(p)).toThrow();
    scene.camera.keyframes[1].pose.position[0]=-.12;scene.camera.keyframes[1].pose.focalLengthMm=50;expect(()=>parseProject(p)).toThrow();
  });
  it("pure dispatch resolves photo→spatial dissolve and local time",()=>{
    const f=frameAt(timeline,3.5);expect(f.layers.map(l=>l.opacity)).toEqual([1,.5]);
    const d=f.layers.map(l=>resolveLayer(spatialStudyProject,l));
    expect(d.map(x=>x.kind)).toEqual(["photograph","multiplane"]);expect(d[1].localTime).toBe(.5);
    if(d[1].kind!=="multiplane")throw Error("fixture");
    expect(d[1].fallback.src).toBe("/demo/images/09-chair.jpg");expect(d[1].camera.duration).toBe(7);
  });
  it("pure dispatch resolves spatial→photo dissolve and both hard cuts",()=>{
    const f=frameAt(timeline,9.5);expect(f.layers.map(l=>l.opacity)).toEqual([1,.5]);
    expect(f.layers.map(l=>resolveLayer(spatialStudyProject,l).kind)).toEqual(["multiplane","photograph"]);
    expect(resolveLayer(spatialStudyProject,frameAt(timeline,13).layers[0]).kind).toBe("multiplane");
    expect(resolveLayer(spatialStudyProject,frameAt(timeline,20).layers[0]).kind).toBe("photograph");
  });
  it("arbitrary repeated seek resolves same immutable descriptors",()=>{
    const expected=frameAt(timeline,4.75).layers.map(l=>resolveLayer(spatialStudyProject,l));
    for(let i=0;i<100;i++)frameAt(timeline,(i*7.7)%25).layers.forEach(l=>resolveLayer(spatialStudyProject,l));
    expect(frameAt(timeline,4.75).layers.map(l=>resolveLayer(spatialStudyProject,l))).toEqual(expected);
  });
});
