import {describe,it,expect} from "vitest";
import {Transport} from "../src/engine/transport";
describe("deterministic transport",()=>{
  it("starts paused, then uses monotonic elapsed time",()=>{const t=new Transport(20);expect(t.status).toBe("paused");t.play(10);expect(t.tick(12.5)).toBe(2.5);});
  it("pause and resume exclude paused duration",()=>{const t=new Transport(20);t.play(100);t.pause(102);expect(t.tick(160)).toBe(2);t.play(160);expect(t.tick(161)).toBe(3);});
  it("seek anchors while playing",()=>{const t=new Transport(20);t.play(1);t.seek(10,4);expect(t.tick(5)).toBe(11);});
  it("seek while paused holds",()=>{const t=new Transport(20);t.seek(8,10);expect(t.tick(100)).toBe(8);});
  it("rate change anchors position",()=>{const t=new Transport(20);t.play(0);t.rateChange(.5,4);expect(t.tick(8)).toBe(6);});
  it("ends exactly and replay begins zero",()=>{const t=new Transport(20);t.play(0);expect(t.tick(60)).toBe(20);expect(t.status).toBe("ended");t.play(70);expect(t.tick(71)).toBe(1);});
  it("audio sync reanchors without elapsed drift",()=>{const t=new Transport(20);t.play(0);t.sync(3.234,40);expect(t.tick(40)).toBe(3.234);});
  it("hidden tab time catches up",()=>{const t=new Transport(20);t.play(0);expect(t.tick(15)).toBe(15);});
  it("clamps invalid seeks",()=>{const t=new Transport(20);t.seek(99,1);expect(t.position(2)).toBe(20);t.seek(-5,3);expect(t.position(3)).toBe(0);});
  it("stop resets and pauses",()=>{const t=new Transport(20);t.play(0);t.stop(5);expect(t.status).toBe("paused");expect(t.position(8)).toBe(0);});
  it("rejects invalid rate and duration",()=>{expect(()=>new Transport(0)).toThrow();const t=new Transport(20);expect(()=>t.rateChange(0,0)).toThrow();});
});
