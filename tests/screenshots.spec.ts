import {expect,test} from "@playwright/test";
import {mkdir} from "node:fs/promises";
import {readFileSync} from "node:fs";
import {join} from "node:path";

const root=join(process.cwd(),"artifacts/design-review/screenshots");
const sizes=[[1920,1080],[1440,900],[1280,720],[768,1024],[390,844]] as const;
test.describe.configure({mode:"serial"});
async function visibleCanvasRatio(page:import("@playwright/test").Page,id:string){const png=await page.getByTestId(id).locator("canvas").screenshot();return page.evaluate(async data=>{const img=new Image();img.src=data;await img.decode();const c=document.createElement("canvas");c.width=img.width;c.height=img.height;const g=c.getContext("2d")!;g.drawImage(img,0,0);const bytes=g.getImageData(0,0,c.width,c.height).data;let lit=0;for(let i=0;i<bytes.length;i+=4)if(bytes[i]>10)lit++;return lit/(bytes.length/4);},"data:image/png;base64,"+png.toString("base64"));}

for(const [width,height] of sizes){
  test(`design review ${width}x${height}`,async({page,browserName})=>{
    test.skip(process.env.PM_SCREENSHOTS!=="1","Run PM_SCREENSHOTS=1 for actual screenshot evidence");
    test.setTimeout(60000);
    await mkdir(root,{recursive:true});
    await page.setViewportSize({width,height});
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.goto("/");
    await expect.poll(()=>page.locator(".poster img, main img").first().evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.screenshot({path:join(root,`landing-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.goto("/cinema");
    await expect.poll(()=>page.getByTestId("stage").locator("img").first().evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.screenshot({path:join(root,`cinema-ready-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.getByRole("button",{name:"Next scene"}).click();
    await expect.poll(()=>page.getByTestId("stage").locator("img").last().evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.screenshot({path:join(root,`cinema-scene-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.goto("/reader");
    await expect.poll(()=>page.getByTestId("stage").locator("img").first().evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.screenshot({path:join(root,`reader-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.goto("/camera-lab");
    await expect.poll(()=>page.getByTestId("camera-static").locator("img").evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.screenshot({path:join(root,`camera-lab-static-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.getByRole("combobox",{name:"Camera preset"}).selectOption("ken-burns");
    await page.getByRole("slider",{name:"Camera timeline"}).evaluate(el=>{
      const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;
      setter.call(el,"7");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));
    });
    await page.emulateMedia({reducedMotion:"no-preference"});
    await expect(page.getByTestId("camera-scale")).toHaveText("1.160×");
    await expect(page.getByTestId("camera-projected").locator("img")).toHaveAttribute("style",/scale\(1.16\)/);
    await page.screenshot({path:join(root,`camera-lab-ken-burns-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.goto("/camera-lab/multiplane");
    await page.getByRole("button",{name:"Activate spatial renderer"}).click();
    await expect(page.getByTestId("spatial-renderer")).toHaveAttribute("data-render-state","ready",{timeout:15000});
    await page.getByRole("slider",{name:"Spatial camera timeline"}).evaluate(el=>{
      const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;
      setter.call(el,"5.25");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));
    });
    await expect(page.getByTestId("spatial-renderer")).toHaveAttribute("data-camera-x","0.120");
    await page.screenshot({path:join(root,`multiplane-active-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.goto("/cinema/spatial-study");
    const hybridSeek=async(value:number)=>page.getByRole("slider",{name:"Seek film timeline"}).evaluate((el,v)=>{
      const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;
      setter.call(el,String(v));el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));
    },value);
    await hybridSeek(4.75);
    await expect(page.getByTestId("spatial-scene-layer")).toHaveAttribute("data-render-state","disabled");
    await expect.poll(()=>page.getByTestId("spatial-scene-layer").locator("img").evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.screenshot({path:join(root,`hybrid-fallback-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.getByRole("button",{name:"Enable spatial rendering"}).click();
    await expect(page.getByTestId("spatial-scene-layer")).toHaveAttribute("data-render-state","ready",{timeout:15000});
    await expect(page.getByTestId("spatial-scene-layer")).toHaveAttribute("data-camera-x","-0.120");
    await page.screenshot({path:join(root,`hybrid-spatial-active-${width}x${height}-${browserName}.png`),fullPage:true});
    await hybridSeek(9.5);
    await expect(page.getByTestId("stage")).toHaveAttribute("data-layer-count","2");
    await expect(page.getByTestId("visual-layer").nth(1)).toHaveCSS("opacity","0.5");
    await expect(page.getByTestId("spatial-scene-layer")).toHaveAttribute("data-rendered-time","6.500");
    await page.screenshot({path:join(root,`hybrid-dissolve-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.goto("/camera-lab/depth-projection");
    await page.getByRole("button",{name:"Activate both renderers"}).click();
    await expect(page.getByTestId("depth-pane")).toHaveAttribute("data-render-state","ready",{timeout:15000});
    await expect(page.getByTestId("planes-pane")).toHaveAttribute("data-render-state","ready",{timeout:15000});
    await page.getByRole("slider",{name:"Depth camera timeline"}).evaluate(el=>{
      const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;
      setter.call(el,"5.25");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));
    });
    await expect(page.getByTestId("depth-pane")).toHaveAttribute("data-camera-x","0.120");
    await expect(page.getByTestId("planes-pane")).toHaveAttribute("data-camera-x","0.120");
    await page.screenshot({path:join(root,`depth-fill-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.getByRole("button",{name:"Toggle synthetic fill"}).click();
    await expect(page.getByTestId("depth-pane")).toHaveAttribute("data-draw-calls","1");
    await page.screenshot({path:join(root,`depth-gaps-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.getByRole("button",{name:"Toggle synthetic fill"}).click();
    const referenceWidth=Number(await page.getByTestId("depth-pane").getAttribute("data-buffer-width"));
    await page.getByRole("combobox",{name:"Spatial preview quality"}).selectOption("economy");
    await expect.poll(async()=>Number(await page.getByTestId("depth-pane").getAttribute("data-buffer-width"))).toBeLessThan(referenceWidth);
    await expect(page.getByTestId("depth-pane")).toHaveAttribute("data-camera-x","0.120");
    await expect(page.getByTestId("depth-pane")).toHaveAttribute("data-triangles","84728");
    await page.screenshot({path:join(root,`depth-economy-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.goto("/camera-lab/gaussian");
    await page.getByRole("button",{name:"Activate Gaussian renderer"}).click();
    await expect(page.getByTestId("gaussian-renderer")).toHaveAttribute("data-render-state","ready",{timeout:25000});
    await expect(page.getByTestId("gaussian-renderer")).toHaveAttribute("data-splat-count","27648");
    await page.getByRole("slider",{name:"Gaussian camera timeline"}).evaluate(el=>{
      const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;
      setter.call(el,"5.25");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));
    });
    await expect(page.getByTestId("gaussian-renderer")).toHaveAttribute("data-rendered-time","5.250",{timeout:20000});
    await expect(page.getByTestId("gaussian-renderer")).toHaveAttribute("data-camera-x","0.120");
    await page.screenshot({path:join(root,`gaussian-reference-${width}x${height}-${browserName}.png`),fullPage:true});
    const gaussianWidth=Number(await page.getByTestId("gaussian-renderer").getAttribute("data-buffer-width"));
    await page.getByRole("combobox",{name:"Gaussian preview quality"}).selectOption("economy");
    await expect.poll(async()=>Number(await page.getByTestId("gaussian-renderer").getAttribute("data-buffer-width"))).toBeLessThan(gaussianWidth);
    await expect(page.getByTestId("gaussian-renderer")).toHaveAttribute("data-splat-count","27648");
    await expect(page.getByTestId("gaussian-renderer")).toHaveAttribute("data-rendered-time","5.250");
    // Buffer resize can temporarily clear the actual compositor even when
    // diagnostics still show the last pose. Never archive a black ready frame.
    await expect.poll(()=>visibleCanvasRatio(page,"gaussian-renderer"),{timeout:15000}).toBeGreaterThan(.5);
    await page.screenshot({path:join(root,`gaussian-economy-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.goto("/camera-lab/video");
    await expect.poll(()=>page.getByTestId("video-static").locator("img").evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.screenshot({path:join(root,`video-inactive-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.getByRole("button",{name:"Activate native video"}).click();
    await expect(page.getByTestId("native-video-pane")).toHaveAttribute("data-render-state","ready",{timeout:20000});
    await page.getByRole("slider",{name:"Native video timeline"}).evaluate(el=>{
      const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;setter.call(el,"5.25");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));
    });
    await expect(page.getByTestId("native-video-pane")).toHaveAttribute("data-seeking","false");
    await expect.poll(async()=>Math.abs(Number(await page.getByTestId("native-video-pane").getAttribute("data-native-time"))-5.25)).toBeLessThan(.015);
    await page.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    await page.screenshot({path:join(root,`video-active-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.goto("/camera-lab/ballroom-spatial");
    await expect.poll(()=>page.getByTestId("ballroom-static").locator("img").evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.screenshot({path:join(root,`ballroom-inactive-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.getByRole("button",{name:"Activate ballroom renderers"}).click();
    for(const id of ["ballroom-planes","ballroom-depth"])await expect(page.getByTestId(id)).toHaveAttribute("data-render-state","ready",{timeout:20000});
    await page.getByRole("slider",{name:"Ballroom camera timeline"}).evaluate(el=>{
      const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;
      setter.call(el,"5.25");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));
    });
    for(const id of ["ballroom-planes","ballroom-depth"])await expect(page.getByTestId(id)).toHaveAttribute("data-rendered-time","5.250");
    await page.screenshot({path:join(root,`ballroom-active-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.goto("/studio");
    await expect(page.getByRole("status").filter({hasText:"Select your own photographs"})).toBeVisible();
    await page.screenshot({path:join(root,`studio-empty-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.getByLabel("Import photographs").setInputFiles([{name:"Station.jpg",mimeType:"image/jpeg",buffer:readFileSync("public/demo/images/01-station.jpg")},{name:"Ballroom.jpg",mimeType:"image/jpeg",buffer:readFileSync("public/demo/images/03-ballroom.jpg")}]);
    await expect(page.getByRole("status").filter({hasText:"Photographs imported locally"})).toBeVisible({timeout:20000});
    await page.getByLabel("Import audio").setInputFiles({name:"Original synthetic guide.mp3",mimeType:"audio/mpeg",buffer:readFileSync("public/demo/audio/guide-track.mp3")});
    await expect(page.getByRole("status").filter({hasText:"Audio imported locally"})).toBeVisible({timeout:20000});
    await page.getByTestId("studio-scene").first().click();await page.getByLabel("Scene camera preset").selectOption("zoom-in");
    await page.getByLabel("Scene transition",{exact:true}).selectOption("dissolve");
    await page.getByRole("button",{name:"Save project"}).click();await expect(page.getByRole("status").filter({hasText:"Saved locally: original media"})).toBeVisible({timeout:20000});
    await page.getByRole("slider",{name:"Studio preview timeline"}).evaluate(el=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;setter.call(el,"3.75");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));});
    await expect(page.getByTestId("studio-stage")).toHaveAttribute("data-layer-count","2");
    await expect(page.getByTestId("studio-raster")).toHaveAttribute("data-render-state","ready");await expect(page.getByTestId("studio-raster")).toHaveAttribute("data-rendered-time","3.750");
    await page.screenshot({path:join(root,`studio-edited-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.getByTestId("studio-scene").nth(1).click();await page.getByLabel("Scene rendering").selectOption("spatial");
    await page.getByRole("slider",{name:"Foreground left",exact:true}).evaluate(el=>{const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;set.call(el,".18");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));});
    await page.getByRole("slider",{name:"End world camera X",exact:true}).evaluate(el=>{const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;set.call(el,".12");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));});
    await page.getByRole("slider",{name:"Studio preview timeline"}).evaluate(el=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;setter.call(el,"7");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));});
    await expect(page.getByTestId("studio-raster")).toHaveAttribute("data-rendered-time","7.000");await expect(page.getByTestId("studio-raster")).toHaveAttribute("data-spatial-state","fallback");
    await page.screenshot({path:join(root,`studio-spatial-static-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.getByRole("button",{name:"Activate spatial preview"}).click();await expect(page.getByTestId("studio-raster")).toHaveAttribute("data-spatial-state","ready",{timeout:20000});await expect(page.getByTestId("studio-raster")).toHaveAttribute("data-spatial-draw-calls","2");
    await page.screenshot({path:join(root,`studio-spatial-active-${width}x${height}-${browserName}.png`),fullPage:true});
    if(width===1440){await page.getByLabel("End world camera X").scrollIntoViewIfNeeded();await page.getByRole("complementary",{name:"Scene inspector"}).screenshot({path:join(root,`studio-spatial-inspector-${width}x${height}-${browserName}.png`)});}
    await page.getByLabel("Import scene audio").setInputFiles({name:"Ballroom spoken excerpt.wav",mimeType:"audio/wav",buffer:readFileSync("tests/fixtures/scene-spoken-ballroom.wav")});await expect(page.getByRole("status").filter({hasText:"Audio imported locally"})).toBeVisible();
    await page.getByTestId("studio-scene").first().click();await page.getByLabel("Scene sound",{exact:true}).selectOption({label:"Original synthetic guide.mp3"});await page.getByLabel("Scene sound source in").fill(".75");
    await page.getByTestId("studio-scene").nth(1).click();await page.getByLabel("Scene sound",{exact:true}).selectOption({label:"Ballroom spoken excerpt.wav"});await page.getByLabel("Scene sound duration").fill("3");await page.getByLabel("Scene sound source in").fill(".4");
    await expect(page.getByTestId("scene-sound-lane")).toHaveCount(2);await page.getByRole("button",{name:"Save project"}).click();await expect(page.getByRole("status").filter({hasText:"Saved locally: original media"})).toBeVisible({timeout:30000});
    await page.screenshot({path:join(root,`studio-scene-sound-${width}x${height}-${browserName}.png`),fullPage:true});
    if(width===1440){await page.getByLabel("Scene sound source in").scrollIntoViewIfNeeded();await page.getByRole("complementary",{name:"Scene inspector"}).screenshot({path:join(root,`studio-scene-sound-inspector-${width}x${height}-${browserName}.png`)});}
    await page.getByRole("button",{name:"Sound",exact:true}).click();await expect(page.getByLabel("Scene rendering")).not.toBeVisible();await page.getByRole("slider",{name:"Studio time ruler"}).focus();await page.keyboard.press("Home");for(let j=0;j<15;j++)await page.keyboard.press("ArrowRight");await expect(page.getByTestId("studio-playhead")).toHaveAttribute("data-time","3.750");await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:join(root,`studio-timeline-focused-sound-${width}x${height}-${browserName}.png`),fullPage:true});
    if(width===1440){await page.getByRole("region",{name:"Scene timeline"}).screenshot({path:join(root,`studio-timeline-lanes-${width}x${height}-${browserName}.png`)});}







  });
}
test("design review error state",async({page,browserName})=>{
  test.skip(process.env.PM_SCREENSHOTS!=="1","Run PM_SCREENSHOTS=1");
  await mkdir(root,{recursive:true});
  await page.setViewportSize({width:1440,height:900});
  await page.route("**/demo/images/01-station.jpg",r=>r.abort());
  await page.goto("/cinema");
  await expect(page.getByText("MEDIA UNAVAILABLE")).toBeVisible();
  await page.screenshot({path:join(root,`media-fallback-1440x900-${browserName}.png`)});
});

test("design review unsupported WebGL2 fallback",async({page,browserName})=>{
  test.skip(process.env.PM_SCREENSHOTS!=="1","Run PM_SCREENSHOTS=1");
  await mkdir(root,{recursive:true});
  await page.setViewportSize({width:1440,height:900});
  await page.addInitScript(()=>{
    const native=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){
      if(type==="webgl2")return null;
      return Reflect.apply(native,this,[type,...args]);
    } as typeof native;
  });
  await page.goto("/camera-lab/multiplane");
  await page.getByRole("button",{name:"Activate spatial renderer"}).click();
  await expect(page.getByTestId("spatial-renderer")).toHaveAttribute("data-render-state","fallback",{timeout:15000});
  await page.screenshot({path:join(root,`multiplane-fallback-1440x900-${browserName}.png`),fullPage:true});
});

test("design review Gaussian unavailable WebGL2 fallback",async({page,browserName})=>{
  test.skip(process.env.PM_SCREENSHOTS!=="1","Run PM_SCREENSHOTS=1");
  await mkdir(root,{recursive:true});await page.setViewportSize({width:1440,height:900});
  await page.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){if(type==="webgl2")return null;return Reflect.apply(native,this,[type,...args]);} as typeof native;});
  await page.goto("/camera-lab/gaussian");await page.getByRole("button",{name:"Activate Gaussian renderer"}).click();await expect(page.getByTestId("gaussian-renderer")).toHaveAttribute("data-render-state","fallback",{timeout:15000});
  await page.screenshot({path:join(root,`gaussian-fallback-1440x900-${browserName}.png`),fullPage:true});
});

test("design review native video fallback",async({page,browserName})=>{
  test.skip(process.env.PM_SCREENSHOTS!=="1","Run PM_SCREENSHOTS=1");await mkdir(root,{recursive:true});await page.setViewportSize({width:1440,height:900});
  await page.route("**/demo/video/ballroom-prepared-camera.*",r=>r.fulfill({status:404,body:"Missing"}));await page.goto("/camera-lab/video");await page.getByRole("button",{name:"Activate native video"}).click();await expect(page.getByTestId("native-video-pane")).toHaveAttribute("data-render-state","fallback",{timeout:20000});await page.screenshot({path:join(root,`video-fallback-1440x900-${browserName}.png`),fullPage:true});
});
test("design review actual compatible local video import",async({page,browserName})=>{
  test.skip(process.env.PM_SCREENSHOTS!=="1","Run PM_SCREENSHOTS=1");await mkdir(root,{recursive:true});await page.setViewportSize({width:1440,height:900});await page.goto("/camera-lab/video");
  await page.locator('input[type="file"]').setInputFiles("public/demo/video/ballroom-prepared-camera.mp4");await expect(page.getByRole("status").filter({hasText:"Local video validated by browser"})).toBeVisible({timeout:15000});await page.getByRole("button",{name:"Activate native video"}).click();await expect(page.getByTestId("native-video-pane")).toHaveAttribute("data-render-state","ready",{timeout:20000});
  await page.screenshot({path:join(root,`video-local-import-1440x900-${browserName}.png`),fullPage:true});
});

for(const [width,height] of [[1440,900],[390,844]] as const){
 test(`GENESIS 5.0 montage and curve study ${width}x${height}`,async({page,browserName})=>{
   test.skip(process.env.PM_SCREENSHOTS!=="1","Run PM_SCREENSHOTS=1");
   test.setTimeout(60000);await mkdir(root,{recursive:true});await page.setViewportSize({width,height});
   await page.goto("/cinema/montage?motion=on");
   const seek=async(name:string,value:number)=>page.getByRole("slider",{name}).evaluate((e,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(e,String(v));e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));},value);
   await seek("Seek film timeline",18.6);
   await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","m-ballroom-detail");
   await page.getByTestId("visual-layer").last().locator("img").evaluate(i=>(i as HTMLImageElement).decode());
   await page.screenshot({path:join(root,`montage-b-${width}x${height}-${browserName}.png`),fullPage:true});
   for(const tone of ["original","noir","matte"]){
     await page.getByRole("combobox",{name:"Photographic tone"}).selectOption(tone);
     await page.screenshot({path:join(root,`darkroom-${tone}-${width}x${height}-${browserName}.png`),fullPage:true});
   }
   await page.locator("details summary").click();await page.getByLabel("Fine static grain").check();await page.getByLabel("Gentle edge falloff").check();await page.getByLabel("Soft dissolve curve").check();
   await page.screenshot({path:join(root,`darkroom-panel-${width}x${height}-${browserName}.png`),fullPage:true});
   await page.getByRole("button",{name:"Close",exact:true}).click();
   await page.screenshot({path:join(root,`darkroom-print-${width}x${height}-${browserName}.png`),fullPage:true});
   await page.getByRole("combobox",{name:"Photographic tone"}).selectOption("silver");
   await page.locator("details summary").click();await page.getByRole("button",{name:"Original · all effects off"}).click();await page.getByRole("button",{name:"Close",exact:true}).click();

   await page.getByRole("button",{name:"A · Current"}).click();await page.getByTestId("visual-layer").last().locator("img").evaluate(i=>(i as HTMLImageElement).decode());
   await page.screenshot({path:join(root,`montage-a-${width}x${height}-${browserName}.png`),fullPage:true});
   await page.getByRole("button",{name:"C · Spatial cinema"}).click();await seek("Seek film timeline",56.5);
   const pane=page.getByTestId("spatial-scene-layer");await expect(pane).toHaveAttribute("data-render-state","ready",{timeout:20000});
   await expect(pane).toHaveAttribute("data-rendered-time","3.500");
   await page.screenshot({path:join(root,`montage-c-${width}x${height}-${browserName}.png`),fullPage:true});
   await page.goto("/camera-lab/motion-curves");await seek("Director timeline",8);
   await page.getByTestId("curve-selected").locator("img").evaluate(i=>(i as HTMLImageElement).decode());
   await page.screenshot({path:join(root,`director-curves-${width}x${height}-${browserName}.png`),fullPage:true});
 });
}

for(const [width,height] of [[1440,900],[390,844]] as const){
 test(`GENESIS 7 photographic continuity — ${width}x${height}`,async({page,browserName})=>{
   test.skip(process.env.PM_SCREENSHOTS!=="1","Run PM_SCREENSHOTS=1");
   test.setTimeout(60000);await mkdir(root,{recursive:true});await page.setViewportSize({width,height});
   await page.goto("/cinema/continuity?motion=on");
   const seek=async(value:number)=>page.getByRole("slider",{name:"Seek film timeline"}).evaluate((e,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(e,String(v));e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));},value);
   for(const [name,time] of [["wide",1],["axis",8],["floor",13],["threshold",18],["return",24]] as const){
     await seek(time);await page.getByTestId("visual-layer").last().locator("img").evaluate(i=>(i as HTMLImageElement).decode());
     await page.screenshot({path:join(root,`continuity-b-${name}-${width}x${height}-${browserName}.png`),fullPage:true});
   }
   await seek(10.5);await page.getByRole("button",{name:"A · Single negative"}).click();
   await page.getByTestId("visual-layer").last().locator("img").evaluate(i=>(i as HTMLImageElement).decode());
   await page.screenshot({path:join(root,`continuity-a-reference-${width}x${height}-${browserName}.png`),fullPage:true});
 });
}
