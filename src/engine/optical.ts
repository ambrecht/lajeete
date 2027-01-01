/** A presentation-only optical treatment. Never changes source media,
 * camera geometry, shot boundaries, audio, or the project archive. */
export const opticalTones = ["original","silver","noir","matte"] as const;
export type OpticalTone = typeof opticalTones[number];
export type OpticalLook = Readonly<{
  tone: OpticalTone;
  grain: boolean;
  vignette: boolean;
  softDissolve: boolean;
}>;
export const originalLook: OpticalLook = Object.freeze({tone:"original",grain:false,vignette:false,softDissolve:false});
export const directorLook: OpticalLook = Object.freeze({...originalLook,tone:"silver"});
/** Ease the exposure of only the incoming photograph during an authored
 * overlap. The original opacity is exact in bypass; endpoints never drift. */
export function opticalOpacity(alpha:number,softDissolve:boolean):number {
  if(!softDissolve || alpha<=0 || alpha>=1)return alpha;
  return alpha*alpha*(3-2*alpha);
}
