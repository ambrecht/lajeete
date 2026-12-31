import * as THREE from "three";
import {studioSpatialCalibration as c,studioSpatialRecipeSchema,type StudioSpatialRecipe} from "../domain/studio-spatial";
import {buildStudioPlanes,type StudioPlaneData} from "../engine/studio-planes";
import {horizontalFovRadians,sampleWorldCamera} from "../engine/camera";
import type {DisposalDiagnostics} from "./contracts";
export type StudioSpatialDiagnostics={cameraX:number;drawCalls:number;geometries:number;textures:number;renderCount:number;triangles:number;relativeProjectionX:number};
const width=960,height=720;
/** Genuine local photo scene from one authored rectangle and disjoint far
 * background strips. No inferred fill, no uploaded media, fixed world camera. */
export class StudioPlanesRenderer{
 readonly canvas:HTMLCanvasElement;
 private renderer:THREE.WebGLRenderer;
 private scene=new THREE.Scene();
 private camera=new THREE.PerspectiveCamera();
 private texture:THREE.Texture;
 private meshes:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>[]=[];
 private readonly recipe:StudioSpatialRecipe;
 private disposed=false;private failed=false;
 private lastX:number|undefined;private previous:StudioSpatialDiagnostics|null=null;private count=0;
 private disposal:DisposalDiagnostics={textures:0,geometries:0};
 private readonly lost=(e:Event)=>{e.preventDefault();if(!this.disposed){this.failed=true;this.onFailure("WebGL context lost; original photograph retained.");}};
 constructor(image:HTMLImageElement,recipe:StudioSpatialRecipe,private readonly onFailure:(message:string)=>void){
  this.recipe=studioSpatialRecipeSchema.parse(recipe);const aspect=image.naturalWidth/image.naturalHeight;if(!Number.isFinite(aspect)||aspect<=0)throw Error("Local source photograph unavailable.");
  const canvas=document.createElement("canvas");this.canvas=canvas;canvas.width=width;canvas.height=height;
  const context=canvas.getContext("webgl2",{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:true,powerPreference:"low-power"});
  if(!context)throw Error("WebGL2 unavailable in this browser or device.");
  try{this.renderer=new THREE.WebGLRenderer({canvas,context,alpha:false,antialias:true,preserveDrawingBuffer:true});}catch(e){try{context.getExtension("WEBGL_lose_context")?.loseContext();}catch{}throw e;}
  if(image.naturalWidth>this.renderer.capabilities.maxTextureSize||image.naturalHeight>this.renderer.capabilities.maxTextureSize){this.renderer.dispose();try{this.renderer.forceContextLoss();}catch{}throw Error("Original photo exceeds this GPU texture size; original photograph retained.");}
  this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.NoToneMapping;this.renderer.setClearColor(0,1);
  this.renderer.setSize(width,height,false);
  const dw=Math.min(width,height*aspect),dh=Math.min(height,width/aspect);this.renderer.setViewport((width-dw)/2,(height-dh)/2,dw,dh);
  this.camera.near=.1;this.camera.far=50;this.camera.aspect=aspect;
  this.camera.fov=2*Math.atan(Math.tan(horizontalFovRadians(c.previewFocalLengthMm,c.sensorWidthMm)/2)/aspect)*180/Math.PI;this.camera.updateProjectionMatrix();
  this.texture=new THREE.Texture(image);this.texture.colorSpace=THREE.SRGBColorSpace;this.texture.needsUpdate=true;this.texture.minFilter=THREE.LinearFilter;this.texture.magFilter=THREE.LinearFilter;this.texture.generateMipmaps=false;
  try{
   const data=buildStudioPlanes(this.recipe,aspect);
   const add=(p:StudioPlaneData)=>{
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(p.positions,3));g.setAttribute("uv",new THREE.BufferAttribute(p.uv,2));g.setIndex(new THREE.BufferAttribute(p.indices,1));g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:this.texture,toneMapped:false}));this.meshes.push(mesh);this.scene.add(mesh);
   };add(data.background);add(data.foreground);
   canvas.addEventListener("webglcontextlost",this.lost);
  }catch(e){this.dispose();throw e;}
 }
 renderAt(time:number):StudioSpatialDiagnostics{
  if(this.disposed||this.failed||this.renderer.getContext().isContextLost())throw Error("Local spatial renderer unavailable.");
  const pose=sampleWorldCamera(this.recipe.camera,time),x=pose.position[0];if(this.previous&&x===this.lastX)return this.previous;
  this.camera.position.set(...pose.position);this.camera.quaternion.set(...pose.orientation);this.camera.updateMatrixWorld(true);
  this.renderer.render(this.scene,this.camera);this.lastX=x;this.count++;
  const near=new THREE.Vector3(0,0,c.cameraZ-this.recipe.nearM).project(this.camera),far=new THREE.Vector3(0,0,c.cameraZ-this.recipe.farM).project(this.camera);
  return this.previous={cameraX:x,drawCalls:this.renderer.info.render.calls,geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,renderCount:this.count,triangles:this.renderer.info.render.triangles,relativeProjectionX:near.x-far.x};
 }
 dispose():DisposalDiagnostics{
  if(this.disposed)return this.disposal;this.disposed=true;this.canvas.removeEventListener("webglcontextlost",this.lost);
  for(const mesh of this.meshes){this.scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}this.meshes.length=0;this.texture.dispose();this.disposal={textures:this.renderer.info.memory.textures,geometries:this.renderer.info.memory.geometries};
  this.renderer.dispose();try{this.renderer.forceContextLoss();}catch{}return this.disposal;
 }
}
