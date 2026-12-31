import {expect,test,type Page} from "@playwright/test";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const mount="/lajeete";
const live=process.env.PM_PAGES_LIVE==="1";
const expectedOrigin=live?"https://ambrecht.github.io":"http://127.0.0.1:3093";
const seek=async(page:Page,seconds:number,name="Seek film timeline")=>{
 await page.getByRole("slider",{name}).evaluate((element,value)=>{
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(element,String(value));
  element.dispatchEvent(new Event("input",{bubbles:true}));element.dispatchEvent(new Event("change",{bubbles:true}));
 },seconds);
};
async function decoded(page:Page,selector:string){
 await expect.poll(()=>page.locator(selector).first().evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
}
test("static project mount: real navigation, decoded images, no rooted network requests",async({page})=>{
 const rooted:string[]=[];const failures:string[]=[];
 page.on("request",r=>{const u=new URL(r.url());if(u.origin===expectedOrigin&&!u.pathname.startsWith(mount+"/"))rooted.push(u.pathname);});
 page.on("response",r=>{if(r.status()>=400)failures.push(r.url()+" "+r.status());});
 await page.goto(mount+"/");await expect(page.getByRole("heading",{name:"Photographia Mortalis"})).toBeVisible();
 await decoded(page,"img");
 await page.getByRole("link",{name:"Enter cinema"}).click();await expect(page).toHaveURL(mount+"/cinema/");
 await decoded(page,"img");await page.getByRole("link",{name:"PHOTO-ROMAN"}).click();
 await expect(page).toHaveURL(mount+"/reader/");await decoded(page,"img");
 await page.getByRole("button",{name:"Next"}).click();await expect(page.getByRole("heading",{name:"Below the city"})).toBeVisible();
 expect(rooted).toEqual([]);expect(failures).toEqual([]);
});
test("direct exported cinema: prefixed audio ready, real play/pause/seek and all 12 decoded photos",async({page})=>{
 await page.goto(mount+"/cinema/");
 const audio=page.locator("audio");await expect(audio).toHaveAttribute("src",mount+"/demo/audio/noir-track.mp3");
 await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).readyState)).toBeGreaterThanOrEqual(2);
 await page.getByRole("button",{name:"Start film",exact:true}).click();
 await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeGreaterThan(.1);
 await page.getByRole("button",{name:"Pause film"}).click();
 await expect(page.locator("main")).toHaveAttribute("data-playing","false");
 await seek(page,7);await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-02");
 await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeCloseTo(7,1);
 for(const t of [2,9,15,22,28,35,42,49,55,62,69,75]){await seek(page,t);const img=page.getByTestId("visual-layer").last().locator("img");await expect.poll(()=>img.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);}
});
test("direct nested routes: live multiplane with prefixed assets, hybrid seek and static fallback",async({page})=>{
 const spatial:string[]=[];page.on("request",r=>{if(r.url().includes("/demo/spatial/"))spatial.push(new URL(r.url()).pathname);});
 await page.goto(mount+"/camera-lab/multiplane/");await decoded(page,"img");
 await page.getByRole("button",{name:"Activate spatial renderer"}).click();
 const renderer=page.getByTestId("spatial-renderer");
 await expect(renderer).toHaveAttribute("data-render-state","ready",{timeout:15000});
 await expect(renderer).toHaveAttribute("data-textures","2");
 expect(spatial).toContain(mount+"/demo/spatial/chair-foreground.png");
 expect(spatial).toContain(mount+"/demo/spatial/chair-background-padded.png");
 await page.goto(mount+"/cinema/spatial-study/");await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","study-photo-a");
 await seek(page,5);const fallback=page.getByTestId("spatial-scene-layer");
 await expect(fallback).toHaveAttribute("data-render-state","disabled");await expect(fallback.locator("img")).toHaveAttribute("src",mount+"/demo/images/09-chair.jpg");
 await expect.poll(()=>fallback.locator("img").evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});
test("direct camera lab and missing-media fallback remain safe under mount",async({page})=>{
 await page.goto(mount+"/camera-lab/");await decoded(page,"img");
 await page.route("**/demo/images/01-station.jpg",r=>r.abort());
 await page.goto(mount+"/cinema/");await expect(page.getByText("MEDIA UNAVAILABLE")).toBeVisible();
 await page.getByRole("button",{name:"Next scene"}).click();await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-02");
});
test("missing spatial layer on nested mounted route retains decoded fallback",async({page})=>{
 await page.route("**/demo/spatial/chair-foreground.png",r=>r.abort());
 await page.goto(mount+"/camera-lab/multiplane/");await page.getByRole("button",{name:"Activate spatial renderer"}).click();
 const renderer=page.getByTestId("spatial-renderer");
 await expect(renderer).toHaveAttribute("data-render-state","fallback",{timeout:15000});
 await expect.poll(()=>renderer.locator("img").evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});
test("mounted depth experiment: navigation, actual raw grid projection and deterministic camera seek",async({page})=>{
 const requests:string[]=[];const failures:string[]=[];
 page.on("request",r=>{if(r.url().includes("/demo/"))requests.push(new URL(r.url()).pathname);});
 page.on("response",r=>{if(r.status()>=400)failures.push(r.url()+" "+r.status());});
 await page.goto(mount+"/camera-lab/");await page.getByRole("link",{name:/Authored depth/}).click();
 await expect(page).toHaveURL(mount+"/camera-lab/depth-projection/");
 await expect(page.getByRole("heading",{name:"The shape of absence."})).toBeVisible();
 const preview=page.getByAltText("Grayscale visualization of authored positive depth grid");
 await expect(preview).toHaveAttribute("src",mount+"/demo/depth/chair-depth-preview.png");
 await expect.poll(()=>preview.evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 await page.getByRole("button",{name:"Activate both renderers"}).click();
 const depth=page.getByTestId("depth-pane"),planes=page.getByTestId("planes-pane");
 for(const pane of [depth,planes])await expect(pane).toHaveAttribute("data-render-state","ready",{timeout:15000});
 expect(requests).toContain(mount+"/demo/depth/chair-authored-depth.u16");
 expect(requests).toContain(mount+"/demo/spatial/chair-foreground.png");
 expect(requests).toContain(mount+"/demo/spatial/chair-background-padded.png");
 expect(requests.every(path=>path.startsWith(mount+"/demo/"))).toBe(true);
 await expect(depth).toHaveAttribute("data-vertices","43200");
 await expect(depth).toHaveAttribute("data-textures","2");
 await expect(planes).toHaveAttribute("data-textures","2");
 await seek(page,1.75,"Depth camera timeline");
 for(const pane of [depth,planes])await expect(pane).toHaveAttribute("data-rendered-time","1.750");
 await expect(depth).toHaveAttribute("data-camera-x","-0.120");
 expect(failures).toEqual([]);
});
test("direct nested mounted depth route: missing raw grid isolates failure, original remains decoded",async({page})=>{
 await page.route("**/demo/depth/chair-authored-depth.u16",r=>r.fulfill({status:404,body:"Unavailable"}));
 await page.goto(mount+"/camera-lab/depth-projection/");
 await page.getByRole("button",{name:"Activate both renderers"}).click();
 const depth=page.getByTestId("depth-pane"),planes=page.getByTestId("planes-pane");
 await expect(depth).toHaveAttribute("data-render-state","fallback",{timeout:15000});
 await expect(depth.getByRole("status")).toContainText("grid could not be loaded");
 await expect(depth.locator("img")).toHaveAttribute("src",mount+"/demo/images/09-chair.jpg");
 await expect.poll(()=>depth.locator("img").evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 await expect(planes).toHaveAttribute("data-render-state","ready",{timeout:15000});
});
test("direct mounted depth route without WebGL2 shows explicit fallback in both panes",async({page})=>{
 await page.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){if(type==="webgl2")return null;return Reflect.apply(native,this,[type,...args]);} as typeof native;});
 await page.goto(mount+"/camera-lab/depth-projection/");
 await page.getByRole("button",{name:"Activate both renderers"}).click();
 for(const pane of [page.getByTestId("depth-pane"),page.getByTestId("planes-pane")]){
  await expect(pane).toHaveAttribute("data-render-state","fallback",{timeout:15000});
  await expect(pane.getByRole("status")).toContainText("WebGL2 unavailable");
  await expect.poll(()=>pane.locator("img").evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 }
 await page.getByRole("combobox",{name:"Spatial preview quality"}).selectOption("economy");
 for(const pane of [page.getByTestId("depth-pane"),page.getByTestId("planes-pane")]){
  await expect(pane).toHaveAttribute("data-render-state","fallback");
  await expect.poll(()=>pane.locator("img").evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 }
});

test("mounted depth quality changes raster, not camera, geometry or reference pixels",async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto(mount+"/camera-lab/depth-projection/");
 const quality=page.getByRole("combobox",{name:"Spatial preview quality"});
 await expect(quality).toHaveValue("reference");
 await page.getByRole("button",{name:"Activate both renderers"}).click();
 const panes=[page.getByTestId("depth-pane"),page.getByTestId("planes-pane")];
 for(const pane of panes)await expect(pane).toHaveAttribute("data-render-state","ready",{timeout:15000});
 await seek(page,1.75,"Depth camera timeline");
 const reference=[];
 for(const pane of panes){
  await expect(pane).toHaveAttribute("data-rendered-time","1.750");
  const css=await pane.evaluate(el=>{const r=el.getBoundingClientRect();return {width:Math.round(r.width),height:Math.round(r.height),dpr:window.devicePixelRatio};});
  const ratio=Math.max(1,Math.min(1.5,css.dpr));
  const width=Math.floor(css.width*ratio),height=Math.floor(css.height*ratio);
  await expect(pane).toHaveAttribute("data-buffer-width",String(width));
  await expect(pane).toHaveAttribute("data-buffer-height",String(height));
  reference.push({css,width,height,pixels:await pane.locator("canvas").screenshot()});
 }
 await quality.selectOption("economy");
 await expect(page.getByText(/Economy: smaller drawing buffer, softer pixels/)).toBeVisible();
 for(let i=0;i<panes.length;i++){
  const pane=panes[i],r=reference[i];
  await expect(pane).toHaveAttribute("data-buffer-width",String(Math.floor(r.css.width*.5)));
  await expect(pane).toHaveAttribute("data-buffer-height",String(Math.floor(r.css.height*.5)));
  await expect(pane).toHaveAttribute("data-rendered-time","1.750");
  await expect(pane).toHaveAttribute("data-camera-x","-0.120");
  await expect(pane).toHaveAttribute("data-textures","2");
  expect((await pane.locator("canvas").screenshot()).equals(r.pixels)).toBe(false);
 }
 await expect(panes[0]).toHaveAttribute("data-vertices","43200");
 await expect(panes[0]).toHaveAttribute("data-triangles","84728");
 await quality.selectOption("reference");
 for(let i=0;i<panes.length;i++){
  const pane=panes[i],r=reference[i];
  await expect(pane).toHaveAttribute("data-buffer-width",String(r.width));
  await expect(pane).toHaveAttribute("data-buffer-height",String(r.height));
  expect((await pane.locator("canvas").screenshot()).equals(r.pixels)).toBe(true);
 }
 await page.setViewportSize({width:390,height:844});
 await expect.poll(async()=>Number(await panes[0].getAttribute("data-buffer-width"))).toBeLessThan(reference[0].width);
 await expect(quality).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await seek(page,5.25,"Depth camera timeline");
 for(const pane of panes){await expect(pane).toHaveAttribute("data-rendered-time","5.250");await expect(pane).toHaveAttribute("data-camera-x","0.120");}
});

test("mounted photographic camera control executes deterministic Ken Burns crop",async({page})=>{
 await page.goto(mount+"/camera-lab/");
 await page.getByRole("combobox",{name:"Camera preset"}).selectOption("ken-burns");
 const moving=page.getByTestId("camera-projected").locator("img");
 await seek(page,3.5,"Camera timeline");
 await expect(page.getByTestId("camera-scale")).toHaveText("1.100×");
 const mid=await moving.getAttribute("style");
 await expect(page.getByTestId("camera-static").locator("img")).toHaveAttribute("style",/scale\(1\)/);
 await seek(page,7,"Camera timeline");
 await expect(page.getByTestId("camera-scale")).toHaveText("1.160×");
 await seek(page,3.5,"Camera timeline");
 await expect(moving).toHaveAttribute("style",mid!);
 await expect.poll(()=>moving.evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});

test("mobile portrait mounted playback and hybrid scene controls remain usable",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto(mount+"/cinema/");
 await expect(page.getByRole("button",{name:"Play film"})).toBeInViewport();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.getByRole("button",{name:"Start film",exact:true}).click();
 await expect.poll(()=>page.locator("audio").evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeGreaterThan(.1);
 await page.getByRole("button",{name:"Pause film"}).click();
 await page.goto(mount+"/cinema/spatial-study/");await seek(page,5);
 const pane=page.getByTestId("spatial-scene-layer");
 await expect(pane).toHaveAttribute("data-render-state","disabled");
 await expect.poll(()=>pane.locator("img").evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

const gaussianPly="/demo/splats/ballroom-authored-gaussians.ply";
const gaussianPane=(page:Page)=>page.getByTestId("gaussian-renderer");
const assertMounted=(url:string)=>{const u=new URL(url);return u.origin===expectedOrigin&&u.pathname.startsWith(mount+"/");};
test("mounted Spark experiment is opt-in, exact original and downloadable PLY/license have mounted URLs",async({page,request})=>{
 const requests:string[]=[];page.on("request",r=>requests.push(r.url()));
 await page.goto(mount+"/camera-lab/");await page.getByRole("link",{name:/Gaussian splat/}).click();
 await expect(page).toHaveURL(mount+"/camera-lab/gaussian/");
 await expect(page.getByRole("heading",{name:"The empty ballroom."})).toBeVisible();
 await expect(page.getByText("MANUALLY AUTHORED / NOT REAL 3D RECONSTRUCTION")).toBeVisible();
 for(const id of ["gaussian-static","gaussian-image-plane","gaussian-renderer"]){
  const img=page.getByTestId(id).locator("img");
  await expect(img).toHaveAttribute("src",mount+"/demo/images/03-ballroom.jpg");
  await expect.poll(()=>img.evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 }
 await expect(gaussianPane(page)).toHaveAttribute("data-render-state","inactive");
 expect(requests.filter(url=>url.includes("ballroom-authored-gaussians.ply"))).toHaveLength(0);
 await expect(page.getByRole("link",{name:/Download the authored Gaussian PLY/})).toHaveAttribute("href",mount+gaussianPly);
 await expect(page.getByRole("link",{name:"Spark MIT license"})).toHaveAttribute("href",mount+"/licenses/spark-MIT.txt");
 const data=await request.get(mount+gaussianPly);
 expect(data.status()).toBe(200);expect((await data.body()).byteLength).toBe(1880572);
 const license=await request.get(mount+"/licenses/spark-MIT.txt");
 expect(license.status()).toBe(200);expect(await license.text()).toContain("MIT License");
});
test("mounted Spark genuine 27648 active splats, asynchronous repeated seek and local-only worker/WASM requests",async({page})=>{
 test.setTimeout(60000);
 const requests:string[]=[];const failures:string[]=[];
 page.on("request",r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 page.on("response",r=>{if(r.status()>=400)failures.push(r.url()+" "+r.status());});
 await page.goto(mount+"/camera-lab/gaussian/");
 await page.getByRole("button",{name:"Activate Gaussian renderer"}).click();
 const pane=gaussianPane(page);
 await expect(pane).toHaveAttribute("data-render-state","ready",{timeout:25000});
 await expect(pane).toHaveAttribute("data-splat-count","27648");await expect(pane).toHaveAttribute("data-active-splats","27648");
 await expect(pane).toHaveAttribute("data-draw-calls","1");await expect(pane).toHaveAttribute("data-triangles","55296");
 await seek(page,1.75,"Gaussian camera timeline");
 await expect(pane).toHaveAttribute("data-rendered-time","1.750",{timeout:15000});
 await expect(pane).toHaveAttribute("data-camera-x","-0.120");
 const a=await pane.locator("canvas").screenshot();
 await seek(page,5.25,"Gaussian camera timeline");
 await expect(pane).toHaveAttribute("data-rendered-time","5.250",{timeout:15000});
 await expect(pane).toHaveAttribute("data-camera-x","0.120");
 expect((await pane.locator("canvas").screenshot()).equals(a)).toBe(false);
 await seek(page,1.75,"Gaussian camera timeline");
 await expect(pane).toHaveAttribute("data-rendered-time","1.750",{timeout:15000});
 expect((await pane.locator("canvas").screenshot()).equals(a)).toBe(true);
 expect(requests).toContain(expectedOrigin+mount+gaussianPly);
 expect(requests.filter(url=>!assertMounted(url))).toEqual([]);expect(failures).toEqual([]);
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.getByRole("combobox",{name:"Gaussian preview quality"}).selectOption("economy");
 await seek(page,5,"Gaussian camera timeline");
 await expect(pane).toHaveAttribute("data-rendered-time","5.000",{timeout:15000});
 await expect(pane).toHaveAttribute("data-active-splats","27648");
});
test("mounted local PLY import validates and renders without uploading bytes or fetching authored PLY",async({page})=>{
 const requests:{url:string;method:string;body:string|null}[]=[];
 page.on("request",r=>{if(/^https?:/.test(r.url()))requests.push({url:r.url(),method:r.method(),body:r.postData()});});
 await page.goto(mount+"/camera-lab/gaussian/");
 await page.locator('input[type="file"]').setInputFiles({name:"invalid.ply",mimeType:"application/octet-stream",buffer:Buffer.alloc(120,1)});
 await expect(page.getByRole("status").filter({hasText:"PLY header"})).toBeVisible();await expect(page.getByTestId("gaussian-source")).toHaveText("AUTHORED BALLROOM");
 await page.locator('input[type="file"]').setInputFiles({name:"local-authored-test.ply",mimeType:"application/octet-stream",buffer:readFileSync("public"+gaussianPly)});
 await expect(page.getByRole("status").filter({hasText:"Compatible local file validated"})).toBeVisible();
 await expect(gaussianPane(page)).toHaveAttribute("data-source-kind","local");
 await page.getByRole("button",{name:"Activate Gaussian renderer"}).click();
 await expect(gaussianPane(page)).toHaveAttribute("data-render-state","ready",{timeout:25000});
 await expect(gaussianPane(page)).toHaveAttribute("data-active-splats","27648");
 expect(requests.filter(r=>r.url.includes("ballroom-authored-gaussians.ply"))).toEqual([]);
 // Next Link may prefetch with same-origin HEAD. Neither GET nor HEAD may transmit file bytes.
 expect(requests.filter(r=>!assertMounted(r.url)||!["GET","HEAD"].includes(r.method)||r.body!==null)).toEqual([]);
 await page.getByRole("button",{name:"Return to authored ballroom"}).click();
 await expect(gaussianPane(page)).toHaveAttribute("data-render-state","inactive");
});
test("mounted Spark missing PLY gives decoded static fallback",async({page})=>{
 await page.route("**/demo/splats/ballroom-authored-gaussians.ply",r=>r.fulfill({status:404,body:"Unavailable"}));
 await page.goto(mount+"/camera-lab/gaussian/");
 await page.getByRole("button",{name:"Activate Gaussian renderer"}).click();
 const pane=gaussianPane(page);await expect(pane).toHaveAttribute("data-render-state","fallback",{timeout:20000});
 await expect(pane.getByRole("status")).toContainText("PLY could not be loaded");
 await expect(pane.locator("img")).toHaveAttribute("src",mount+"/demo/images/03-ballroom.jpg");
 await expect.poll(()=>pane.locator("img").evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});
test("mounted Spark blocked WebGL2 shows explicit fallback and does not request PLY",async({page})=>{
 const requests:string[]=[];page.on("request",r=>requests.push(r.url()));
 await page.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){if(type==="webgl2")return null;return Reflect.apply(native,this,[type,...args]);} as typeof native;});
 await page.goto(mount+"/camera-lab/gaussian/");await page.getByRole("button",{name:"Activate Gaussian renderer"}).click();
 const pane=gaussianPane(page);await expect(pane).toHaveAttribute("data-render-state","fallback",{timeout:15000});
 await expect(pane.getByRole("status")).toContainText("WebGL2 unavailable");
 await expect.poll(()=>pane.locator("img").evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 await expect(page.getByRole("button",{name:"Play Gaussian camera"})).toBeDisabled();
 expect(requests.filter(url=>url.includes("ballroom-authored-gaussians.ply"))).toEqual([]);
});

test("anonymous live deployment is the exact workflow artifact",async({request})=>{
 test.skip(!live,"Local mounted artifact is not a Pages deployment");
 const sha=process.env.PM_PAGES_EXPECTED_SHA;
 expect(sha).toMatch(/^[a-f0-9]{40}$/);
 const response=await request.get(`${mount}/release.json?verify=${sha}`);
 expect(response.status()).toBe(200);
 expect(await response.json()).toMatchObject({commit:sha});
});

test("mounted native video E has exact published assets, download paths and no rooted requests",async({page,request})=>{
 const requests:string[]=[];const failures:string[]=[];
 page.on("request",r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 page.on("response",r=>{if(r.status()>=400)failures.push(r.url()+" "+r.status());});
 await page.goto(mount+"/camera-lab/");await page.getByRole("link",{name:/Native video/}).click();
 await expect(page).toHaveURL(mount+"/camera-lab/video/");
 await expect(page.getByRole("heading",{name:"The ballroom in time."})).toBeVisible();
 for(const id of ["video-static","video-image-plane","native-video-pane"]){
  const img=page.getByTestId(id).locator("img");
  await expect(img).toHaveAttribute("src",mount+"/demo/images/03-ballroom.jpg");
  await expect.poll(()=>img.evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 }
 const clips=[["mp4","71638d95705824d6f9479d90f92e91f12f56842a27fd741ffeb2a2dc0307d402"],["webm","8a8672ac7fbb1c41e858ac4aad26ba0969d295940a4cb860a9eee65a0acc3e18"]] as const;
 for(const [extension,sha] of clips){
  const url=mount+"/demo/video/ballroom-prepared-camera."+extension;
  await expect(page.getByRole("link",{name:new RegExp(extension+" sample","i")})).toHaveAttribute("href",url);
  const response=await request.get(url);
  expect(response.status()).toBe(200);
  expect(createHash("sha256").update(await response.body()).digest("hex")).toBe(sha);
 }
 expect(requests.filter(url=>url.includes("/demo/video/ballroom-prepared-camera."))).toHaveLength(0);
 await page.getByRole("button",{name:"Activate native video"}).click();
 const pane=page.getByTestId("native-video-pane");
 await expect(pane).toHaveAttribute("data-render-state","ready",{timeout:20000});
 expect(requests.some(url=>url.startsWith(expectedOrigin+mount+"/demo/video/ballroom-prepared-camera."))).toBe(true);
 expect(requests.filter(url=>!assertMounted(url))).toEqual([]);expect(failures).toEqual([]);
});

test("same-shot B/C mounted asset integrity and navigation from A, D and E",async({page,request})=>{
 const requests:string[]=[];const failures:string[]=[];
 page.on("request",r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 page.on("response",r=>{if(r.status()>=400)failures.push(r.url()+" "+r.status());});
 const route=mount+"/camera-lab/ballroom-spatial/";
 for(const from of ["/camera-lab/","/camera-lab/gaussian/","/camera-lab/video/"]){
  await page.goto(mount+from);
  await page.getByRole("link",{name:/Same-shot ballroom|BALLROOM B \+ C|B \+ C \/ same-shot ballroom/i}).first().click();
  await expect(page).toHaveURL(route);
 }
 const panes=["ballroom-static","ballroom-planes","ballroom-depth"];
 for(const id of panes){const img=page.getByTestId(id).locator("img");await expect(img).toHaveAttribute("src",mount+"/demo/images/03-ballroom.jpg");await expect.poll(()=>img.evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBe(960);}
 const preview=page.getByAltText("Grayscale visualization of authored ballroom depth");
 await expect(preview).toHaveAttribute("src",mount+"/demo/ballroom/ballroom-depth-preview.png");
 await expect.poll(()=>preview.evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBe(240);
 for(const [file,sha] of [["ballroom-authored-depth.u16","469dea815247ce5cc8328d73fc700bb36cc9ed8e65630753b2b9f66f8a0dab21"],["ballroom-depth-preview.png","e7153634779c2f1275cecf0f5afaea046e69432154403c04845cc2ccb45b73af"]]){
  const response=await request.get(mount+"/demo/ballroom/"+file);expect(response.status()).toBe(200);expect(createHash("sha256").update(await response.body()).digest("hex")).toBe(sha);
 }
 expect(requests.filter(url=>url.includes("ballroom-authored-depth.u16"))).toHaveLength(0);
 await page.getByRole("button",{name:"Activate ballroom renderers"}).click();
 for(const id of panes.slice(1))await expect(page.getByTestId(id)).toHaveAttribute("data-render-state","ready",{timeout:20000});
 expect(requests).toContain(expectedOrigin+mount+"/demo/ballroom/ballroom-authored-depth.u16");
 expect(requests.filter(url=>!assertMounted(url))).toEqual([]);expect(failures).toEqual([]);
});

test("same-shot B/C blocked WebGL2 preserves mounted original without a depth fetch",async({page})=>{
 const requests:string[]=[];page.on("request",r=>requests.push(r.url()));
 await page.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){if(type==="webgl2")return null;return Reflect.apply(native,this,[type,...args]);} as typeof native;});
 await page.goto(mount+"/camera-lab/ballroom-spatial/");await page.getByRole("button",{name:"Activate ballroom renderers"}).click();
 for(const id of ["ballroom-planes","ballroom-depth"]){const pane=page.getByTestId(id);await expect(pane).toHaveAttribute("data-render-state","fallback");await expect(pane.getByRole("status")).toContainText("WebGL2 unavailable");await expect(pane.locator("img")).toHaveAttribute("src",mount+"/demo/images/03-ballroom.jpg");await expect.poll(()=>pane.locator("img").evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBe(960);}
 expect(requests.filter(url=>url.includes("ballroom-authored-depth.u16"))).toHaveLength(0);
 await expect(page.getByRole("button",{name:"Play ballroom camera"})).toBeDisabled();
});

test("NOIR and preserved GUIDE have exact public media bytes and only mounted bodyless requests",async({page,request})=>{
 const requests:{url:string;method:string;body:string|null}[]=[];const failures:string[]=[];
 page.on("request",r=>{if(/^https?:/.test(r.url()))requests.push({url:r.url(),method:r.method(),body:r.postData()});});
 page.on("response",r=>{if(r.status()>=400)failures.push(r.url()+" "+r.status());});
 await page.goto(mount+"/cinema/");
 const audio=page.locator("audio"),select=page.getByRole("combobox",{name:"Narration track"});
 await expect(select).toHaveValue("noir-track");
 for(const [track,sha] of [["noir-track","424e29c56e96ccffe0f3f9b565b7e51bd1e612c702b579aceba0ed0ad2a193d6"],["guide-track","503a63f755d8bf4362318734994c2adbb4fdb26149077c3e94cd4ea8243347cb"]]){
  const path=mount+"/demo/audio/"+track+".mp3";
  const response=await request.get(path);expect(response.status()).toBe(200);expect(createHash("sha256").update(await response.body()).digest("hex")).toBe(sha);
  if(track==="guide-track")await select.selectOption(track);
  await expect(audio).toHaveAttribute("src",path);await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).readyState)).toBeGreaterThanOrEqual(2);
  expect(requests.some(r=>r.url===expectedOrigin+path)).toBe(true);
 }
 expect(requests.filter(r=>!assertMounted(r.url)||!["GET","HEAD"].includes(r.method)||r.body!==null)).toEqual([]);expect(failures).toEqual([]);
});
