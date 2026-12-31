import * as THREE from "three";
import {PackedSplats,SparkRenderer,SplatMesh,SplatFileType} from "@sparkjsdev/spark";
import {ballroomGaussianRecipe as recipe} from "../domain/gaussian-recipe";
import {inspectGaussianPly} from "../engine/gaussian-ply";
import {horizontalFovRadians,sampleWorldCamera} from "../engine/camera";
import {multiplaneProgram,neutralWorldPose} from "../engine/spatial-demo";
import {spatialBufferTarget,SpatialRenderBudget,type SpatialQuality} from "../engine/spatial-budget";
export interface GaussianDiagnostics {time:number;cameraX:number;decodedSplats:number;activeSplats:number;drawCalls:number;triangles:number;textures:number;geometries:number;bufferWidth:number;bufferHeight:number;renderCount:number;bufferAllocations:number;frameReused:boolean}
export interface GaussianDisposal {textures:number;geometries:number;contextReleaseRequested:boolean}
const toVertical=(radians:number,aspect:number)=>2*Math.atan(Math.tan(radians/2)/aspect)*180/Math.PI;
/** Actual Spark 2.5 / Three r188 adapter; synchronous camera program, serialized
 * asynchronous Spark sorting. It owns no playback clock or network provider. */
export class GaussianRenderer {
  private readonly renderer:THREE.WebGLRenderer;
  private readonly spark:SparkRenderer;
  private readonly scene=new THREE.Scene();
  private readonly camera=new THREE.PerspectiveCamera();
  private readonly budget=new SpatialRenderBudget();
  private mesh:SplatMesh|null=null;
  private loaded=false;private disposed=false;private failed=false;private busy=false;
  private previous:GaussianDiagnostics|null=null;
  private disposal:GaussianDisposal={textures:0,geometries:0,contextReleaseRequested:false};
  private lost=(event:Event)=>{event.preventDefault();if(!this.disposed){this.failed=true;this.onFailure("WebGL context lost. Original photograph retained; reactivate to retry.");}};
  constructor(private readonly canvas:HTMLCanvasElement,private readonly onFailure:(reason:string)=>void){
    const context=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:true,powerPreference:"low-power"});
    if(!context)throw new Error("WebGL2 unavailable in this browser or device.");
    let renderer:THREE.WebGLRenderer|null=null;
    try{
      renderer=new THREE.WebGLRenderer({canvas,context,alpha:false,antialias:false});this.renderer=renderer;
      renderer.setClearColor(0,1);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;
      renderer.debug.onShaderError=()=>{throw new Error("Spark shader compilation failed.");};
      this.spark=new SparkRenderer({renderer,autoUpdate:false,enableLod:false,enableDriveLod:false,enableLodFetching:false,sortRadial:false,sortPrecision:32,minSortIntervalMs:0,maxPixelRadius:recipe.maxSplatPixelRadius});
      this.scene.add(this.spark);this.camera.near=.1;this.camera.far=30;this.camera.aspect=4/3;
      canvas.addEventListener("webglcontextlost",this.lost);
    }catch(error){renderer?.dispose();try{context.getExtension("WEBGL_lose_context")?.loseContext();}catch{}throw error;}
  }
  async load(bytes:Uint8Array,expectedCount?:number){
    if(this.disposed||this.failed)throw new Error("Gaussian renderer unavailable");
    if(this.loaded)return;
    const info=inspectGaussianPly(bytes);if(expectedCount!==undefined&&info.count!==expectedCount)throw new Error("Authored ballroom PLY metadata mismatch.");
    // Spark decode is a bounded local worker task, not a model API. If owner
    // releases during decode, wait for that task then dispose its CPU data.
    const packed=new PackedSplats({fileBytes:bytes.slice(),fileType:SplatFileType.PLY,maxSplats:info.count,lod:false});
    let handedOff=false;
    try{await packed.initialized;if(this.disposed||this.failed)throw new Error("Gaussian load cancelled");
      if(packed.numSplats!==info.count)throw new Error("Spark decoded an unexpected number of splats.");
      this.mesh=new SplatMesh({packedSplats:packed,editable:false,raycastable:false,enableLod:false,lod:false});handedOff=true;
      await this.mesh.initialized;if(this.disposed||this.failed)throw new Error("Gaussian load cancelled");
      this.scene.add(this.mesh);this.loaded=true;
    }catch(error){if(this.mesh){this.mesh.dispose();this.mesh=null;}else if(!handedOff)packed.dispose();throw error;}
  }
  resize(width:number,height:number,pixelRatio=1,quality:SpatialQuality="reference"){
    if(this.disposed||this.failed)return;
    const target=spatialBufferTarget(width,height,pixelRatio,quality);if(!target)return;
    this.budget.resize(target,(w,h)=>this.renderer.setDrawingBufferSize(w,h,1));
    this.camera.aspect=target.aspect;this.spark.renderSize.set(target.width,target.height);
  }
  async renderAt(seconds:number,reducedMotion=false):Promise<GaussianDiagnostics>{
    if(!this.loaded||this.disposed||this.failed||!this.mesh)throw new Error("Gaussian renderer not ready");
    if(this.busy)throw new Error("Gaussian render requests must be serialized");
    if(this.renderer.getContext().isContextLost())throw new Error("WebGL context lost");
    const time=Math.max(0,Math.min(multiplaneProgram.duration,Number.isFinite(seconds)?seconds:0));
    const pose=reducedMotion?neutralWorldPose:sampleWorldCamera(multiplaneProgram,time);
    if(this.previous&&!this.budget.needsRender(pose))return {...this.previous,time,frameReused:true};
    this.busy=true;
    try{
      this.camera.position.set(...pose.position);this.camera.quaternion.set(...pose.orientation);
      this.camera.fov=toVertical(horizontalFovRadians(pose.focalLengthMm,pose.sensorWidthMm),this.camera.aspect);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld(true);
      // Await Spark accumulation/readback/sort before displaying this exact pose.
      await this.spark.update({scene:this.scene,camera:this.camera});
      if(this.disposed||this.failed||this.renderer.getContext().isContextLost())throw new Error("Gaussian rendering cancelled or context lost");
      this.renderer.render(this.scene,this.camera);
      if(!this.mesh||this.spark.activeSplats<=0||this.renderer.info.render.calls<=0)throw new Error("Spark produced no visible splat draw.");
      this.budget.painted(pose);
      return this.previous={time,cameraX:pose.position[0],decodedSplats:this.mesh.numSplats,activeSplats:this.spark.activeSplats,drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,textures:this.renderer.info.memory.textures,geometries:this.renderer.info.memory.geometries,bufferWidth:this.canvas.width,bufferHeight:this.canvas.height,renderCount:this.budget.renderCount,bufferAllocations:this.budget.bufferAllocations,frameReused:false};
    }finally{this.busy=false;}
  }
  dispose():GaussianDisposal{
    if(this.disposed)return this.disposal;
    this.disposed=true;this.previous=null;this.canvas.removeEventListener("webglcontextlost",this.lost);
    if(this.mesh){this.scene.remove(this.mesh);this.mesh.dispose();this.mesh=null;}
    this.scene.remove(this.spark);this.spark.dispose();
    const textures=this.renderer.info.memory.textures,geometries=this.renderer.info.memory.geometries;
    this.renderer.dispose();let contextReleaseRequested=false;
    try{const ext=this.renderer.getContext().getExtension("WEBGL_lose_context");if(ext){ext.loseContext();contextReleaseRequested=true;}}catch{}
    return this.disposal={textures,geometries,contextReleaseRequested};
  }
}
