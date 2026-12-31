/** G3.5.1: same authored planes as D, no real inferred or measured depth. */
export const ballroomGeometry=Object.freeze({
  source:"/demo/images/03-ballroom.jpg",raw:"/demo/ballroom/ballroom-authored-depth.u16",preview:"/demo/ballroom/ballroom-depth-preview.png",
  width:240,height:180,sourceWidth:960,sourceHeight:720,minMm:2400,maxMm:7200,jumpMm:350,
  cameraZ:5,sourceFocalLengthMm:50,previewFocalLengthMm:54,sensorWidthMm:36,sensorHeightMm:27,
});
const r=ballroomGeometry;
export const planeNames=["pillar","back","right","floor","ceiling"] as const;
export type PlaneId=0|1|2|3|4;
export function authoredPlane(u:number,v:number):{id:PlaneId;depthM:number}{
 if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||u>1||v<0||v>1)throw Error("Invalid source coordinate");
 if(u<.143+.005*v)return {id:0,depthM:2.4};
 const base=1/7.2,qs=[base,base+.074*(u-.51),base+.588*(v-.67),base+.13*(.28-v)];
 let i=0;for(let j=1;j<qs.length;j++)if(qs[j]>qs[i])i=j;
 return {id:(i+1) as PlaneId,depthM:1/qs[i]};
}
export function ballroomBackProject(u:number,v:number,d:number):[number,number,number]{
 if(!Number.isFinite(d)||d<=0)throw Error("Invalid positive depth");
 return [(u-.5)*d*.72,(.5-v)*d*.54,r.cameraZ-d];
}
export function decodeBallroomDepth(bytes:ArrayBuffer):Uint16Array{
 if(bytes.byteLength!==r.width*r.height*2)throw Error("Ballroom depth grid byte size mismatch");
 const a=new Uint16Array(r.width*r.height),view=new DataView(bytes);
 for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++){
  const i=y*r.width+x,d=view.getUint16(i*2,true);
  // Exact authored recipe deliberately cannot decode an unrelated or malformed grid.
  if(d<r.minMm||d>r.maxMm||Math.abs(d-Math.round(1000*authoredPlane(x/(r.width-1),y/(r.height-1)).depthM))>0)throw Error("Ballroom depth grid does not match authored calibration");
  a[i]=d;
 }
 return a;
}
export interface BallroomGeometryData{positions:Float32Array;uv:Float32Array;indices:Uint16Array;region:PlaneId|null}
export interface BallroomMeshResult{parts:BallroomGeometryData[];vertices:number;triangles:number;omittedTriangles:number;possibleTriangles:number}
export function buildBallroomGeometry(mode:"planes"|"depth",depth?:Uint16Array):BallroomMeshResult{
 const {width:w,height:h}=r,n=w*h;
 if(mode==="depth"&&(!depth||depth.length!==n))throw Error("Missing calibrated depth grid");
 const positions=new Float32Array(n*3),uv=new Float32Array(n*2),regions=new Uint8Array(n);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,u=x/(w-1),v=y/(h-1),p=authoredPlane(u,v);
  const d=mode==="planes"?p.depthM:depth![i]/1000;
  if(d<r.minMm/1000||d>r.maxMm/1000)throw Error("Invalid authored depth distance");
  regions[i]=p.id;positions.set(ballroomBackProject(u,v,d),i*3);uv.set([u,1-v],i*2);
 }
 const groups:number[][]=Array.from({length:mode==="planes"?5:1},()=>[]);
 let omittedTriangles=0;
 function face(a:number,b:number,c:number){
  if(mode==="planes"){
   if(regions[a]!==regions[b]||regions[a]!==regions[c]){omittedTriangles++;return;}
   groups[regions[a]].push(a,b,c);
  }else{
   if(Math.max(depth![a],depth![b],depth![c])-Math.min(depth![a],depth![b],depth![c])>r.jumpMm){omittedTriangles++;return;}
   groups[0].push(a,b,c);
  }
 }
 for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){const a=y*w+x,b=a+1,c=a+w,d=c+1;face(a,c,b);face(b,c,d);}
 // Compact independent planar surfaces, one geometry/draw each; no multi-plane
 // face bridges occlusion boundaries. Mesh C may bridge shallow discontinuities.
 const parts=groups.map((group,k)=>{
  if(mode==="depth")return {positions,uv,indices:Uint16Array.from(group),region:null};
  const remap=new Map<number,number>(),p:number[]=[],u:number[]=[],indices=new Uint16Array(group.length);
  group.forEach((v,i)=>{let to=remap.get(v);if(to===undefined){to=remap.size;remap.set(v,to);p.push(...positions.subarray(v*3,v*3+3));u.push(...uv.subarray(v*2,v*2+2));}indices[i]=to;});
  return {positions:Float32Array.from(p),uv:Float32Array.from(u),indices,region:k as PlaneId};
 });
 return {parts,vertices:parts.reduce((s,p)=>s+p.positions.length/3,0),triangles:parts.reduce((s,p)=>s+p.indices.length/3,0),omittedTriangles,possibleTriangles:(w-1)*(h-1)*2};
}
