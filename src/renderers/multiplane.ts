import * as THREE from "three";
import {spatialBufferTarget,SpatialRenderBudget,type SpatialQuality} from "../engine/spatial-budget";
import {horizontalFovRadians,sampleWorldCamera} from "../engine/camera";
import {calibratedPlaneSize,multiplaneProgram,neutralWorldPose,spatialCalibration,spatialAssets,type SpatialLayerAssets} from "../engine/spatial-demo";
import type {WorldCamera} from "../domain/camera";
import type {SceneRenderer,RendererDiagnostics,DisposalDiagnostics,RendererCapabilities} from "./contracts";

const c=spatialCalibration;
const degrees=180/Math.PI;
const horizontalToVertical=(radians:number,aspect:number)=>2*Math.atan(Math.tan(radians/2)/aspect)*degrees;

function decodeImage(src:string,signal:AbortSignal):Promise<HTMLImageElement>{
  return new Promise((resolve,reject)=>{
    const image=new Image();
    const clean=()=>{image.onload=null;image.onerror=null;signal.removeEventListener("abort",cancel);};
    const cancel=()=>{clean();image.src="";reject(new DOMException("Renderer load aborted","AbortError"));};
    if(signal.aborted){cancel();return;}
    signal.addEventListener("abort",cancel,{once:true});
    image.onload=()=>{clean();if(image.naturalWidth<=0||image.naturalHeight<=0)reject(new Error("Empty layer asset"));else resolve(image);};
    image.onerror=()=>{clean();reject(new Error("Prepared layer could not be decoded"));};
    image.src=src;
  });
}

/** Genuine two-plane perspective rendering. Authored layer spacing, not estimated 3D geometry. */
export class MultiplaneRenderer implements SceneRenderer{
  readonly capabilities:RendererCapabilities=Object.freeze({kind:"multiplane",requiresWebGL2:true,spatialParallax:true,depthReconstruction:false,focusSimulation:false});
  private readonly renderer:THREE.WebGLRenderer;
  private readonly scene=new THREE.Scene();
  private readonly camera=new THREE.PerspectiveCamera();
  private readonly budget=new SpatialRenderBudget();
  private previous:RendererDiagnostics|null=null;
  private readonly abort=new AbortController();
  private readonly textures:THREE.Texture[]=[];
  private readonly meshes:THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>[]=[];
  private loaded=false;
  private disposed=false;
  private failed=false;
  private disposal:DisposalDiagnostics={textures:0,geometries:0};
  private readonly lost=(event:Event)=>{
    event.preventDefault();
    if(this.disposed)return;
    this.failed=true;this.onFailure("WebGL context lost. Static photograph retained; reactivate to retry.");
  };
  constructor(private readonly canvas:HTMLCanvasElement,
              private readonly onFailure:(reason:string)=>void,
              private readonly assets:SpatialLayerAssets=spatialAssets,
              private readonly program:WorldCamera=multiplaneProgram){
    // Probe and use the exact same context. No extra orphan context is created.
    const context=canvas.getContext("webgl2",{alpha:false,antialias:true,depth:true,powerPreference:"low-power"});
    if(!context)throw new Error("WebGL2 unavailable in this browser or device.");
    try{this.renderer=new THREE.WebGLRenderer({canvas,context,alpha:false,antialias:true});}
    catch(error){try{context.getExtension("WEBGL_lose_context")?.loseContext();}catch{}throw error;}
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.NoToneMapping;
    this.renderer.setClearColor(0x000000,1);
    this.camera.near=.1;this.camera.far=50;this.camera.aspect=c.sourceWidth/c.sourceHeight;
    canvas.addEventListener("webglcontextlost",this.lost);
  }
  async load(){
    if(this.loaded)return;
    if(this.disposed||this.failed)throw new Error("Renderer unavailable");
    const texture=async(src:string,width:number,height:number)=>{
      const image=await decodeImage(src,this.abort.signal);
      if(this.disposed||this.abort.signal.aborted)throw new DOMException("Renderer disposed","AbortError");
      if(image.naturalWidth!==width||image.naturalHeight!==height)throw new Error("Prepared layer dimensions do not match calibration.");
      const t=new THREE.Texture(image);
      t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;
      t.minFilter=THREE.LinearFilter;t.magFilter=THREE.LinearFilter;
      t.generateMipmaps=false;
      this.textures.push(t);
      return t;
    };
    const [background,foreground]=await Promise.all([
      texture(this.assets.background,c.backgroundWidth,c.backgroundHeight),
      texture(this.assets.foreground,c.sourceWidth,c.sourceHeight)
    ]);
    if(this.disposed||this.failed)throw new Error("Renderer unavailable");
    const add=(map:THREE.Texture,z:number,width:number,height:number,transparent:boolean)=>{
      const size=calibratedPlaneSize(z,width,height);
      const geometry=new THREE.PlaneGeometry(size.width,size.height);
      const material=new THREE.MeshBasicMaterial({map,transparent,alphaTest:transparent ? 0.005 : 0,depthWrite:!transparent,toneMapped:false});
      const mesh=new THREE.Mesh(geometry,material);
      mesh.position.z=z;mesh.renderOrder=transparent?1:0;
      this.meshes.push(mesh);this.scene.add(mesh);
    };
    add(background,c.backgroundZ,c.backgroundWidth,c.backgroundHeight,false);
    add(foreground,c.foregroundZ,c.sourceWidth,c.sourceHeight,true);
    this.loaded=true;
  }
  resize(width:number,height:number,pixelRatio=1,quality:SpatialQuality="reference"){
    if(this.disposed||this.failed)return;
    const target=spatialBufferTarget(width,height,pixelRatio,quality);if(!target)return;
    // setDrawingBufferSize writes once; repeated same-size observer callbacks
    // must not clear the canvas or allocate an identical framebuffer.
    this.budget.resize(target,(w,h)=>this.renderer.setDrawingBufferSize(w,h,1));
    this.camera.aspect=target.aspect;
  }
  renderAt(seconds:number,reducedMotion=false):RendererDiagnostics{
    if(!this.loaded||this.disposed||this.failed)throw new Error("Renderer not ready");
    const context=this.renderer.getContext();
    if(context.isContextLost())throw new Error("WebGL context lost");
    const time=Math.max(0,Math.min(this.program.duration,Number.isFinite(seconds)?seconds:0));
    const pose=reducedMotion?neutralWorldPose:sampleWorldCamera(this.program,time);
    if(this.previous&&!this.budget.needsRender(pose))return {...this.previous,time,frameReused:true};
    this.camera.position.set(...pose.position);
    this.camera.quaternion.set(...pose.orientation);
    this.camera.fov=horizontalToVertical(horizontalFovRadians(pose.focalLengthMm,pose.sensorWidthMm),this.camera.aspect);
    this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld(true);
    this.renderer.render(this.scene,this.camera);
    this.budget.painted(pose);
    const near=new THREE.Vector3(0,0,c.foregroundZ).project(this.camera);
    const far=new THREE.Vector3(0,0,c.backgroundZ).project(this.camera);
    return this.previous={time,cameraX:pose.position[0],relativeProjectionX:near.x-far.x,
      renderCount:this.budget.renderCount,bufferAllocations:this.budget.bufferAllocations,frameReused:false,
      textures:this.renderer.info.memory.textures,geometries:this.renderer.info.memory.geometries,drawCalls:this.renderer.info.render.calls,
      bufferWidth:this.canvas.width,bufferHeight:this.canvas.height};
  }
  dispose():DisposalDiagnostics{
    if(this.disposed)return this.disposal;
    this.disposed=true;this.previous=null;this.abort.abort();this.canvas.removeEventListener("webglcontextlost",this.lost);
    for(const mesh of this.meshes){this.scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}
    for(const texture of this.textures)texture.dispose();
    this.meshes.length=0;this.textures.length=0;
    this.disposal={textures:this.renderer.info.memory.textures,geometries:this.renderer.info.memory.geometries};
    this.renderer.dispose();
    // The owner always creates a fresh canvas before retrying.
    try{this.renderer.forceContextLoss();}catch{/* context already unavailable */}
    return this.disposal;
  }
}
