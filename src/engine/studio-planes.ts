import {studioSpatialCalibration as c,type StudioSpatialRecipe} from "../domain/studio-spatial";
type Rect={left:number;top:number;width:number;height:number};
export interface StudioPlaneData{positions:Float32Array;uv:Float32Array;indices:Uint16Array;quads:number;distanceM:number}
/** Source-plane ray backprojection. Positive depth is authored illustrative
 * distance, not measured geometry. One rectangle and four disjoint far strips
 * partition source UV exactly; no inferred fill underneath foreground. */
export function buildStudioPlanes(recipe:StudioSpatialRecipe,aspect:number):{foreground:StudioPlaneData;background:StudioPlaneData}{
 if(!Number.isFinite(aspect)||aspect<=0)throw Error("Invalid source aspect");
 const r=recipe.foreground,rects=[{left:0,top:0,width:1,height:r.top},{left:0,top:r.top+r.height,width:1,height:1-r.top-r.height},{left:0,top:r.top,width:r.left,height:r.height},{left:r.left+r.width,top:r.top,width:1-r.left-r.width,height:r.height}];
 function plane(regions:Rect[],d:number):StudioPlaneData{
  const xy:number[]=[],uv:number[]=[],indices:number[]=[],span=d*c.sensorWidthMm/c.sourceFocalLengthMm;
  for(const a of regions){
   const base=xy.length/3,points=[[a.left,a.top],[a.left,a.top+a.height],[a.left+a.width,a.top+a.height],[a.left+a.width,a.top]];
   for(const [u,v] of points){xy.push((u-.5)*span,(.5-v)*span/aspect,c.cameraZ-d);uv.push(u,1-v);}
   indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  return {positions:Float32Array.from(xy),uv:Float32Array.from(uv),indices:Uint16Array.from(indices),quads:regions.length,distanceM:d};
 }
 return {foreground:plane([r],recipe.nearM),background:plane(rects,recipe.farM)};
}
