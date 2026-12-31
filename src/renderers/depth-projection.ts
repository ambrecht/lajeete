import * as THREE from "three";
import {spatialBufferTarget,SpatialRenderBudget,type SpatialQuality} from "../engine/spatial-budget";
import {horizontalFovRadians,sampleWorldCamera} from "../engine/camera";
import {calibratedPlaneSize,multiplaneProgram,neutralWorldPose,spatialCalibration,spatialAssets} from "../engine/spatial-demo";
import {authoredDepthRecipe as recipe} from "../domain/depth-recipe";
import {buildDepthMesh,decodeAuthoredDepth,type DepthMeshData} from "../engine/depth-mesh";
import type {WorldCamera} from "../domain/camera";
import type {SceneRenderer,RendererDiagnostics,DisposalDiagnostics,RendererCapabilities} from "./contracts";

const c=spatialCalibration,degrees=180/Math.PI;
const horizontalToVertical=(radians:number,aspect:number)=>2*Math.atan(Math.tan(radians/2)/aspect)*degrees;
export interface DepthDiagnostics extends RendererDiagnostics{
  vertices:number;triangles:number;omittedTriangles:number;possibleTriangles:number;
  minMm:number;maxMm:number;fillEnabled:boolean;
}
interface DepthAssets{original:string;depth:string;fill:string}
const defaultAssets:DepthAssets={original:spatialAssets.original,depth:recipe.raw,fill:spatialAssets.background};

function decodeImage(src:string,signal:AbortSignal):Promise<HTMLImageElement>{
  return new Promise((resolve,reject)=>{
    const image=new Image();
    const clean=()=>{image.onload=null;image.onerror=null;signal.removeEventListener("abort",cancel);};
    const cancel=()=>{clean();image.src="";reject(new DOMException("Renderer load aborted","AbortError"));};
    if(signal.aborted){cancel();return;}
    signal.addEventListener("abort",cancel,{once:true});
    image.onload=()=>{clean();if(image.naturalWidth<=0||image.naturalHeight<=0)reject(new Error("Empty depth texture"));else resolve(image);};
    image.onerror=()=>{clean();reject(new Error("Depth texture could not be decoded"));};
    image.src=src;
  });
}

/** Genuine authored depth projection; neither model inference nor recovered geometry. */
export class DepthProjectionRenderer implements SceneRenderer{
  readonly capabilities:RendererCapabilities=Object.freeze({kind:"depth-projection",requiresWebGL2:true,spatialParallax:true,depthReconstruction:false,focusSimulation:false});
  private readonly renderer:THREE.WebGLRenderer;
  private readonly scene=new THREE.Scene();
  private readonly camera=new THREE.PerspectiveCamera();
  private readonly budget=new SpatialRenderBudget();
  private previous:DepthDiagnostics|null=null;
  private readonly abort=new AbortController();
  private readonly textures:THREE.Texture[]=[];
  private readonly meshes:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>[]=[];
  private fillMesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>|null=null;
  private data:DepthMeshData|null=null;
  private loaded=false;private disposed=false;private failed=false;private fillEnabled=true;
  private disposal:DisposalDiagnostics={textures:0,geometries:0};
  private readonly lost=(event:Event)=>{
    event.preventDefault();if(this.disposed)return;
    this.failed=true;this.onFailure("WebGL context lost. Static photograph retained; reactivate to retry.");
  };
  constructor(private readonly canvas:HTMLCanvasElement,
              private readonly onFailure:(reason:string)=>void,
              private readonly assets:DepthAssets=defaultAssets,
              private readonly program:WorldCamera=multiplaneProgram){
    const context=canvas.getContext("webgl2",{alpha:false,antialias:true,depth:true,powerPreference:"low-power"});
    if(!context)throw new Error("WebGL2 unavailable in this browser or device.");
    try{this.renderer=new THREE.WebGLRenderer({canvas,context,alpha:false,antialias:true});}
    catch(error){try{context.getExtension("WEBGL_lose_context")?.loseContext();}catch{}throw error;}
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.NoToneMapping;this.renderer.setClearColor(0,1);
    this.camera.near=.1;this.camera.far=50;this.camera.aspect=c.sourceWidth/c.sourceHeight;
    canvas.addEventListener("webglcontextlost",this.lost);
  }
  async load(){
    if(this.loaded)return;if(this.disposed||this.failed)throw new Error("Renderer unavailable");
    const texture=async(src:string,width:number,height:number)=>{
      const image=await decodeImage(src,this.abort.signal);
      if(this.disposed||this.abort.signal.aborted)throw new DOMException("Renderer disposed","AbortError");
      if(image.naturalWidth!==width||image.naturalHeight!==height)throw new Error("Depth texture dimensions do not match calibration.");
      const t=new THREE.Texture(image);t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;
      t.minFilter=THREE.LinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;this.textures.push(t);return t;
    };
    const grid=async()=>{
      const response=await fetch(this.assets.depth,{signal:this.abort.signal});
      if(!response.ok)throw new Error("Authored depth grid could not be loaded.");
      const length=response.headers.get("content-length");
      if(length!==null&&!response.headers.get("content-encoding")&&Number(length)!==recipe.gridWidth*recipe.gridHeight*2)throw new Error("Authored depth grid byte size mismatch");
      const bytes=await response.arrayBuffer();
      return buildDepthMesh(decodeAuthoredDepth(bytes));
    };
    const [original,fill,data]=await Promise.all([
      texture(this.assets.original,c.sourceWidth,c.sourceHeight),texture(this.assets.fill,c.backgroundWidth,c.backgroundHeight),grid()
    ]);
    if(this.disposed||this.failed)throw new Error("Renderer unavailable");
    this.data=data;
    // Optional authored background plate is slightly behind all positive-depth mesh
    // surfaces. It is explicitly synthetic fill, never an inferred hidden surface.
    const fillZ=-.025,fillSize=calibratedPlaneSize(fillZ,c.backgroundWidth,c.backgroundHeight);
    const fillMaterial=new THREE.MeshBasicMaterial({map:fill,toneMapped:false});
    this.fillMesh=new THREE.Mesh(new THREE.PlaneGeometry(fillSize.width,fillSize.height),fillMaterial);
    this.fillMesh.position.z=fillZ;this.fillMesh.visible=this.fillEnabled;this.fillMesh.renderOrder=0;
    this.meshes.push(this.fillMesh);this.scene.add(this.fillMesh);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.BufferAttribute(data.positions,3));
    geometry.setAttribute("uv",new THREE.BufferAttribute(data.uv,2));
    geometry.setIndex(new THREE.BufferAttribute(data.indices,1));geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:original,toneMapped:false}));
    mesh.renderOrder=1;this.meshes.push(mesh);this.scene.add(mesh);this.loaded=true;
  }
  setFill(enabled:boolean){this.fillEnabled=enabled;if(this.fillMesh)this.fillMesh.visible=enabled;}
  resize(width:number,height:number,pixelRatio=1,quality:SpatialQuality="reference"){
    if(this.disposed||this.failed)return;
    const target=spatialBufferTarget(width,height,pixelRatio,quality);if(!target)return;
    // setDrawingBufferSize writes once; repeated same-size observer callbacks
    // must not clear the canvas or allocate an identical framebuffer.
    this.budget.resize(target,(w,h)=>this.renderer.setDrawingBufferSize(w,h,1));
    this.camera.aspect=target.aspect;
  }
  renderAt(seconds:number,reducedMotion=false):DepthDiagnostics{
    if(!this.loaded||this.disposed||this.failed||!this.data)throw new Error("Depth renderer not ready");
    if(this.renderer.getContext().isContextLost())throw new Error("WebGL context lost");
    const time=Math.max(0,Math.min(this.program.duration,Number.isFinite(seconds)?seconds:0));
    const pose=reducedMotion?neutralWorldPose:sampleWorldCamera(this.program,time);
    if(this.previous&&!this.budget.needsRender(pose,this.fillEnabled))return {...this.previous,time,frameReused:true};
    this.camera.position.set(...pose.position);this.camera.quaternion.set(...pose.orientation);
    this.camera.fov=horizontalToVertical(horizontalFovRadians(pose.focalLengthMm,pose.sensorWidthMm),this.camera.aspect);
    this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld(true);
    this.renderer.render(this.scene,this.camera);
    this.budget.painted(pose,this.fillEnabled);
    const near=new THREE.Vector3(0,0,c.foregroundZ).project(this.camera),far=new THREE.Vector3(0,0,c.backgroundZ).project(this.camera);
    const d=this.data;
    return this.previous={time,cameraX:pose.position[0],relativeProjectionX:near.x-far.x,
      renderCount:this.budget.renderCount,bufferAllocations:this.budget.bufferAllocations,frameReused:false,
      textures:this.renderer.info.memory.textures,geometries:this.renderer.info.memory.geometries,drawCalls:this.renderer.info.render.calls,
      bufferWidth:this.canvas.width,bufferHeight:this.canvas.height,vertices:d.vertices,triangles:d.triangles,
      omittedTriangles:d.omittedTriangles,possibleTriangles:d.possibleTriangles,minMm:d.minMm,maxMm:d.maxMm,fillEnabled:this.fillEnabled};
  }
  dispose():DisposalDiagnostics{
    if(this.disposed)return this.disposal;
    this.disposed=true;this.previous=null;this.abort.abort();this.canvas.removeEventListener("webglcontextlost",this.lost);
    for(const mesh of this.meshes){this.scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}
    for(const texture of this.textures)texture.dispose();
    this.meshes.length=0;this.textures.length=0;this.data=null;this.fillMesh=null;
    this.disposal={textures:this.renderer.info.memory.textures,geometries:this.renderer.info.memory.geometries};
    this.renderer.dispose();try{this.renderer.forceContextLoss();}catch{}
    return this.disposal;
  }
}
