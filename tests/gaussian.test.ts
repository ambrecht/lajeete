import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {ballroomGaussianRecipe as recipe} from "../src/domain/gaussian-recipe";
import {gaussianPlyFields,gaussianPlyStride,inspectGaussianPly,maximumGaussianPlyBytes} from "../src/engine/gaussian-ply";
const root="public/demo/splats/",file=root+"ballroom-authored-gaussians.ply";
const raw=()=>new Uint8Array(readFileSync(file));
const header=(count=1)=>new TextEncoder().encode('ply\nformat binary_little_endian 1.0\n'+`element vertex ${count}\n`+gaussianPlyFields.map(f=>`property float ${f}\n`).join('')+'end_header\n');
function fixture(values=[0,0,0,0,0,1,0,0,0,0,-6,-6,-8,1,0,0,0]){const h=header(),bytes=new Uint8Array(h.length+gaussianPlyStride);bytes.set(h);const d=new DataView(bytes.buffer);values.forEach((v,i)=>d.setFloat32(h.length+i*4,v,true));return bytes;}
describe("strict Gaussian PLY profile",()=>{
  it("validates exact authored source, provenance and all 27,648 genuine PLY records",()=>{
    const p=JSON.parse(readFileSync(root+'PROVENANCE.json','utf8')),sha=(path:string)=>createHash('sha256').update(readFileSync(path)).digest('hex');
    expect(p.kind).toBe('AUTHORED_SYNTHETIC_GAUSSIANS_NOT_RECONSTRUCTION');expect(sha(root+p.source)).toBe(p.sourceSha256);expect(sha(file)).toBe(p.sha256);
    const info=inspectGaussianPly(raw());expect(info.count).toBe(recipe.vertices);expect(info.byteLength).toBe(recipe.bytes);expect(info.minDepth).toBeCloseTo(2.4);expect(info.maxDepth).toBeCloseTo(7.2);expect(Object.values(p.planeCounts).reduce((a,b)=>Number(a)+Number(b),0)).toBe(recipe.vertices);
  });
  it("accepts one bounded valid Gaussian with actual stride, rejects truncation and trailing bytes",()=>{
    expect(inspectGaussianPly(fixture()).count).toBe(1);expect(gaussianPlyStride).toBe(68);
    expect(()=>inspectGaussianPly(fixture().slice(0,-1))).toThrow(/payload length/);
    const longer=new Uint8Array(fixture().length+1);longer.set(fixture());expect(()=>inspectGaussianPly(longer)).toThrow(/payload length/);
  });
  it("rejects unsafe format, extra element/fields, giant counts or header/byte sizes",()=>{
    const invalid=(s:string)=>new TextEncoder().encode(s);expect(()=>inspectGaussianPly(new Uint8Array(maximumGaussianPlyBytes+1))).toThrow(/byte budget/);
    const h=new TextDecoder().decode(header());expect(()=>inspectGaussianPly(invalid(h.replace('binary_little_endian','ascii')))).toThrow(/binary/);
    expect(()=>inspectGaussianPly(header(recipe.maxVertices+1))).toThrow(/vertex count/);
    expect(()=>inspectGaussianPly(invalid(h.replace('end_header','element face 1\nproperty list uchar int vertex_indices\nend_header')))).toThrow(/fields/);
    expect(()=>inspectGaussianPly(invalid(h.replace('property float x','property float64 x')))).toThrow(/fields/);
    expect(()=>inspectGaussianPly(invalid(h.replace('element vertex','comment '+ 'a'.repeat(2200)+'\nelement vertex')))).toThrow(/header/);
  });
  it("rejects non-finite fields, out-of-bounds coordinates, huge radii and invalid rotation",()=>{
    for(const [index,value,pattern] of [[0,NaN,/non-finite/],[2,4.9,/coordinates/],[10,0,/scale/],[13,0,/quaternion/],[6,10,/colour/],[9,100,/opacity/]] as const){
      const a=fixture(),d=new DataView(a.buffer);d.setFloat32(header().length+index*4,value,true);expect(()=>inspectGaussianPly(a)).toThrow(pattern);
    }
  });
});
