import {demoProject} from "./demo";
import {parseProject,type Asset,type Scene} from "./project";
import type {MontageStudy,Grammar} from "./montage-study";
import {directorPose,holdMoveHold,stillFraming} from "../engine/montage";
import {createTimeline} from "../engine/timeline";

/** Same editorial times, one room, two honest approaches: a single negative
 * with camera crops vs distinct, full-frame original synthetic exposures.
 * B never moves a photograph during a hold. The return is an intentional
 * repetition of the anchor, not an additional synthetic exposure. */
const anchor=demoProject.assets.find(a=>a.id==="ballroom")!;
const views:Asset[]=[
  {id:"continuity-axis",type:"photograph",src:"/demo/continuity/02-window-axis.jpg",label:"Window axis · lower camera",provenance:"ai-generated",alt:"A new lower, more forward camera angle along the ballroom’s arched windows and parquet"},
  {id:"continuity-floor",type:"photograph",src:"/demo/continuity/03-floor-light.jpg",label:"The light · near floor",provenance:"ai-generated",alt:"Near-floor view of the worn parquet, window light and fluted pilaster bases"},
  {id:"continuity-threshold",type:"photograph",src:"/demo/continuity/04-threshold.jpg",label:"The threshold · oblique",provenance:"ai-generated",alt:"Closer oblique view of the ballroom doorway, pediment and peeling plaster"},
];
const cuts=[
  {key:"arrival",title:"Arrival · wide",duration:7,assetId:anchor.id,grammar:"static-hold"},
  {key:"axis",title:"The window axis · lower",duration:5,assetId:views[0].id,grammar:"independent-view"},
  {key:"light",title:"Light on the floor · detail",duration:4,assetId:views[1].id,grammar:"independent-view"},
  {key:"threshold",title:"The threshold · near",duration:7,assetId:views[2].id,grammar:"independent-view"},
  {key:"return",title:"Return · wide",duration:8,assetId:anchor.id,grammar:"static-hold"},
] as const;
const scenes=(different:boolean):Scene[]=>cuts.map((shot,index)=>{
  const camera = different?undefined:[
    undefined,
    holdMoveHold(5,directorPose(1.02),directorPose(1.48,.65,.5),.8,.8),
    stillFraming(4,directorPose(1.65,.53,.69)),
    holdMoveHold(7,directorPose(1.25,.42,.51),directorPose(1.9,.26,.49),1.2,1.2),
    undefined,
  ][index];
  return {id:`${different?"view":"crop"}-${shot.key}`,type:"photograph",assetId:different?shot.assetId:anchor.id,title:shot.title,duration:shot.duration,caption:"",
    transition:index===3?{type:"dissolve",duration:1}:{type:"cut",duration:0},...(camera?{camera}:{})};
});
const make=(different:boolean):MontageStudy=>{
  const shots=scenes(different),grammar:Record<string,Grammar>={};
  for(let i=0;i<shots.length;i++)grammar[shots[i].id]=different?cuts[i].grammar:i===1||i===3?"delayed-push":i===2?"detail-discovery":"static-hold";
  return {
    id:different?"separate-views":"crop-reference",
    label:different?"B · Separate views":"A · Single negative",
    shortLabel:different?"Separate views":"Single negative",
    description:different?"Four distinct synthetic photographic views; five settings, with a return to the opening still. Camera is static within every shot.":"One photograph throughout: two timed digital crops and a fixed reframing. Identical cut points and durations.",
    project:parseProject({schemaVersion:1,id:different?"pm-continuity-views":"pm-continuity-crop",title:"The Empty Ballroom",aspectRatio:"4:3",fps:24,assets:different?[anchor,...views]:[anchor],scenes:shots}),
    grammar,
  };
};
export const continuityStudies=[make(false),make(true)] as const;
export const continuityDuration=30;
if(continuityStudies.some(s=>createTimeline(s.project).duration!==continuityDuration))throw new Error("Continuity edits must share thirty seconds");
