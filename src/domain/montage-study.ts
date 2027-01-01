import {demoProject} from "./demo";
import {parseProject,type Project,type Scene} from "./project";
import {worldCameraSchema,type ImageCamera} from "./camera";
import {chairRecipeV1} from "./spatial-recipe";
import {neutralWorldPose} from "../engine/spatial-demo";
import {directorCamera,directorPose,holdMoveHold,stillFraming} from "../engine/montage";
import {createTimeline} from "../engine/timeline";

export type MontageStudyId="current"|"montage"|"spatial"|"crop-reference"|"separate-views";
export type Grammar="static-hold"|"rostrum-reveal"|"delayed-push"|"detail-discovery"|"photographic-approach"|"memory-dissolve"|"perspective-cut"|"rhythmic-montage"|"match-dissolve"|"spatial-micro-dolly"|"independent-view";
export type MontageStudy={id:MontageStudyId;label:string;shortLabel:string;description:string;project:Project;grammar:Readonly<Record<string,Grammar>>};
const cut={type:"cut",duration:0} as const;
const dissolve=(duration:number)=>({type:"dissolve",duration} as const);
const d=directorPose;
const base=demoProject;
const r=chairRecipeV1;
const assets=[...base.assets,
  {id:"montage-chair-background",type:"spatial-layer",src:r.assets.background,label:"Authored chair background with prepared synthetic fill",provenance:"synthetic"},
  {id:"montage-chair-foreground",type:"spatial-layer",src:r.assets.foreground,label:"Authored chair foreground mask",provenance:"synthetic"},
] as const;
const filmTitle="The House of Memory — 60s study";
const photo=(id:string,assetId:string,title:string,duration:number,transition:Scene["transition"],camera?:ImageCamera):Scene=>({
  id,type:"photograph",assetId,title,duration,transition,caption:"",...(camera?{camera}:{}),
});
const currentProject=parseProject({...base,id:"pm-montage-current",title:filmTitle,scenes:base.scenes.slice(0,9)});
/* Keep the original narration and photograph corpus, but edit with
 * photographed holds, deliberate cuts to reframings of the same negative,
 * different dissolve lengths, and rare, precisely timed movement.
 * These are crops of the supplied original photographs, NOT new viewpoints. */
const montageScenes:Scene[]=[
  photo("m-station","station","The arrival · wide",5,cut),
  photo("m-station-detail","station","Tracks · detail",2,cut,stillFraming(2,d(1.42,.51,.53))),
  photo("m-corridor","corridor","Light in the passage · delay",7,dissolve(1),holdMoveHold(7,d(1.02),d(1.24,.52,.49),2.1,1.05)),
  photo("m-ballroom","ballroom","The ballroom · wide",5,cut),
  photo("m-ballroom-detail","ballroom","Light on the floor · detail",2.5,dissolve(.5),stillFraming(2.5,d(1.38,.52,.56))),
  photo("m-room","room","The room · hold",5,cut),
  photo("m-room-detail","room","Dust · detail",2,dissolve(1),stillFraming(2,d(1.29,.49,.53))),
  photo("m-window","window","The light · hold",7,cut),
  photo("m-portrait","portrait","The stranger · stillness",7,cut),
  photo("m-photo","photo","A photograph · wide",3,cut),
  photo("m-photo-mid","photo","Photograph · closer",2,cut,stillFraming(2,d(1.19,.51,.55))),
  photo("m-photo-detail","photo","Photograph · detail",2,cut,stillFraming(2,d(1.44,.50,.61))),
  photo("m-mirror","mirror","Reflection · reveal",7,dissolve(1),directorCamera(7,[
    {time:0,pose:d(1.13,.53,.5),easing:"linear"},
    {time:1.55,pose:d(1.13,.53,.5),easing:"ease-in"},
    {time:3.85,pose:d(1.19,.5,.5),easing:"ease-out"},
    {time:5.7,pose:d(1.25,.46,.5),easing:"linear"},
    {time:7,pose:d(1.25,.46,.5),easing:"linear"},
  ])),
  photo("m-chair","chair","Absence · the long hold",7,cut),
];
const montageGrammar:Record<string,Grammar>={
  "m-station":"static-hold","m-station-detail":"detail-discovery","m-corridor":"delayed-push",
  "m-ballroom":"static-hold","m-ballroom-detail":"match-dissolve","m-room":"static-hold","m-room-detail":"memory-dissolve",
  "m-window":"static-hold","m-portrait":"static-hold","m-photo":"photographic-approach","m-photo-mid":"photographic-approach",
  "m-photo-detail":"rhythmic-montage","m-mirror":"rostrum-reveal","m-chair":"static-hold",
};
const chairPose=(x:number)=>({...neutralWorldPose,position:[x,0,r.calibration.cameraZ]});
const chairCamera=worldCameraSchema.parse({schemaVersion:1,space:"world-3d",duration:7,keyframes:[
  {time:0,pose:chairPose(-.10),easing:"linear"},
  {time:1.25,pose:chairPose(-.10),easing:"smooth"},
  {time:5.75,pose:chairPose(.10),easing:"linear"},
  {time:7,pose:chairPose(.10),easing:"linear"},
]});
const spatialChair:Scene={id:"m-chair-spatial",title:"Absence · spatial micro-dolly",caption:"",type:"multiplane",duration:7,transition:cut,camera:chairCamera,spatial:{
  schemaVersion:1,recipe:r.recipe,backgroundAssetId:"montage-chair-background",foregroundAssetId:"montage-chair-foreground",fallbackAssetId:"chair",
}};
const montageProject=parseProject({...base,id:"pm-montage-still",title:filmTitle,scenes:montageScenes});
const spatialProject=parseProject({...base,id:"pm-montage-spatial",title:filmTitle,assets,scenes:[...montageScenes.slice(0,-1),spatialChair]});
const currentGrammar=Object.fromEntries(currentProject.scenes.map(s=>[s.id,s.type==="photograph"&&s.camera?"rostrum-reveal":"static-hold"])) as Record<string,Grammar>;
export const montageStudies:readonly MontageStudy[]=[
  {id:"current",label:"A · Current",shortLabel:"Current",description:"The previous digital camera edit, first 60 seconds. Seven regular image-plane movements; reference edit. Select Original to bypass the darkroom.",project:currentProject,grammar:currentGrammar},
  {id:"montage",label:"B · Photographic montage",shortLabel:"Montage",description:"Still pictures, cuts to photographic details, two individually timed rostrum moves and variable dissolves. Same photographs and narration.",project:montageProject,grammar:montageGrammar},
  {id:"spatial",label:"C · Spatial cinema",shortLabel:"Spatial",description:"The same montage with one rare real authored two-plane chair dolly, not neural reconstruction; static fallback.",project:spatialProject,grammar:{...montageGrammar,"m-chair-spatial":"spatial-micro-dolly"}},
];
export const montageReferenceTimeline=createTimeline(currentProject);
export const montageDuration=60;
// A change to this film's duration must update all three cuts together.
if(montageStudies.some(s=>createTimeline(s.project).duration!==montageDuration))throw new Error("All three photographic edits must share the exact sixty-second narration window");
