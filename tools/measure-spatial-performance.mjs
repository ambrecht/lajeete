// Reproducible UI rAF-cadence observations, NOT actual GPU present FPS.
// Run against the optimized local build: PM_CHROMIUM_PATH=/path/to/chromium node tools/measure-spatial-performance.mjs
import {chromium} from "@playwright/test";
import {spawn} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {execFileSync} from "node:child_process";
import {dirname} from "node:path";
const env=process.env,output=env.PM_PERF_OUTPUT??"artifacts/performance/spatial-cadence.json";
const port=3093,base=`http://127.0.0.1:${port}`,server=spawn("pnpm",["start","--port",String(port),"--hostname","127.0.0.1"],{stdio:"ignore"});
let browser;
const stats=(values)=>{const s=[...values].sort((a,b)=>a-b);return {n:s.length,median:s[Math.floor(s.length*.5)],p95:s[Math.floor(s.length*.95)],max:s.at(-1)};};
async function depthRun(mode){
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:"no-preference"});
 try{
  await page.goto(`${base}/camera-lab/depth-projection`);
  if(mode==="economy")await page.getByRole("combobox",{name:"Spatial preview quality"}).selectOption("economy");
  await page.getByRole("button",{name:"Activate both renderers"}).click();
  await page.waitForFunction(()=>['depth-pane','planes-pane'].every(id=>document.querySelector(`[data-testid="${id}"]`).dataset.renderState==="ready"));
  const result=await page.evaluate(()=>new Promise(resolve=>{
   const start=performance.now(),intervals=[],samples=[];let last;
   const meter=id=>{const el=document.querySelector(`[data-testid="${id}"]`),d=el.dataset;return{time:Number(d.renderedTime),drawCalls:Number(d.drawCalls),bufferWidth:Number(d.bufferWidth),bufferHeight:el.querySelector("canvas").height,renderCount:d.renderCount==null?null:Number(d.renderCount),bufferAllocations:d.bufferAllocations==null?null:Number(d.bufferAllocations),visible:d.renderVisible??null};};
   const initial=[meter('depth-pane'),meter('planes-pane')];
   document.querySelector('button[aria-label="Play depth camera"]').click();
   function tick(t){if(last!==undefined)intervals.push(t-last);last=t;samples.push([meter('depth-pane'),meter('planes-pane')]);if(t-start<7300)requestAnimationFrame(tick);else resolve({intervals,samples,initial,elapsed:t-start,finalTime:document.querySelector('input[type="range"]').value});}requestAnimationFrame(tick);
  }));
  return {mode,elapsedMs:result.elapsed,rafIntervalMs:stats(result.intervals),finalTime:result.finalTime,cameraSampleTimeMaximumDifference:Math.max(...result.samples.map(([d,p])=>Math.abs(d.time-p.time))),initial:result.initial,final:result.samples.at(-1)};
 }finally{await page.close();}
}
async function hybridRun(){
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:"no-preference"});
 try{
  await page.goto(`${base}/cinema/spatial-study`);await page.getByRole("button",{name:"Enable spatial rendering"}).click();
  const result=await page.evaluate(()=>new Promise(resolve=>{
   const start=performance.now(),intervals=[],states=[],releases=[];let last,lastState="",lastRelease="";
   const main=document.querySelector("main"),stage=document.querySelector('[data-testid="stage"]');
   document.querySelector('button[aria-label="Start film"]').click();
   function tick(t){if(last!==undefined)intervals.push(t-last);last=t;
    const el=stage.querySelector('[data-testid="spatial-scene-layer"]');if(el){const d=el.dataset,key=d.spatialScene+":"+d.renderState;if(key!==lastState){lastState=key;states.push({atMs:t-start,scene:d.spatialScene,state:d.renderState,localTime:Number(d.localTime)});}}else lastState="";
    const id=main.dataset.lastSpatialReleaseScene;if(id&&id!==lastRelease){lastRelease=id;releases.push({atMs:t-start,scene:id,textures:Number(main.dataset.lastSpatialReleaseTextures),geometries:Number(main.dataset.lastSpatialReleaseGeometries)});}
    if(t-start<25400)requestAnimationFrame(tick);else resolve({intervals,states,releases,elapsed:t-start,finalTime:document.querySelector('input[type=range]').value});}requestAnimationFrame(tick);
  }));
  return {elapsedMs:result.elapsed,rafIntervalMs:stats(result.intervals),states:result.states,releases:result.releases,finalTime:result.finalTime};
 }finally{await page.close();}
}
try{
 for(let i=0;i<80;i++){try{if((await fetch(`${base}/camera-lab/depth-projection`)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({...(env.PM_CHROMIUM_PATH?{executablePath:env.PM_CHROMIUM_PATH}:{}),args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",...(env.PM_CHROMIUM_PATH?["--no-sandbox"]:[])]});
 const n=Number(env.PM_PERF_RUNS??3),depth=[];for(let i=0;i<n;i++){const m=await depthRun("reference");depth.push(m);console.log(JSON.stringify(m));}
 if(env.PM_PERF_ECONOMY==="1")for(let i=0;i<n;i++){const m=await depthRun("economy");depth.push(m);console.log(JSON.stringify(m));}
 const hybrid=env.PM_PERF_HYBRID==="1"?await hybridRun():null;if(hybrid)console.log(JSON.stringify(hybrid));
 const record={commit:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),browser:browser.version(),softwareRenderer:"ANGLE SwiftShader",viewport:"1440x900",deviceScaleFactor:1,depth,hybrid,notes:"Local optimized software-browser observations; requestAnimationFrame callback cadence, not actual presented frames or physical GPU FPS. Sequential workload runs, no independent hardware baseline. No throttling or provider calls."};
 await mkdir(dirname(output),{recursive:true});await writeFile(output,JSON.stringify(record,null,2));
}finally{await browser?.close();server.kill();}
