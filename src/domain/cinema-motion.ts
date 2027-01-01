import {worldCameraSchema,type ImageCamera,type ImagePose} from "./camera";
import {imageProgramFromPoses,legacyImageCamera} from "../engine/camera";
import {neutralWorldPose} from "../engine/spatial-demo";
import {chairRecipeV1} from "./spatial-recipe";
import type {Asset} from "./project";

/** Original authored photographic camera plan; image-plane crops are not
 * reconstructed geometry. Exact original cut/dissolve and speech timing remain. */
const pose=(scale:number,centerX=.5,centerY=.5):ImagePose=>({scale,centerX,centerY});
const motion=(from:ImagePose,to:ImagePose):ImageCamera=>imageProgramFromPoses(from,to,7,"smooth");
export const cinemaMotionVersion="photographic-motion-v2" as const;
export const originalCinemaMotionVersion="photographic-motion-v1" as const;
export const originalCinemaMotion:Readonly<Record<string,ImageCamera>>=Object.freeze({
 ballroom:legacyImageCamera(1,1.07,7)
});
export const cinemaMotion:Readonly<Record<string,ImageCamera>>=Object.freeze({
 station:motion(pose(1.17,.455),pose(1.17,.545)), // opening horizontal travel
 corridor:motion(pose(1.01),pose(1.28,.52,.5)), // approach distant light
 ballroom:motion(pose(1.21,.445),pose(1.21,.555)), // traverse the empty room
 room:motion(pose(1.26,.54,.53),pose(1.01)), // withdraw into absence
 // Window and portrait hold still as deliberate pauses.
 photo:motion(pose(1.08,.5,.53),pose(1.31,.48,.61)), // down toward photograph
 mirror:motion(pose(1.19,.555),pose(1.19,.445)), // opposing lateral motion
 chair:motion(pose(1.16,.45),pose(1.16,.55)), // window toward chair, 2D fallback
 door:motion(pose(1.02),pose(1.25,.52,.51)), // toward the opening
 stairwell:motion(pose(1.21,.5,.57),pose(1.21,.5,.43)), // vertical crop travel
 // Final platform is deliberately static.
});
/** Short direction diagnostics only; never text analysis or animation by label. */
export const cinemaMotionDirection:Readonly<Record<string,string>>=Object.freeze({
 station:"LATERAL →",corridor:"PUSH IN",ballroom:"LATERAL →",room:"PULL OUT",
 photo:"PUSH / ↓",mirror:"LATERAL ←",chair:"LATERAL →",door:"PUSH IN",stairwell:"ASCEND ↑",
});
const chair=chairRecipeV1;
const camera=worldCameraSchema.parse({schemaVersion:1,space:"world-3d",duration:7,keyframes:[
 {time:0,pose:{...neutralWorldPose,position:[-.12,0,chair.calibration.cameraZ]},easing:"smooth"},
 {time:7,pose:{...neutralWorldPose,position:[.12,0,chair.calibration.cameraZ]},easing:"linear"},
]});
/** Optional actual prepared chair layers, never the default or a substitute
 * for the nine plainly visible 2D movements. Earlier hybrid film is untouched. */
export const cinemaPreparedChair=Object.freeze({
 sceneId:"scene-09",
 camera,
 background:{id:"cinema-chair-background",type:"spatial-layer",src:chair.assets.background,label:"Manually prepared synthetic-fill chair background",provenance:"synthetic"} satisfies Asset,
 foreground:{id:"cinema-chair-foreground",type:"spatial-layer",src:chair.assets.foreground,label:"Manually masked chair foreground",provenance:"synthetic"} satisfies Asset,
});
