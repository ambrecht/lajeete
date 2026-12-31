import { z } from "zod";
import { imageCameraSchema,worldCameraSchema } from "./camera";
import {chairRecipeV1} from "./spatial-recipe";

const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/);
const localAssetUrl = z.string().regex(/^\/demo\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.[A-Za-z0-9]+$/, "Only bundled demo assets are supported");
const duration = z.number().finite().positive().max(600);

export const assetSchema = z.object({
  id,
  type: z.enum(["photograph", "audio", "spatial-layer"]),
  src: localAssetUrl,
  label: z.string().min(1).max(200),
  provenance: z.enum(["ai-generated", "synthetic", "owned", "licensed", "placeholder"]),
  alt: z.string().max(300).optional(),
}).strict();
const transitionSchema = z.discriminatedUnion("type", [
  z.object({type: z.literal("cut"), duration: z.literal(0)}).strict(),
  z.object({type: z.literal("dissolve"), duration: duration.max(8)}).strict(),
]);
const motionSchema = z.object({
  fromScale: z.number().finite().min(1).max(1.3),
  toScale: z.number().finite().min(1).max(1.3),
}).strict();
const sceneCommon = {
  id,
  title: z.string().min(1).max(120),
  duration,
  transition: transitionSchema,
  caption: z.string().max(260).default(""),
};
const sceneSchema = z.discriminatedUnion("type", [
  z.object({...sceneCommon, type: z.literal("photograph"), assetId:id, motion:motionSchema.optional(), camera:imageCameraSchema.optional()}).strict(),
  z.object({...sceneCommon,type:z.literal("multiplane"),
    spatial:z.object({schemaVersion:z.literal(1),recipe:z.literal(chairRecipeV1.recipe),
      backgroundAssetId:id,foregroundAssetId:id,fallbackAssetId:id}).strict(),
    camera:worldCameraSchema,
  }).strict(),
  z.object({...sceneCommon, type: z.literal("black")}).strict(),
  z.object({...sceneCommon, type: z.literal("title"), text:z.string().min(1).max(150)}).strict(),
]);
export const projectSchema = z.object({
  schemaVersion: z.literal(1),
  id,
  title: z.string().min(1).max(120),
  aspectRatio: z.enum(["4:3","16:9","3:2","1:1"]),
  fps:z.union([z.literal(24),z.literal(25),z.literal(30)]),
  assets:z.array(assetSchema).max(150),
  scenes:z.array(sceneSchema).min(1).max(150),
  audio:z.object({assetId:id,volume:z.number().min(0).max(1)}).strict().optional(),
}).strict().superRefine((project, ctx) => {
  const report=(message:string,path:(string|number)[])=>ctx.addIssue({code:"custom",message,path});
  for (const [collection, entries] of [["assets",project.assets],["scenes",project.scenes]] as const) {
    const seen=new Set<string>();
    entries.forEach((entry,index)=>{if(seen.has(entry.id)) report("Duplicate ID", [collection,index,"id"]); seen.add(entry.id);});
  }
  const assets=new Map(project.assets.map(a=>[a.id,a]));
  if(project.audio && assets.get(project.audio.assetId)?.type!=="audio") report("Invalid audio reference",["audio","assetId"]);
  project.scenes.forEach((scene,i)=>{
    const previous=project.scenes[i-1], next=project.scenes[i+1];
    if(scene.type==="photograph"){
      if(assets.get(scene.assetId)?.type!=="photograph") report("Invalid photograph reference",["scenes",i,"assetId"]);
      if(scene.camera&&scene.motion) report("Specify camera or legacy motion, not both",["scenes",i,"camera"]);
      if(scene.camera&&scene.camera.duration!==scene.duration) report("Camera duration must equal scene duration",["scenes",i,"camera","duration"]);
    }
    if(scene.type==="multiplane"){
      const recipe=chairRecipeV1,c=recipe.calibration;
      const check=(field:"backgroundAssetId"|"foregroundAssetId"|"fallbackAssetId",type:"spatial-layer"|"photograph",expectedSrc:string)=>{
        const asset=assets.get(scene.spatial[field]);
        if(asset?.type!==type||asset.src!==expectedSrc)report("Invalid asset for prepared chair recipe",["scenes",i,"spatial",field]);
      };
      check("backgroundAssetId","spatial-layer",recipe.assets.background);
      check("foregroundAssetId","spatial-layer",recipe.assets.foreground);
      check("fallbackAssetId","photograph",recipe.assets.original);
      if(project.aspectRatio!==recipe.aspectRatio)report("Prepared chair recipe requires 4:3 frame",["aspectRatio"]);
      if(scene.camera.duration!==scene.duration)report("Camera duration must equal scene duration",["scenes",i,"camera","duration"]);
      // Only the authored bounded lateral path is valid for this prepared 2-plane recipe.
      scene.camera.keyframes.forEach((frame,k)=>{
        const p=frame.pose;
        if(Math.abs(p.position[0])>c.maxTruckMeters+1e-9||p.position[1]!==0||p.position[2]!==c.cameraZ||
          p.orientation[0]!==0||p.orientation[1]!==0||p.orientation[2]!==0||Math.abs(p.orientation[3])!==1||
          p.focalLengthMm!==c.previewFocalLengthMm||p.sensorWidthMm!==c.sensorWidthMm||p.focusDistanceM!==c.cameraZ)
          report("Camera pose exceeds bounded prepared-plane capabilities",["scenes",i,"camera","keyframes",k,"pose"]);
      });
    }
    const fade=scene.transition.duration;
    if(fade && (!next || fade>=scene.duration || fade>=next.duration)) report("Outgoing dissolve must fit both adjacent scenes",["scenes",i,"transition"]);
    if((previous?.transition.duration??0)+fade>=scene.duration) report("Overlapping incoming and outgoing dissolves are not supported",["scenes",i,"transition"]);
  });
});

export type Project = z.infer<typeof projectSchema>;
export type Scene = Project["scenes"][number];
export type Asset = Project["assets"][number];
export function parseProject(input: unknown): Project { return projectSchema.parse(input); }
