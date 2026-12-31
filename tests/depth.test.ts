import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve} from "node:path";
import {authoredDepthRecipe as recipe} from "../src/domain/depth-recipe";
import {backProjectPixel,buildDepthMesh,decodeAuthoredDepth} from "../src/engine/depth-mesh";
const root=resolve("public/demo/depth");
const bytes=()=>new Uint8Array(readFileSync(resolve(root,"chair-authored-depth.u16"))).buffer;
const tiny=(values:number[])=>({width:2,height:2,millimeters:new Uint16Array(values),minMm:Math.min(...values),maxMm:Math.max(...values)});
describe("authored depth grid and calibrated mesh",()=>{
  it("preserves source and exact provenance hashes",()=>{
    const p=JSON.parse(readFileSync(resolve(root,"PROVENANCE.json"),"utf8"));
    const digest=(file:string)=>createHash("sha256").update(readFileSync(resolve(root,file))).digest("hex");
    expect(p.kind).toBe("AUTHORED_SYNTHETIC_DEPTH_NOT_INFERRED");
    expect(digest(p.source)).toBe(p.sourceSha256);expect(digest(p.manualMask)).toBe(p.manualMaskSha256);
    expect(digest("chair-authored-depth.u16")).toBe(p.gridSha256);expect(digest(p.preview)).toBe(p.previewSha256);
    expect(bytes().byteLength).toBe(86400);expect(p.gridDimensions).toEqual([240,180]);
  });
  it("decodes little endian positive bounded data, rejecting corrupt bytes",()=>{
    const grid=decodeAuthoredDepth(bytes());expect(grid.millimeters[0]).toBe(5000);expect([grid.minMm,grid.maxMm]).toEqual([3202,5000]);
    expect(()=>decodeAuthoredDepth(bytes().slice(1))).toThrow(/byte size/);
    for(const n of [0,2999,5001,65535]){const raw=bytes();new DataView(raw).setUint16(0,n,true);expect(()=>decodeAuthoredDepth(raw)).toThrow(/outside/);}
  });
  it("back-projects and exactly reprojects normalized source coordinates",()=>{
    expect(backProjectPixel(.5,.5,5000)).toEqual([0,0,0]);
    expect(backProjectPixel(1,.5,5000)[0]).toBeCloseTo(1.8);expect(backProjectPixel(1,.5,3200)[0]).toBeCloseTo(1.152);
    expect(backProjectPixel(1,.5,3200)[2]).toBeCloseTo(1.8);
    for(const [u,v,d] of [[.13,.77,3200],[.88,.21,5000],[0,0,4000]]){
      const [x,y,z]=backProjectPixel(u,v,d),depth=5-z;
      expect(x*50/(depth*36)+.5).toBeCloseTo(u);expect(.5-y*50/(depth*27)).toBeCloseTo(v);
    }
    expect(()=>backProjectPixel(-1,.5,3200)).toThrow();expect(()=>backProjectPixel(.5,.5,0)).toThrow();
  });
  it("builds correctly wound indexed triangles and top-left source UVs",()=>{
    const mesh=buildDepthMesh(tiny([5000,5000,5000,5000]));
    expect(Array.from(mesh.indices)).toEqual([0,2,1,1,2,3]);expect(Array.from(mesh.uv)).toEqual([0,1,1,1,0,0,1,0]);
    expect(mesh.positions[1]).toBeCloseTo(1.35);expect(mesh.positions[7]).toBeCloseTo(-1.35);
    expect(mesh.triangles).toBe(2);expect(mesh.omittedTriangles).toBe(0);
  });
  it("omits depth discontinuities without bridging and keeps bounded smaller jumps",()=>{
    expect(buildDepthMesh(tiny([3200,5000,5000,5000])).triangles).toBe(1);
    expect(buildDepthMesh(tiny([3200,3200,5000,5000])).triangles).toBe(0);
    expect(buildDepthMesh(tiny([4650,5000,5000,5000])).triangles).toBe(2);
    expect(()=>buildDepthMesh(tiny([0,5000,5000,5000]))).toThrow();expect(()=>buildDepthMesh(tiny([5000,5000,5000,5000]),0)).toThrow();
  });
  it("real mesh is deterministic, all retained faces meet threshold",()=>{
    const grid=decodeAuthoredDepth(bytes()),a=buildDepthMesh(grid),b=buildDepthMesh(grid);
    expect(a.indices).toBeInstanceOf(Uint16Array);expect(a.indices.byteLength).toBe(508368);
    expect(a.vertices).toBe(43200);expect(a.possibleTriangles).toBe(85562);expect(a.triangles+a.omittedTriangles).toBe(a.possibleTriangles);
    expect(a.omittedTriangles).toBeGreaterThan(0);expect(a.omittedTriangles).toBeLessThan(10000);
    expect(a.positions).toEqual(b.positions);expect(a.indices).toEqual(b.indices);expect(a.uv).toEqual(b.uv);
    let maxJump=0;for(let i=0;i<a.indices.length;i+=3){const mm=[grid.millimeters[a.indices[i]],grid.millimeters[a.indices[i+1]],grid.millimeters[a.indices[i+2]]];maxJump=Math.max(maxJump,Math.max(...mm)-Math.min(...mm));}
    expect(maxJump).toBeLessThanOrEqual(recipe.discontinuityMm);console.log(`Authored grid: ${a.vertices} vertices, ${a.triangles} faces, ${a.omittedTriangles} withheld, range ${a.minMm}–${a.maxMm} mm`);
  });
});
