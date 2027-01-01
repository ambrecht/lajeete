import {describe,it,expect} from "vitest";
import {StudioTimelineBridge} from "../src/engine/studio-timeline-bridge";
describe("Studio timeline bridge",()=>{
 it("uses one authoritative preview seek and only publishes real time changes",()=>{const b=new StudioTimelineBridge(),seen:number[]=[];const off=b.subscribe(()=>seen.push(b.read()));const disconnect=b.connect(t=>b.publish(t));b.seek(3.75);b.publish(3.75);b.publish(4);expect(seen).toEqual([3.75,4]);disconnect();b.seek(5);expect(b.read()).toBe(4);off();b.publish(6);expect(seen).toEqual([3.75,4]);});
 it("does not remove a newer seek handler when an old preview unmounts",()=>{const b=new StudioTimelineBridge();const old=b.connect(t=>b.publish(t));b.connect(t=>b.publish(t+1));old();b.seek(2);expect(b.read()).toBe(3);});
});
