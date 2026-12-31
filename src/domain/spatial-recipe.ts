/** Bounded prepared-source recipe, not a general spatial import format. */
export const chairRecipeV1=Object.freeze({
  recipe:"chair-planes-v1" as const,
  schemaVersion:1 as const,
  aspectRatio:"4:3" as const,
  assets:Object.freeze({
    original:"/demo/images/09-chair.jpg",
    background:"/demo/spatial/chair-background-padded.png",
    foreground:"/demo/spatial/chair-foreground.png",
    mask:"/demo/spatial/chair-mask.png",
  }),
  calibration:Object.freeze({
    sourceWidth:960,sourceHeight:720,backgroundWidth:1088,backgroundHeight:848,paddingPx:64,
    calibrationFocalLengthMm:50,previewFocalLengthMm:54,sensorWidthMm:36,
    cameraZ:5,backgroundZ:0,foregroundZ:1.8,maxTruckMeters:.12
  })
});
