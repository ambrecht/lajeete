import {worldCameraSchema,type WorldPose} from "../domain/camera";

export const spatialAssets={
  original:"/demo/images/09-chair.jpg",
  background:"/demo/spatial/chair-background-padded.png",
  foreground:"/demo/spatial/chair-foreground.png",
  mask:"/demo/spatial/chair-mask.png",
} as const;
export type SpatialLayerAssets=Pick<typeof spatialAssets,"background"|"foreground">|{background:string;foreground:string};
export const spatialCalibration=Object.freeze({
  sourceWidth:960,sourceHeight:720,backgroundWidth:1088,backgroundHeight:848,paddingPx:64,
  calibrationFocalLengthMm:50,previewFocalLengthMm:54,sensorWidthMm:36,
  cameraZ:5,backgroundZ:0,foregroundZ:1.8,maxTruckMeters:.12
});
const c=spatialCalibration;
/** Scene distances are authored illustrative meters, not recovered real geometry. */
export const neutralWorldPose:WorldPose={position:[0,0,c.cameraZ],orientation:[0,0,0,1],focalLengthMm:c.previewFocalLengthMm,sensorWidthMm:c.sensorWidthMm,focusDistanceM:c.cameraZ};
const pose=(x:number):WorldPose=>({...neutralWorldPose,position:[x,0,c.cameraZ]});
export const multiplaneProgram=worldCameraSchema.parse({
  schemaVersion:1,space:"world-3d",duration:7,
  keyframes:[
    {time:0,pose:pose(0),easing:"smooth"},
    {time:1.75,pose:pose(-c.maxTruckMeters),easing:"smooth"},
    {time:3.5,pose:pose(0),easing:"smooth"},
    {time:5.25,pose:pose(c.maxTruckMeters),easing:"smooth"},
    {time:7,pose:pose(0),easing:"linear"},
  ]
});
export const matchedReferenceScale=c.previewFocalLengthMm/c.calibrationFocalLengthMm;
/** Plane dimensions ensure both unpadded source layers align in the original calibration camera. */
export function calibratedPlaneSize(z:number,pixelWidth:number,pixelHeight:number){
  const distance=c.cameraZ-z;
  if(!Number.isFinite(distance)||distance<=0||pixelWidth<=0||pixelHeight<=0)throw new RangeError("Invalid plane calibration");
  const widthAtSource=distance*c.sensorWidthMm/c.calibrationFocalLengthMm;
  return {width:widthAtSource*pixelWidth/c.sourceWidth,height:widthAtSource*pixelHeight/c.sourceWidth};
}
