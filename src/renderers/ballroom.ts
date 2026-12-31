import * as THREE from "three";
import {ballroomGeometry as recipe,buildBallroomGeometry,decodeBallroomDepth,type BallroomMeshResult} from "../engine/ballroom-geometry";
import {spatialBufferTarget,SpatialRenderBudget,type SpatialQuality} from "../engine/spatial-budget";
import {horizontalFovRadians,sampleWorldCamera} from "../engine/camera";
import {multiplaneProgram,neutralWorldPose} from "../engine/spatial-demo";
import type {SceneRenderer,RendererDiagnostics,DisposalDiagnostics,RendererCapabilities} from "./contracts";
export interface BallroomDiagnostics extends RendererDiagnostics{vertices:number;triangles:number;omittedTriangles:number;possibleTriangles:number;surfaces:number}
function loadImage(signal:AbortSignal,source:string):Promise<HTMLImageElement>{
 return new Promise((resolve,reject)=>{
  const img=new Image(),clean=()=>{img.onload=null;img.onerror=null;signal.removeEventListener("abort",cancel)};
  const cancel=()=>{clean();img.src="";reject(new DOMException("Renderer load aborted","AbortError"))};
  if(signal.aborted){cancel();return;}signal.addEventListener("abort",cancel,{once:true});
  img.onload=()=>{clean();img.naturalWidth===recipe.sourceWidth&&img.naturalHeight===recipe.sourceHeight?resolve(img):reject(Error("Ballroom source calibration dimensions mismatch"))};
  img.onerror=()=>{clean();reject(Error("Original ballroom texture unavailable"))};img.src=source;
 });
}
/** A genuine discrete authored-plane renderer or positive-depth mesh renderer.
 * Both are independent resource owners. No fill or inferred surfaces. */
export class BallroomRenderer implements SceneRenderer{
 readonly capabilities:RendererCapabilities;
 private readonly renderer:THREE.WebGLRenderer;
 private readonly scene=new THREE.Scene();
 private readonly camera=new THREE.PerspectiveCamera();
 private readonly abort=new AbortController();
 private readonly budget=new SpatialRenderBudget();
 private readonly meshes:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>[]=[];
 private texture:THREE.Texture|null=null;
 private data:BallroomMeshResult|null=null;
 private previous:BallroomDiagnostics|null=null;
 private disposed=false;private failed=false;
 private disposal:DisposalDiagnostics={textures:0,geometries:0};
 private readonly lost=(e:Event)=>{e.preventDefault();if(!this.disposed){this.failed=true;this.onFailure("WebGL context lost. Original photograph retained; reactivate to retry.");}};
 constructor(private readonly canvas:HTMLCanvasElement,private readonly onFailure:(reason:string)=>void,private readonly mode:"planes"|"depth",private readonly assets:{source:string;raw:string}={source:recipe.source,raw:recipe.raw}){
  this.capabilities={kind:mode==="planes"?"multiplane":"depth-projection",requiresWebGL2:true,spatialParallax:true,depthReconstruction:false,focusSimulation:false};
  const context=canvas.getContext("webgl2",{alpha:false,antialias:true,depth:true,powerPreference:"low-power"});
  if(!context)throw Error("WebGL2 unavailable in this browser or device.");
  try{this.renderer=new THREE.WebGLRenderer({canvas,context,alpha:false,antialias:true});}catch(e){try{context.getExtension("WEBGL_lose_context")?.loseContext();}catch{}throw e;}
  this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.NoToneMapping;this.renderer.setClearColor(0,1);
  this.camera.near=.1;this.camera.far=50;this.camera.aspect=4/3;canvas.addEventListener("webglcontextlost",this.lost);
 }
 async load(){
  if(this.data)return;if(this.disposed||this.failed)throw Error("Renderer unavailable");
  const grid=async()=>{
   if(this.mode==="planes")return undefined;
   const response=await fetch(this.assets.raw,{signal:this.abort.signal});
   if(!response.ok)throw Error("Ballroom depth grid could not be loaded.");
   const length=response.headers.get("content-length");if(length!==null&&!response.headers.get("content-encoding")&&Number(length)!==recipe.width*recipe.height*2)throw Error("Ballroom depth grid byte size mismatch");
   return decodeBallroomDepth(await response.arrayBuffer());
  };
  const [image,depth]=await Promise.all([loadImage(this.abort.signal,this.assets.source),grid()]);
  if(this.disposed||this.failed)throw Error("Renderer unavailable");
  const data=buildBallroomGeometry(this.mode,depth),texture=new THREE.Texture(image);
  texture.colorSpace=THREE.SRGBColorSpace;texture.needsUpdate=true;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;this.texture=texture;
  for(const p of data.parts){
   const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(p.positions,3));geo.setAttribute("uv",new THREE.BufferAttribute(p.uv,2));geo.setIndex(new THREE.BufferAttribute(p.indices,1));geo.computeBoundingSphere();
   const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));this.meshes.push(mesh);this.scene.add(mesh);
  }
  this.data=data;
 }
 resize(width:number,height:number,pixelRatio=1,quality:SpatialQuality="reference"){
  if(this.disposed||this.failed)return;const target=spatialBufferTarget(width,height,pixelRatio,quality);if(!target)return;
  this.budget.resize(target,(w,h)=>this.renderer.setDrawingBufferSize(w,h,1));this.camera.aspect=target.aspect;
 }
 renderAt(seconds:number,reducedMotion=false):BallroomDiagnostics{
  if(!this.data||this.disposed||this.failed)throw Error("Ballroom renderer not ready");
  if(this.renderer.getContext().isContextLost())throw Error("WebGL context lost");
  const time=Math.max(0,Math.min(multiplaneProgram.duration,Number.isFinite(seconds)?seconds:0)),pose=reducedMotion?neutralWorldPose:sampleWorldCamera(multiplaneProgram,time);
  if(this.previous&&!this.budget.needsRender(pose,false))return {...this.previous,time,frameReused:true};
  this.camera.position.set(...pose.position);this.camera.quaternion.set(...pose.orientation);
  this.camera.fov=2*Math.atan(Math.tan(horizontalFovRadians(pose.focalLengthMm,pose.sensorWidthMm)/2)/this.camera.aspect)*180/Math.PI;
  this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld(true);this.renderer.render(this.scene,this.camera);this.budget.painted(pose,false);
  const near=new THREE.Vector3(0,0,recipe.cameraZ-2.4).project(this.camera),far=new THREE.Vector3(0,0,recipe.cameraZ-7.2).project(this.camera),data=this.data;
  return this.previous={time,cameraX:pose.position[0],relativeProjectionX:near.x-far.x,renderCount:this.budget.renderCount,bufferAllocations:this.budget.bufferAllocations,frameReused:false,
   textures:this.renderer.info.memory.textures,geometries:this.renderer.info.memory.geometries,drawCalls:this.renderer.info.render.calls,bufferWidth:this.canvas.width,bufferHeight:this.canvas.height,
   vertices:data.vertices,triangles:data.triangles,omittedTriangles:data.omittedTriangles,possibleTriangles:data.possibleTriangles,surfaces:data.parts.length};
 }
 dispose():DisposalDiagnostics{
  if(this.disposed)return this.disposal;this.disposed=true;this.previous=null;this.abort.abort();this.canvas.removeEventListener("webglcontextlost",this.lost);
  for(const mesh of this.meshes){this.scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}this.meshes.length=0;this.texture?.dispose();this.texture=null;this.data=null;
  this.disposal={textures:this.renderer.info.memory.textures,geometries:this.renderer.info.memory.geometries};this.renderer.dispose();try{this.renderer.forceContextLoss();}catch{}
  return this.disposal;
 }
}
