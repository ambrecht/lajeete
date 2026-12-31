import {authoredDepthRecipe as recipe} from "../domain/depth-recipe";
import {chairRecipeV1} from "../domain/spatial-recipe";
const c=chairRecipeV1.calibration;

export interface DepthGrid {width:number;height:number;millimeters:Uint16Array;minMm:number;maxMm:number}
export interface DepthMeshData {
  positions:Float32Array;uv:Float32Array;indices:Uint16Array;
  vertices:number;triangles:number;omittedTriangles:number;possibleTriangles:number;
  minMm:number;maxMm:number;
}
/** Strict exact bundled grid decoder, little-endian uint16 positive millimetres. */
export function decodeAuthoredDepth(bytes:ArrayBuffer):DepthGrid{
  const {gridWidth:width,gridHeight:height,minimumMm,maximumMm}=recipe;
  const count=width*height;
  if(bytes.byteLength!==count*2)throw new Error("Authored depth grid byte size mismatch");
  const values=new Uint16Array(count),view=new DataView(bytes);
  let minMm=Infinity,maxMm=-Infinity;
  for(let i=0;i<count;i++){
    const mm=view.getUint16(i*2,true);
    if(mm<minimumMm||mm>maximumMm)throw new Error("Authored depth is outside positive calibrated range");
    values[i]=mm;minMm=Math.min(minMm,mm);maxMm=Math.max(maxMm,mm);
  }
  return {width,height,millimeters:values,minMm,maxMm};
}
/** Pinhole back-projection at source calibration camera z=5, looking down -Z.
 * Normalized source coordinates u,v top-left; depth is positive local eye distance.
 * Returned world meters are authored illustration, not observed physical scale. */
export function backProjectPixel(u:number,v:number,depthMm:number):[number,number,number]{
  if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||u>1||v<0||v>1||!Number.isFinite(depthMm)||depthMm<=0)throw new RangeError("Invalid source coordinate/depth");
  const d=depthMm/1000;
  const sensorHeight=c.sensorWidthMm*c.sourceHeight/c.sourceWidth;
  return [(u-.5)*d*c.sensorWidthMm/c.calibrationFocalLengthMm,(.5-v)*d*sensorHeight/c.calibrationFocalLengthMm,c.cameraZ-d];
}
/** Build indexed UV mesh; skip any triangle crossing stronger depth jumps than
 * the declared limit, rather than invent stretched surfaces at silhouettes. */
export function buildDepthMesh(grid:DepthGrid,jumpMm:number=recipe.discontinuityMm):DepthMeshData{
  const {width:w,height:h,millimeters:mm}=grid;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||w>recipe.gridWidth||h>recipe.gridHeight||mm.length!==w*h||
     !Number.isFinite(jumpMm)||jumpMm<=0||jumpMm>recipe.maximumMm)throw new Error("Invalid depth grid dimensions or discontinuity threshold");
  const vertices=w*h;
  if(vertices>65536)throw new Error("Depth grid exceeds uint16 index capacity");
  const positions=new Float32Array(vertices*3),uv=new Float32Array(vertices*2);
  let minMm=Infinity,maxMm=-Infinity;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,value=mm[i];
    if(value<recipe.minimumMm||value>recipe.maximumMm)throw new Error("Invalid positive calibrated depth");
    const u=x/(w-1),v=y/(h-1),p=backProjectPixel(u,v,value);
    positions[i*3]=p[0];positions[i*3+1]=p[1];positions[i*3+2]=p[2];
    uv[i*2]=u;uv[i*2+1]=1-v;
    minMm=Math.min(minMm,value);maxMm=Math.max(maxMm,value);
  }
  const possibleTriangles=(w-1)*(h-1)*2;
  const indices=new Uint16Array(possibleTriangles*3);let cursor=0,omittedTriangles=0;
  const face=(a:number,b:number,c:number)=>{
    if(Math.max(mm[a],mm[b],mm[c])-Math.min(mm[a],mm[b],mm[c])>jumpMm){omittedTriangles++;return;}
    indices[cursor++]=a;indices[cursor++]=b;indices[cursor++]=c;
  };
  for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
    const tl=y*w+x,tr=tl+1,bl=tl+w,br=bl+1;
    // Front-facing CCW triangles in right-handed world; y source increases down.
    face(tl,bl,tr);face(tr,bl,br);
  }
  return {positions,uv,indices:indices.slice(0,cursor),vertices,triangles:cursor/3,omittedTriangles,possibleTriangles,minMm,maxMm};
}
