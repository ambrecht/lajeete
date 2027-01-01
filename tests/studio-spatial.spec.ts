import {expect,test,type Page,type BrowserContext} from "@playwright/test";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {importStudioZip} from "../src/engine/studio-zip";
const photos=[{name:"Station.jpg",mimeType:"image/jpeg",buffer:readFileSync("public/demo/images/01-station.jpg")},{name:"Ballroom.jpg",mimeType:"image/jpeg",buffer:readFileSync("public/demo/images/03-ballroom.jpg")}];
const audio={name:"Original synthetic guide.mp3",mimeType:"audio/mpeg",buffer:readFileSync("public/demo/audio/guide-track.mp3")};
const digest=(a:Buffer)=>createHash("sha256").update(a).digest("hex");
const raster=(p:Page)=>p.getByTestId("studio-raster"),display=(p:Page)=>p.getByTestId("studio-display");
async function exactPixels(p:Page,id="studio-raster"){return p.getByTestId(id).evaluate(async el=>{const c=el as HTMLCanvasElement,g=c.getContext("2d")!,bytes=Uint8Array.from(g.getImageData(0,0,c.width,c.height).data),hash=await crypto.subtle.digest("SHA-256",bytes);return c.width+"x"+c.height+":"+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");});}
async function screenshot(p:Page){await p.evaluate(()=>window.scrollTo(0,0));await p.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));return p.getByTestId("studio-stage").screenshot();}
async function slider(page:Page,name:string,value:number){await page.getByRole("slider",{name,exact:true}).evaluate((el,v)=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;setter.call(el,String(v));el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));},value);}
async function seek(page:Page,t:number){await slider(page,"Studio preview timeline",t);await expect(raster(page)).toHaveAttribute("data-render-state","ready");await expect(raster(page)).toHaveAttribute("data-rendered-time",t.toFixed(3));await expect(display(page)).toHaveAttribute("data-rendered-time",t.toFixed(3));}
async function create(page:Page,mounted=false){
 await page.goto(mounted?"/lajeete/studio/":"/studio");await expect(page.getByRole("status").filter({hasText:"Select your own photographs"})).toBeVisible();
 await page.getByLabel("Import photographs").setInputFiles(photos);await expect(page.getByRole("status").filter({hasText:"Photographs imported locally"})).toBeVisible({timeout:20000});
 await page.getByTestId("studio-scene").first().click();await page.getByLabel("Scene transition",{exact:true}).selectOption("dissolve");await page.getByLabel("Dissolve duration").fill(".8");
 await page.getByTestId("studio-scene").nth(1).click();await page.getByLabel("Scene rendering").selectOption("spatial");
}
async function supported(page:Page){return page.evaluate(()=>{const c=document.createElement("canvas"),g=c.getContext("webgl2"),ok=!!g;g?.getExtension("WEBGL_lose_context")?.loseContext();return ok;});}
async function activate(page:Page,browserName:string,t:number){
 const actual=browserName==="chromium"||await supported(page);await page.getByRole("button",{name:"Activate spatial preview"}).click();await seek(page,t);
 await expect(raster(page)).toHaveAttribute("data-spatial-state",actual?"ready":"fallback",{timeout:20000});
 if(actual){await expect(raster(page)).toHaveAttribute("data-spatial-draw-calls","2");await expect(raster(page)).toHaveAttribute("data-spatial-geometries","2");await expect(raster(page)).toHaveAttribute("data-spatial-textures","1");}
 else await expect(page.getByTestId("studio-spatial-status")).toContainText("WebGL2 unavailable");
 return actual;
}
async function save(page:Page){await page.getByRole("button",{name:"Save project"}).click();await expect(page.getByRole("status").filter({hasText:"Saved locally: original media"})).toBeVisible({timeout:20000});}
async function zip(page:Page){const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Export ZIP"}).click()]);const p=await download.path();if(!p)throw Error("No archive");return readFileSync(p);}
function audit(context:BrowserContext,origin:string,mounted=false){const bad:string[]=[];context.on("request",r=>{if(/^https?:/.test(r.url())&&(new URL(r.url()).origin!==origin||!["GET","HEAD"].includes(r.method())||r.postData()!==null||(mounted&&!new URL(r.url()).pathname.startsWith("/lajeete/"))))bad.push(r.method()+" "+r.url());});return bad;}
test("actual own-photo authored spatial recipe, 2D→spatial dissolve, undo, local save and fresh ZIP replay",async({page,browser,browserName},testInfo)=>{
 test.setTimeout(80000);const origin=new URL(testInfo.project.use.baseURL!).origin,network=audit(page.context(),origin,!!testInfo.config.metadata.pagesMount);await create(page,!!testInfo.config.metadata.pagesMount);
 await page.getByLabel("Import audio").setInputFiles(audio);await expect(page.getByRole("status").filter({hasText:"Audio imported locally"})).toBeVisible();
 await slider(page,"Foreground left",.15);await slider(page,"Foreground width",.5);await slider(page,"Foreground distance",2.8);await slider(page,"Background distance",6.2);await slider(page,"Start world camera X",-.12);await slider(page,"End world camera X",.12);
 await page.getByRole("button",{name:"Undo edit"}).click();await expect(page.getByRole("slider",{name:"End world camera X"})).toHaveValue("0.08");await slider(page,"End world camera X",.12);
 await seek(page,5.25);await expect(raster(page)).toHaveAttribute("data-spatial-state","fallback");await expect(page.getByTestId("studio-spatial-status")).toContainText("Spatial preview off");
 const still=await exactPixels(page),actual=await activate(page,browserName,5.25);
 if(actual){expect(await exactPixels(page)).not.toBe(still);await expect(raster(page)).toHaveAttribute("data-spatial-active-count","1");}
 else expect(await exactPixels(page)).toBe(still);
 await seek(page,3.0);await page.getByRole("button",{name:"Play Studio preview"}).click();
 await expect.poll(async()=>page.evaluate(()=>{const e=document.querySelector('[data-testid="studio-raster"]') as HTMLCanvasElement|null,t=Number(e?.dataset.renderedTime);return t>=3.2&&t<4&&e?.dataset.spatialState!==undefined&&e.dataset.spatialState!=="none";}),{timeout:10000,intervals:[50,50,100]}).toBe(true);
 await page.getByRole("button",{name:"Pause Studio preview"}).click();
 await seek(page,3.6);await expect(page.getByTestId("studio-stage")).toHaveAttribute("data-layer-count","2");expect(Number(await page.getByTestId("studio-preview-layer").last().getAttribute("data-opacity"))).toBeCloseTo(.5,2);
 if(actual)await expect(raster(page)).toHaveAttribute("data-spatial-state","ready");const dissolve=await exactPixels(page);
 await seek(page,4.5);const left=await exactPixels(page);
 if(actual){const x=Number(await raster(page).getAttribute("data-spatial-camera-x"));expect(x).toBeLessThan(0);expect(Math.abs(Number(await raster(page).getAttribute("data-spatial-relative-projection")))).toBeGreaterThan(.001);}
 await seek(page,6.5);const right=await exactPixels(page);if(actual){expect(right).not.toBe(left);expect(Number(await raster(page).getAttribute("data-spatial-camera-x"))).toBeGreaterThan(0);}else expect(right).toBe(left);
 await seek(page,4.5);expect(await exactPixels(page)).toBe(left);const displayLeft=await exactPixels(page,"studio-display"),shot=await screenshot(page);
 await seek(page,3.6);expect(await exactPixels(page)).toBe(dissolve);
 await seek(page,1);await expect(raster(page)).toHaveAttribute("data-spatial-state","none");if(actual){await expect(raster(page)).toHaveAttribute("data-last-spatial-disposal-textures","0");await expect(raster(page)).toHaveAttribute("data-last-spatial-disposal-geometries","0");}
 await seek(page,4.5);if(actual)await expect(raster(page)).toHaveAttribute("data-spatial-state","ready");expect(await exactPixels(page)).toBe(left);
 await save(page);const bytes=await zip(page),data=await importStudioZip(new Blob([Uint8Array.from(bytes)])),r=data.project.scenes[1].spatial!;
 if(process.env.PM_SPATIAL_AUTHOR_ARTIFACT==="1"){writeFileSync("artifacts/Studio-Spatial-Author-Roundtrip.zip",bytes);await page.screenshot({path:"artifacts/Studio-Spatial-Author-Roundtrip.png",fullPage:true});}
 expect(data.project.schemaVersion).toBe(3);expect(r.foreground.left).toBeCloseTo(.15,2);expect(r.foreground.width).toBeCloseTo(.5,2);expect(r.nearM).toBeCloseTo(2.8,2);expect(r.farM).toBeCloseTo(6.2,2);expect(r.camera.keyframes.map(k=>k.pose.position[0])).toEqual([-.12,.12]);expect(data.project.assets.map(a=>a.sha256).sort()).toEqual([...photos,audio].map(x=>digest(x.buffer)).sort());
 await page.reload();await expect(page.getByRole("status").filter({hasText:"Saved project restored locally"})).toBeVisible();await page.getByRole("button",{name:"Activate spatial preview"}).click();await seek(page,4.5);if(actual)await expect(raster(page)).toHaveAttribute("data-spatial-state","ready");expect(await exactPixels(page)).toBe(left);expect(await exactPixels(page,"studio-display")).toBe(displayLeft);expect((await screenshot(page)).equals(shot)).toBe(true);
 const fresh=await browser.newContext({viewport:page.viewportSize()!,deviceScaleFactor:await page.evaluate(()=>devicePixelRatio),acceptDownloads:true});const net2=audit(fresh,origin,!!testInfo.config.metadata.pagesMount),p=await fresh.newPage();
 try{await p.goto(page.url());await expect(p.getByRole("status").filter({hasText:"Select your own photographs"})).toBeVisible();await p.getByLabel("Import Studio project ZIP").setInputFiles({name:"spatial.zip",mimeType:"application/zip",buffer:bytes});await expect(p.getByRole("status").filter({hasText:"Archive verified"})).toBeVisible({timeout:20000});await p.getByRole("button",{name:"Replace active project from ZIP"}).click();await expect(p.getByRole("status").filter({hasText:"Verified archive imported and saved atomically"})).toBeVisible({timeout:20000});
  await p.getByRole("button",{name:"Activate spatial preview"}).click();await seek(p,4.5);if(actual)await expect(raster(p)).toHaveAttribute("data-spatial-state","ready");expect(await exactPixels(p)).toBe(left);expect(await exactPixels(p,"studio-display")).toBe(displayLeft);expect((await screenshot(p)).equals(shot)).toBe(true);expect(await zip(p)).toEqual(bytes);
  await p.getByRole("button",{name:"Play Studio preview"}).click();await expect.poll(async()=>Number(await p.getByTestId("studio-stage").getAttribute("data-time"))).toBeGreaterThan(4.8);await p.getByRole("button",{name:"Pause Studio preview"}).click();expect(net2).toEqual([]);
 }finally{await fresh.close();}
 expect(network).toEqual([]);console.log(`${browserName}: authored spatial Studio ${actual?"actual 2-plane WebGL2":"actual unsupported still fallback"}, mixed timeline and exact source/recipe/visual ZIP replay`);
});
test("real context loss releases active local geometry, static original preserved, retry and reduced motion mobile",async({page,browserName},testInfo)=>{
 await page.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;const contexts:WebGL2RenderingContext[]=[];(window as any).__studioGL=contexts;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){const result=Reflect.apply(native,this,[type,...args]);if(type==="webgl2"&&result)contexts.push(result as WebGL2RenderingContext);return result;} as typeof native;
 const state={created:[] as string[],revoked:[] as string[]};(window as any).__studioGpuUrls=state;const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
 URL.createObjectURL=obj=>{const url=create(obj);if(obj instanceof Blob&&obj.type.startsWith("image/"))state.created.push(url);return url;};URL.revokeObjectURL=url=>{if(state.created.includes(url))state.revoked.push(url);revoke(url);};
 });
 await page.setViewportSize({width:390,height:844});await create(page,!!testInfo.config.metadata.pagesMount);await seek(page,5.25);const still=await exactPixels(page),beforeImage=await raster(page).evaluate(el=>(el as HTMLCanvasElement).toDataURL("image/png")),actual=await activate(page,browserName,5.25);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);if(!actual)return;
 const gpuUrl=await page.evaluate(()=>((window as any).__studioGpuUrls.created as string[]).at(-1));expect(gpuUrl).toBeTruthy();
 const lost=await page.evaluate(()=>{const g=((window as any).__studioGL as WebGL2RenderingContext[]).at(-1);const ext=g?.getExtension("WEBGL_lose_context");if(!ext)return false;ext.loseContext();return true;});
 if(!lost){if(browserName==="chromium")throw Error("Expected context loss extension");return;}
 await expect(raster(page)).toHaveAttribute("data-spatial-state","fallback");await expect(page.getByTestId("studio-spatial-status")).toContainText("context lost");await expect.poll(()=>page.evaluate(url=>((window as any).__studioGpuUrls.revoked as string[]).includes(url),gpuUrl!)).toBe(true);const afterImage=await raster(page).evaluate(el=>(el as HTMLCanvasElement).toDataURL("image/png"));if(await exactPixels(page)!==still){writeFileSync("artifacts/spatial-fallback-before.png",Buffer.from(beforeImage.split(",")[1],"base64"));writeFileSync("artifacts/spatial-fallback-after.png",Buffer.from(afterImage.split(",")[1],"base64"));}expect(await exactPixels(page)).toBe(still);
 await page.getByRole("button",{name:"Release spatial preview"}).click();await page.getByRole("button",{name:"Activate spatial preview"}).click();await expect(raster(page)).toHaveAttribute("data-spatial-state","ready",{timeout:20000});
 await page.emulateMedia({reducedMotion:"reduce"});await expect(raster(page)).toHaveAttribute("data-spatial-state","fallback");await expect(page.getByTestId("studio-spatial-status")).toContainText("Reduced motion");expect(await exactPixels(page)).toBe(still);
 await page.getByRole("region",{name:"Studio film preview"}).focus();await page.keyboard.press("ArrowRight");await expect(raster(page)).toHaveAttribute("data-rendered-time","5.500");expect(await exactPixels(page)).toBe(still);
});
test("actual unsupported WebGL2 uses matched local original, no fake spatial geometry",async({page},testInfo)=>{
 await page.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){if(type==="webgl2")return null;return Reflect.apply(native,this,[type,...args]);} as typeof native;});
 await create(page,!!testInfo.config.metadata.pagesMount);await seek(page,5.25);const before=await exactPixels(page);await page.getByRole("button",{name:"Activate spatial preview"}).click();await expect(raster(page)).toHaveAttribute("data-spatial-state","fallback");await expect(page.getByTestId("studio-spatial-status")).toContainText("WebGL2 unavailable");await expect(raster(page)).toHaveAttribute("data-spatial-draw-calls","0");expect(await exactPixels(page)).toBe(before);
});


test("missing independent GPU copy retains exact original and source ZIP; explicit retry recovers",async({page,browserName},testInfo)=>{
 await create(page,!!testInfo.config.metadata.pagesMount);await save(page);await seek(page,5.25);const still=await exactPixels(page),archive=await zip(page);
 const realSupport=browserName==="chromium"||await supported(page);
 if(!realSupport){await page.getByRole("button",{name:"Activate spatial preview"}).click();await expect(raster(page)).toHaveAttribute("data-spatial-state","fallback");expect(await exactPixels(page)).toBe(still);expect(await zip(page)).toEqual(archive);return;}
 await page.evaluate(()=>{const create=URL.createObjectURL.bind(URL);(window as any).__restoreCreate=()=>{URL.createObjectURL=create};URL.createObjectURL=(obj)=>obj instanceof Blob&&obj.type.startsWith("image/")?"blob:missing-studio-gpu-source":create(obj);});
 await page.getByRole("button",{name:"Activate spatial preview"}).click();await expect(raster(page)).toHaveAttribute("data-spatial-state","fallback",{timeout:20000});await expect(page.getByTestId("studio-spatial-status")).toContainText("Original photograph retained");expect(await exactPixels(page)).toBe(still);expect(await zip(page)).toEqual(archive);
 await page.evaluate(()=>{(window as any).__restoreCreate()});await page.getByRole("button",{name:"Release spatial preview"}).click();await page.getByRole("button",{name:"Activate spatial preview"}).click();await expect(raster(page)).toHaveAttribute("data-spatial-state","ready",{timeout:20000});expect(await exactPixels(page)).not.toBe(still);
});
