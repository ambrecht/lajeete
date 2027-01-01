import {describe,expect,it} from "vitest";
import {directorLook,opticalOpacity,originalLook,opticalTones} from "../src/engine/optical";
import {frameAt,createTimeline} from "../src/engine/timeline";
import {montageStudies} from "../src/domain/montage-study";
describe("Optical presentation",()=>{
  it("keeps a true original bypass and independent optical controls",()=>{
    expect(originalLook).toEqual({tone:"original",grain:false,vignette:false,softDissolve:false});
    expect(directorLook).toEqual({...originalLook,tone:"silver"});
    expect(new Set(opticalTones).size).toBe(4);
  });
  it("keeps original opacity exact when bypassed and a symmetric bounded soft exposure curve",()=>{
    expect(opticalOpacity(0,true)).toBe(0);
    expect(opticalOpacity(1,true)).toBe(1);
    expect(opticalOpacity(.5,true)).toBe(.5);
    expect(opticalOpacity(.25,true)).toBe(.15625);
    for(let i=0;i<100;i++){
      const a=i/100,b=(i+1)/100;
      expect(opticalOpacity(a,false)).toBe(a);
      expect(opticalOpacity(a,true)).toBeLessThanOrEqual(opticalOpacity(b,true));
      expect(opticalOpacity(a,true)+opticalOpacity(1-a,true)).toBeCloseTo(1,12);
    }
  });
  it("affects only overlap exposure, not timeline layers, timing or the original scene",()=>{
    const timeline=createTimeline(montageStudies[1].project);
    const frame=frameAt(timeline,13.25);
    expect(frame.layers.map(l=>[l.clip.scene.id,l.opacity])).toEqual([["m-corridor",1],["m-ballroom",.25]]);
    expect(frame.layers.map(l=>opticalOpacity(l.opacity,true))).toEqual([1,.15625]);
    expect(frameAt(timeline,13.25)).toEqual(frame);
    expect(timeline.duration).toBe(60);
  });
});
