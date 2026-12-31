import {expect,test,type Page} from "@playwright/test";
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
 const audio=page.locator("audio");await expect(audio).toHaveAttribute("src",mount+"/demo/audio/guide-track.mp3");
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

test("anonymous live deployment is the exact workflow artifact",async({request})=>{
 test.skip(!live,"Local mounted artifact is not a Pages deployment");
 const sha=process.env.PM_PAGES_EXPECTED_SHA;
 expect(sha).toMatch(/^[a-f0-9]{40}$/);
 const response=await request.get(`${mount}/release.json?verify=${sha}`);
 expect(response.status()).toBe(200);
 expect(await response.json()).toMatchObject({commit:sha});
});
