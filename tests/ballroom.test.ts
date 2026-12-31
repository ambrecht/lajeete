import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {authoredPlane,ballroomBackProject,ballroomGeometry as recipe,buildBallroomGeometry,decodeBallroomDepth} from "../src/engine/ballroom-geometry";
const readGrid=()=>Uint8Array.from(readFileSync("public"+recipe.raw)).buffer;
describe("same-shot authored ballroom geometry",()=>{
 it("validates exact original and authored grid hashes, D source and calibration parity",()=>{
  const p=JSON.parse(readFileSync("public/demo/ballroom/PROVENANCE.json","utf8")),d=JSON.parse(readFileSync("public/demo/splats/PROVENANCE.json","utf8")),sha=(path:string)=>createHash("sha256").update(readFileSync(path)).digest("hex");
  expect(p.sourceSha256).toBe(d.sourceSha256);expect(sha("public"+recipe.source)).toBe(p.sourceSha256);expect(sha("public"+recipe.raw)).toBe(p.rawSha256);expect(sha("public"+recipe.preview)).toBe(p.previewSha256);
  const a=decodeBallroomDepth(readGrid());expect(a.length).toBe(43200);expect(Math.min(...a)).toBe(2400);expect(Math.max(...a)).toBe(7200);expect(p.calibration.cameraZ).toBe(d.sourceCamera.position[2]);expect(p.calibration.maxTruckMeters).toBe(d.sourceCamera.maxTruckMeters);
 });
 it("rejects malformed or wrong calibrated depth, source coordinates and distances",()=>{
  expect(()=>decodeBallroomDepth(new ArrayBuffer(4))).toThrow(/size mismatch/);
  const b=readGrid();new DataView(b).setUint16(0,2401,true);expect(()=>decodeBallroomDepth(b)).toThrow(/authored calibration/);
  expect(()=>authoredPlane(-1,0)).toThrow();expect(()=>ballroomBackProject(.5,.5,0)).toThrow();expect(()=>buildBallroomGeometry("depth")).toThrow();
 });
 it("B five disjoint actual surfaces preserve original ray/UV and region boundaries",()=>{
  const b=buildBallroomGeometry("planes");expect(b.parts).toHaveLength(5);expect(b.triangles+b.omittedTriangles).toBe(85562);expect(b.omittedTriangles).toBe(1334);expect(b.triangles).toBe(84228);
  for(const p of b.parts){expect(p.indices.length).toBeGreaterThan(0);expect(p.indices).toBeInstanceOf(Uint16Array);for(let i=0;i<p.positions.length/3;i++){const u=p.uv[i*2],v=1-p.uv[i*2+1],plane=authoredPlane(u,v);expect(plane.id).toBe(p.region);const xyz=ballroomBackProject(u,v,plane.depthM);for(let k=0;k<3;k++)expect(p.positions[i*3+k]).toBeCloseTo(xyz[k],5);}expect(Math.max(...p.indices)).toBeLessThan(p.positions.length/3);}
 });
 it("C single calibrated positive mesh omits every >350mm triangle, shares source-ray projection",()=>{
  const grid=decodeBallroomDepth(readGrid()),c=buildBallroomGeometry("depth",grid),p=c.parts[0];expect(c.parts).toHaveLength(1);expect(c.vertices).toBe(43200);expect(c.triangles+c.omittedTriangles).toBe(85562);expect(c.omittedTriangles).toBe(360);expect(c.triangles).toBe(85202);
  for(let i=0;i<p.indices.length;i+=3){const a=grid[p.indices[i]],b=grid[p.indices[i+1]],c=grid[p.indices[i+2]];expect(Math.max(a,b,c)-Math.min(a,b,c)).toBeLessThanOrEqual(350);}
  for(let i=0;i<grid.length;i+=137){const u=p.uv[i*2],v=1-p.uv[i*2+1],q=ballroomBackProject(u,v,grid[i]/1000);for(let k=0;k<3;k++)expect(p.positions[i*3+k]).toBeCloseTo(q[k],5);}
 });
});
