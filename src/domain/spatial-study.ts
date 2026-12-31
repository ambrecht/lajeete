import {parseProject} from "./project";
import {chairRecipeV1} from "./spatial-recipe";
import {multiplaneProgram} from "../engine/spatial-demo";

/** Separate, original, silent mixed montage study; never replaces The House of Memory. */
const r=chairRecipeV1;
const cut={type:"cut",duration:0} as const,dissolve={type:"dissolve",duration:1} as const;
const spatial={schemaVersion:1,recipe:r.recipe,backgroundAssetId:"chair-background",foregroundAssetId:"chair-foreground",fallbackAssetId:"chair-original"} as const;
export const spatialStudyProject=parseProject({
 schemaVersion:1,id:"pm-study-002",title:"The Room Between",aspectRatio:"4:3",fps:24,
 assets:[
  {id:"ballroom-study",type:"photograph",src:"/demo/images/03-ballroom.jpg",label:"Ballroom",provenance:"ai-generated",alt:"The original generated empty ballroom"},
  {id:"corridor-study",type:"photograph",src:"/demo/images/02-corridor.jpg",label:"Corridor",provenance:"ai-generated",alt:"The original generated underground corridor"},
  {id:"station-study",type:"photograph",src:"/demo/images/12-platform.jpg",label:"Platform",provenance:"ai-generated",alt:"The original generated deserted station platform"},
  {id:"chair-original",type:"photograph",src:r.assets.original,label:"Original chair fallback",provenance:"ai-generated",alt:"The original generated chair beside the wall"},
  {id:"chair-background",type:"spatial-layer",src:r.assets.background,label:"Manually prepared synthetic-fill background",provenance:"synthetic"},
  {id:"chair-foreground",type:"spatial-layer",src:r.assets.foreground,label:"Manually masked chair foreground",provenance:"synthetic"},
 ],
 scenes:[
  {id:"study-photo-a",title:"A room in silence",type:"photograph",assetId:"ballroom-study",duration:4,transition:dissolve,caption:"Some rooms remember the light."},
  {id:"study-spatial-a",title:"The remembered chair",type:"multiplane",spatial,camera:multiplaneProgram,duration:7,transition:dissolve,caption:"A chair. The room holds its breath."},
  {id:"study-photo-b",title:"The passage",type:"photograph",assetId:"corridor-study",duration:4,transition:cut,caption:"I left the door open."},
  {id:"study-spatial-b",title:"Return to the chair",type:"multiplane",spatial,camera:multiplaneProgram,duration:7,transition:cut,caption:"An absence changes as I pass it."},
  {id:"study-photo-c",title:"Outside",type:"photograph",assetId:"station-study",duration:3,transition:cut,caption:"Outside, the city waits."},
  {id:"study-black",title:"End",type:"black",duration:2,transition:cut,caption:""},
 ]
});
