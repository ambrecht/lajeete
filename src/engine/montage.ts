import {imageCameraSchema,type Easing,type ImageCamera,type ImagePose} from "../domain/camera";
import {constrainImagePose,staticImagePose} from "./camera";

/** Director's keyframe compiler. One existing timeline drives picture and sound;
 * holds use repeated poses rather than a second animation clock. */
export type DirectorKeyframe={time:number;pose:ImagePose;easing:Easing};
export const directorPose=(scale=1,centerX=.5,centerY=.5)=>constrainImagePose({scale,centerX,centerY});
export function directorCamera(duration:number,keyframes:readonly DirectorKeyframe[]):ImageCamera{
  return imageCameraSchema.parse({schemaVersion:1,space:"image-2d",duration,keyframes});
}
export function stillFraming(duration:number,pose:ImagePose=staticImagePose):ImageCamera{
  return directorCamera(duration,[{time:0,pose,easing:"linear"},{time:duration,pose,easing:"linear"}]);
}
/** An image is seen before the movement begins, and its destination is held.
 * Smooth acceleration and settling are authored in absolute shot seconds. */
export function holdMoveHold(duration:number,from:ImagePose,to:ImagePose,holdStart:number,holdEnd:number,easing:Easing="smooth"):ImageCamera{
  if(!Number.isFinite(holdStart)||!Number.isFinite(holdEnd)||holdStart<=0||holdEnd<=0||holdStart+holdEnd>=duration)throw new RangeError("Hold windows must leave a positive movement interval");
  return directorCamera(duration,[
    {time:0,pose:from,easing:"linear"},
    {time:holdStart,pose:from,easing},
    {time:duration-holdEnd,pose:to,easing:"linear"},
    {time:duration,pose:to,easing:"linear"},
  ]);
}
