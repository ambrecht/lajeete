import type {SpatialQuality} from "../engine/spatial-budget";
/** Renderer-specific capabilities are explicit; ordinary photo timeline imports no GPU engine. */
export interface RendererCapabilities {
  kind:"photograph"|"multiplane"|"depth-projection";
  requiresWebGL2:boolean;
  spatialParallax:boolean;
  depthReconstruction:boolean;
  focusSimulation:boolean;
}
export interface RendererDiagnostics {
  time:number;
  cameraX:number;
  relativeProjectionX:number;
  textures:number;
  geometries:number;
  drawCalls:number;
  bufferWidth:number;
  bufferHeight:number;
  renderCount:number;
  bufferAllocations:number;
  frameReused:boolean;
}
export interface DisposalDiagnostics {textures:number;geometries:number}
export interface SceneRenderer {
  readonly capabilities:RendererCapabilities;
  load():Promise<void>;
  renderAt(seconds:number,reducedMotion?:boolean):RendererDiagnostics;
  resize(width:number,height:number,pixelRatio?:number,quality?:SpatialQuality):void;
  dispose():DisposalDiagnostics;
}
