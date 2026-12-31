import {ballroomGaussianRecipe as recipe} from "../domain/gaussian-recipe";
export const gaussianPlyFields=["x","y","z","nx","ny","nz","f_dc_0","f_dc_1","f_dc_2","opacity","scale_0","scale_1","scale_2","rot_0","rot_1","rot_2","rot_3"] as const;
export const gaussianPlyStride=gaussianPlyFields.length*4;
export const maximumGaussianPlyBytes=recipe.maxHeaderBytes+recipe.maxVertices*gaussianPlyStride;
export interface GaussianPlyInfo {count:number;byteLength:number;headerBytes:number;minDepth:number;maxDepth:number}
/** Strict, narrow binary Gaussian PLY profile, checked before third-party decode.
 * No remote refs, list properties, extra elements, archives, compressed fields,
 * arbitrary large splats or unbounded allocation. This is intentionally not a
 * generic PLY importer and does not infer a coordinate system. */
export function inspectGaussianPly(bytes:Uint8Array):GaussianPlyInfo{
  if(bytes.byteLength>maximumGaussianPlyBytes||bytes.byteLength<100)throw new Error("PLY exceeds supported byte budget or is incomplete.");
  const max=Math.min(bytes.byteLength,recipe.maxHeaderBytes);let text="",headerBytes=0;
  for(let i=0;i<max;i++){
    const n=bytes[i];if(n!==10&&n!==13&&(n<32||n>126))throw new Error("PLY header must be plain ASCII.");
    text+=String.fromCharCode(n);
    if(text.endsWith("\nend_header\n")||text.endsWith("\nend_header\r\n")){headerBytes=i+1;break;}
  }
  if(!headerBytes)throw new Error("PLY header missing or exceeds budget.");
  const lines=text.replace(/\r\n/g,"\n").trimEnd().split("\n").filter(l=>!l.startsWith("comment "));
  if(lines[0]!=="ply"||lines[1]!=="format binary_little_endian 1.0"||lines.at(-1)!=="end_header")throw new Error("Only binary little-endian Gaussian PLY 1.0 is supported.");
  const match=/^element vertex ([1-9][0-9]*)$/.exec(lines[2]??"");const count=match?Number(match[1]):0;
  if(!Number.isSafeInteger(count)||count<1||count>recipe.maxVertices)throw new Error("PLY vertex count outside supported budget.");
  if(lines.length!==4+gaussianPlyFields.length||gaussianPlyFields.some((field,i)=>lines[i+3]!==`property float ${field}`))throw new Error("Unsupported Gaussian PLY fields/order; use the documented SH-DC-only profile.");
  if(bytes.byteLength!==headerBytes+count*gaussianPlyStride)throw new Error("PLY payload length does not match declared vertices.");
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let minDepth=Infinity,maxDepth=-Infinity;
  for(let i=0;i<count;i++){
    const offset=headerBytes+i*gaussianPlyStride,values=gaussianPlyFields.map((_,j)=>view.getFloat32(offset+j*4,true));
    if(values.some(v=>!Number.isFinite(v)))throw new Error("PLY contains non-finite fields.");
    const [x,y,z,nx,ny,nz,r,g,b,opacity,sx,sy,sz,qw,qx,qy,qz]=values,depth=recipe.cameraZ-z;
    if(Math.abs(x)>8||Math.abs(y)>8||depth<1.5||depth>13)throw new Error("PLY coordinates outside the documented bounded camera space.");
    if(Math.max(Math.abs(nx),Math.abs(ny),Math.abs(nz))>1.01||Math.max(Math.abs(r),Math.abs(g),Math.abs(b))>2||Math.abs(opacity)>16)throw new Error("PLY normal, colour or opacity outside supported profile.");
    if(Math.min(sx,sy,sz)<-12||Math.exp(Math.max(sx,sy,sz))>depth*.025)throw new Error("PLY Gaussian scale exceeds projected size budget.");
    const q=Math.hypot(qw,qx,qy,qz);if(q<.98||q>1.02)throw new Error("PLY quaternion is not normalized.");
    minDepth=Math.min(minDepth,depth);maxDepth=Math.max(maxDepth,depth);
  }
  return {count,byteLength:bytes.byteLength,headerBytes,minDepth,maxDepth};
}
