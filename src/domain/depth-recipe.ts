/** Exact authored calibration recipe, not an unrestricted external depth format. */
export const authoredDepthRecipe=Object.freeze({
  schemaVersion:1 as const,id:"chair-authored-depth-v1" as const,
  sourceWidth:960,sourceHeight:720,gridWidth:240,gridHeight:180,
  minimumMm:3000,maximumMm:5000,discontinuityMm:350,
  raw:"/demo/depth/chair-authored-depth.u16",
  preview:"/demo/depth/chair-depth-preview.png",
  provenance:"/demo/depth/PROVENANCE.json"
});
