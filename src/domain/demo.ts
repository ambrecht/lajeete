import { parseProject } from "./project";
import {cinemaMotion,originalCinemaMotion} from "./cinema-motion";
import type {ImageCamera} from "./camera";

import shots from "./demo-shots.json";
const buildDemoProject=(cameras:Readonly<Record<string,ImageCamera>>)=>parseProject({
  schemaVersion:1,id:"pm-demo-001",title:"The House of Memory",aspectRatio:"4:3",fps:24,
  assets:[
    ...shots.map(([key,title,,alt],i)=>({id:key,type:"photograph",src:`/demo/images/${String(i+1).padStart(2,"0")}-${key}.jpg`,label:title,provenance:"ai-generated",alt})),
    {id:"guide-track",type:"audio",src:"/demo/audio/guide-track.mp3",label:"Original synthetic guide voice and environmental sound",provenance:"synthetic"},
    {id:"noir-track",type:"audio",src:"/demo/audio/noir-track.mp3",label:"NOIR · original synthetic stock voice, no music or environmental bed",provenance:"synthetic"},
  ],
  scenes:[
    ...shots.map(([key,title,caption],i)=>({
      id:`scene-${String(i+1).padStart(2,"0")}`,type:"photograph",assetId:key,title,caption,duration:7,
      transition:[1,3,7,10].includes(i)?{type:"dissolve",duration:1}:{type:"cut",duration:0},
      ...(cameras[key]?{camera:cameras[key]}:{}),
    })),
    {id:"end",type:"black",title:"Silence",caption:"",duration:2,transition:{type:"cut",duration:0}},
  ],
  audio:{assetId:"noir-track",volume:0.85}
});
export const originalDemoProject=buildDemoProject(originalCinemaMotion);
export const demoProject=buildDemoProject(cinemaMotion);
export const shotText=shots;
