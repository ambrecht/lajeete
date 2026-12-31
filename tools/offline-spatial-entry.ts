import {MultiplaneRenderer} from "../src/renderers/multiplane";
import {Transport} from "../src/engine/transport";
import {multiplaneProgram,matchedReferenceScale} from "../src/engine/spatial-demo";
import {sampleWorldCamera} from "../src/engine/camera";

const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const media=JSON.parse($("assets").textContent??"{}") as {original:string;background:string;foreground:string};
const original=$<HTMLImageElement>("original"),fallbackImage=$<HTMLImageElement>("fallback");
original.src=media.original;fallbackImage.src=media.original;
original.style.transform=fallbackImage.style.transform=`scale(${matchedReferenceScale})`;
const stage=$<HTMLDivElement>("stage"),status=$("status"),slider=$<HTMLInputElement>("time");
const start=$<HTMLButtonElement>("activate"),play=$<HTMLButtonElement>("play"),release=$<HTMLButtonElement>("release"),reset=$<HTMLButtonElement>("reset");
const readout=$("readout");
const transport=new Transport(multiplaneProgram.duration);
const q=matchMedia("(prefers-reduced-motion: reduce)");
let renderer:MultiplaneRenderer|null=null;
let canvas:HTMLCanvasElement|null=null;
let generation=0,raf=0,state="inactive",time=0;

function update(){
  stage.dataset.state=state;
  slider.value=String(time);
  const x=sampleWorldCamera(multiplaneProgram,time).position[0];
  readout.textContent=`${time.toFixed(2)} / 7.00 s · authored camera x ${x.toFixed(3)} m`;
  start.disabled=state==="loading"||state==="ready";
  release.disabled=state==="inactive";play.disabled=state!=="ready";
  play.textContent=transport.status==="playing"?"Ⅱ Pause":"▶ Play";
}
function draw(){
  if(renderer&&state==="ready"){
    try{
      const d=renderer.renderAt(time,q.matches);
      stage.dataset.cameraX=d.cameraX.toFixed(3);
      stage.dataset.renderedTime=d.time.toFixed(3);
      stage.dataset.textures=String(d.textures);
      stage.dataset.geometries=String(d.geometries);
      readout.textContent=`${time.toFixed(2)} / 7.00 s · actual x ${d.cameraX.toFixed(3)} m · ${d.drawCalls} draws${q.matches?" · reduced motion":""}`;
    }catch(error){fail(error instanceof Error?error.message:"Rendering failed");}
  }
}
function stop(){
  cancelAnimationFrame(raf);
  if(transport.status==="playing"){transport.pause(performance.now()/1000);time=transport.position(performance.now()/1000);}
  update();draw();
}
function teardown(){
  ++generation;cancelAnimationFrame(raf);
  transport.pause(performance.now()/1000);time=transport.position(performance.now()/1000);
  if(renderer){const d=renderer.dispose();stage.dataset.disposedTextures=String(d.textures);stage.dataset.disposedGeometries=String(d.geometries);}
  renderer=null;canvas?.remove();canvas=null;
  fallbackImage.hidden=false;
  delete stage.dataset.cameraX;delete stage.dataset.renderedTime;
}
function fail(message:string){
  teardown();state="fallback";status.textContent=`STATIC FALLBACK · ${message}`;start.textContent="Retry spatial renderer";update();
}
function resize(){
  if(!renderer||state!=="ready")return;
  try{const r=stage.getBoundingClientRect();renderer.resize(r.width,r.height,devicePixelRatio);draw();}
  catch(error){fail(error instanceof Error?error.message:"Resize failed");}
}
async function activate(){
  teardown();const local=++generation;
  time=0;transport.seek(0,performance.now()/1000);
  state="loading";status.textContent="Loading embedded layers…";update();
  canvas=document.createElement("canvas");canvas.setAttribute("aria-label","Rendered WebGL2 scene");canvas.style.visibility="hidden";stage.append(canvas);
  try{
    const instance=new MultiplaneRenderer(canvas,reason=>{if(local===generation)fail(reason);},media);
    renderer=instance;
    await instance.load();
    if(local!==generation){instance.dispose();return;}
    state="ready";status.textContent="WEBGL2 ACTIVE · genuine two-plane projection";canvas.style.visibility="visible";fallbackImage.hidden=true;
    update();resize();
  }catch(error){if(local===generation)fail(error instanceof Error?error.message:"WebGL2 unavailable");}
}
function tick(){
  time=transport.tick(performance.now()/1000);update();draw();
  if(transport.status==="playing"&&state==="ready")raf=requestAnimationFrame(tick);
}
start.addEventListener("click",()=>void activate());
release.addEventListener("click",()=>{
  teardown();state="inactive";status.textContent="Static reference · activation required";start.textContent="Activate spatial renderer";update();
});
play.addEventListener("click",()=>{
  if(state!=="ready")return;
  if(transport.status==="playing")stop();else{transport.play(performance.now()/1000);tick();}
});
slider.addEventListener("input",()=>{
  transport.seek(Number(slider.value),performance.now()/1000);time=transport.position(performance.now()/1000);
  if(transport.status==="ended")cancelAnimationFrame(raf);update();draw();
});
reset.addEventListener("click",()=>{transport.seek(0,performance.now()/1000);time=0;update();draw();});
q.addEventListener("change",()=>{update();draw();});
const observer=new ResizeObserver(resize);observer.observe(stage);
window.addEventListener("pagehide",()=>{observer.disconnect();teardown();});
window.addEventListener("keydown",event=>{
  if(event.ctrlKey||event.metaKey||event.altKey||!(event.target instanceof HTMLElement)||event.target.closest("button,input,textarea,a"))return;
  if(event.code==="Space"){event.preventDefault();play.click();}
  if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
    event.preventDefault();transport.seek(time+(event.key==="ArrowLeft"?-.25:.25),performance.now()/1000);time=transport.position(performance.now()/1000);update();draw();
  }
});
update();
