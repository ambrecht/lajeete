import {expect,test,type Page} from "@playwright/test";
const spatial=(page:Page)=>page.getByTestId("spatial-scene-layer");
const main=(page:Page)=>page.locator("main");
async function seek(page:Page,value:number){
  await page.getByRole("slider",{name:"Seek film timeline"}).evaluate((el,v)=>{
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;
    setter.call(el,String(v));el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));
  },value);
}
async function capability(page:Page,browserName:string){
  const supported=await page.evaluate(()=>{
    const canvas=document.createElement("canvas"),gl=canvas.getContext("webgl2"),ok=!!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();return ok;
  });
  return browserName==="chromium"||supported;
}
async function activate(page:Page,browserName:string){
  const ready=await capability(page,browserName);
  await page.getByRole("button",{name:"Enable spatial rendering"}).click();await seek(page,4.75);
  await expect(spatial(page)).toHaveAttribute("data-render-state",ready?"ready":"fallback",{timeout:15000});
  if(!ready){await expect(spatial(page).locator("img")).toBeVisible();console.log(`${browserName}: mixed scene real static fallback verified`);}
  return ready;
}
test("separate mixed film reachable, default opt-in off and original movie independent",async({page})=>{
  const spatialRequests:string[]=[];page.on("request",r=>{if(r.url().includes("/demo/spatial/"))spatialRequests.push(r.url());});
  await page.goto("/cinema");await expect(page.getByTestId("timecode")).toHaveText("00:00 / 01:22");
  await expect(page.getByRole("button",{name:"Enable spatial rendering"})).toHaveCount(0);expect(spatialRequests).toEqual([]);
  await page.goto("/camera-lab/multiplane");await page.getByRole("link",{name:/MIXED STUDY/}).click();
  await expect(page.getByTestId("timecode")).toHaveText("00:00 / 00:25");
  await expect(main(page)).toHaveAttribute("data-spatial-enabled","false");
  await seek(page,4.75);await expect(spatial(page)).toHaveAttribute("data-render-state","disabled");
  await expect(spatial(page).locator("img")).toHaveAttribute("src","/demo/images/09-chair.jpg");
  await expect(spatial(page).locator("img")).toHaveAttribute("style",/scale\(1.08\)/);
  await expect(spatial(page).locator("canvas")).toHaveCount(0);
});
test("actual mixed photo↔spatial dissolves, hard cuts, seek pixels and disposal",async({page,browserName})=>{
  await page.goto("/cinema/spatial-study");const ready=await activate(page,browserName);
  await seek(page,3.5);await expect(page.getByTestId("stage")).toHaveAttribute("data-layer-count","2");
  await expect(page.getByTestId("visual-layer").nth(1)).toHaveCSS("opacity","0.5");
  await expect(spatial(page)).toHaveAttribute("data-local-time","0.500");
  await seek(page,4.75);let frameA:Buffer|undefined;
  if(ready){await expect(spatial(page)).toHaveAttribute("data-rendered-time","1.750");await expect(spatial(page)).toHaveAttribute("data-camera-x","-0.120");await expect(spatial(page)).toHaveAttribute("data-textures","2");await expect(spatial(page)).toHaveAttribute("data-geometries","2");frameA=await spatial(page).locator("canvas").screenshot();}
  else await expect(spatial(page).locator("img")).toBeVisible();
  await seek(page,8.25);await expect(spatial(page)).toHaveAttribute("data-local-time","5.250");
  if(ready){await expect(spatial(page)).toHaveAttribute("data-camera-x","0.120");expect((await spatial(page).locator("canvas").screenshot()).equals(frameA!)).toBe(false);}
  await seek(page,4.75);if(ready){await expect(spatial(page)).toHaveAttribute("data-rendered-time","1.750");expect((await spatial(page).locator("canvas").screenshot()).equals(frameA!)).toBe(true);}
  await seek(page,9.5);await expect(page.getByTestId("stage")).toHaveAttribute("data-layer-count","2");
  await expect(page.getByTestId("visual-layer").nth(1)).toHaveCSS("opacity","0.5");await expect(spatial(page)).toHaveAttribute("data-local-time","6.500");
  await seek(page,10);await expect(spatial(page)).toHaveCount(0);
  if(ready){await expect(main(page)).toHaveAttribute("data-last-spatial-release-scene","study-spatial-a");await expect(main(page)).toHaveAttribute("data-last-spatial-release-textures","0");await expect(main(page)).toHaveAttribute("data-last-spatial-release-geometries","0");}
  await seek(page,13);await expect(page.getByTestId("stage")).toHaveAttribute("data-layer-count","1");
  await expect(spatial(page)).toHaveAttribute("data-spatial-scene","study-spatial-b");await expect(spatial(page)).toHaveAttribute("data-render-state",ready?"ready":"fallback",{timeout:15000});
  await seek(page,20);await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","study-photo-c");await expect(spatial(page)).toHaveCount(0);
  if(ready){await expect(main(page)).toHaveAttribute("data-last-spatial-release-scene","study-spatial-b");await expect(main(page)).toHaveAttribute("data-last-spatial-release-textures","0");}
});
test("spatial off/on releases and reinitializes only current scene",async({page,browserName})=>{
  await page.goto("/cinema/spatial-study");const ready=await activate(page,browserName);
  await page.getByRole("button",{name:"Enable spatial rendering"}).click();await expect(spatial(page)).toHaveAttribute("data-render-state","disabled");
  await expect(spatial(page).locator("canvas")).toHaveCount(0);
  if(ready){await expect(main(page)).toHaveAttribute("data-last-spatial-release-geometries","0");await expect(main(page)).toHaveAttribute("data-last-spatial-release-textures","0");}
  await page.getByRole("button",{name:"Enable spatial rendering"}).click();await expect(spatial(page)).toHaveAttribute("data-render-state",ready?"ready":"fallback",{timeout:15000});
  await expect(spatial(page)).toHaveAttribute("data-local-time","1.750");
});
test("forced missing WebGL2 retains matched still and timeline continues",async({page})=>{
  await page.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){if(type==="webgl2")return null;return Reflect.apply(native,this,[type,...args]);} as typeof native;});
  await page.goto("/cinema/spatial-study");await page.getByRole("button",{name:"Enable spatial rendering"}).click();await seek(page,3.5);
  await expect(spatial(page)).toHaveAttribute("data-render-state","fallback",{timeout:15000});
  await expect(spatial(page).getByRole("status").filter({hasText:"WebGL2 unavailable"})).toBeVisible();
  await expect(spatial(page).locator("img")).toHaveAttribute("style",/scale\(1.08\)/);
  await expect(page.getByTestId("visual-layer").nth(1)).toHaveCSS("opacity","0.5");
  await seek(page,10);await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","study-photo-b");
});
test("missing prepared foreground is actual asset fallback",async({page,browserName})=>{
  await page.route("**/demo/spatial/chair-foreground.png",r=>r.abort());await page.goto("/cinema/spatial-study");
  await page.getByRole("button",{name:"Enable spatial rendering"}).click();await seek(page,4.75);
  await expect(spatial(page)).toHaveAttribute("data-render-state","fallback",{timeout:15000});
  if(browserName==="chromium")await expect(spatial(page).getByRole("status")).toContainText("layer could not be decoded");
  await expect(spatial(page).locator("img")).toBeVisible();await seek(page,10);await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","study-photo-b");
});
test("actual context loss falls back at same scene time and next scene remains reachable",async({page,browserName})=>{
  await page.goto("/cinema/spatial-study");if(!await activate(page,browserName))return;
  const lost=await spatial(page).locator("canvas").evaluate(el=>{const gl=(el as HTMLCanvasElement).getContext("webgl2"),ext=gl?.getExtension("WEBGL_lose_context");if(!ext)return false;ext.loseContext();return true;});
  if(!lost){if(browserName==="chromium")throw Error("Chromium context loss extension unavailable");return;}
  await expect(spatial(page)).toHaveAttribute("data-render-state","fallback",{timeout:15000});await expect(spatial(page).getByRole("status")).toContainText("context lost");
  await expect(spatial(page)).toHaveAttribute("data-local-time","1.750");await expect(spatial(page).locator("img")).toBeVisible();
  await seek(page,10);await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","study-photo-b");
});
test("reduced motion centers renderer, mobile controls and keyboard available",async({page,browserName})=>{
  await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:"reduce"});await page.goto("/cinema/spatial-study");
  const ready=await activate(page,browserName);await seek(page,8.25);
  if(ready)await expect(spatial(page)).toHaveAttribute("data-camera-x","0.000");else await expect(spatial(page).locator("img")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(page.getByRole("button",{name:"Enable spatial rendering"})).toBeInViewport();
  await page.locator("body").click({position:{x:2,y:2}});await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","study-spatial-b");
});
test("silent mixed study continuous playback crosses hard cut without waiting on renderer",async({page,browserName})=>{
  await page.goto("/cinema/spatial-study");await activate(page,browserName);await seek(page,12.85);
  await page.getByRole("button",{name:"Play film",exact:true}).click();await expect(main(page)).toHaveAttribute("data-playing","true");
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","study-spatial-b");
  await page.getByRole("button",{name:"Pause film"}).click();await expect(main(page)).toHaveAttribute("data-playing","false");
  const t=await page.getByRole("slider",{name:"Seek film timeline"}).getAttribute("value");await page.waitForTimeout(100);
  expect(await page.getByRole("slider",{name:"Seek film timeline"}).getAttribute("value")).toBe(t);
});
