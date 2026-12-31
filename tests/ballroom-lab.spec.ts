import {expect,test,type Page} from "@playwright/test";
const path=(testInfo: import("@playwright/test").TestInfo,route:string)=>testInfo.config.metadata.pagesMount?"/lajeete"+route+"/":route;
const panes=(p:Page)=>[p.getByTestId("ballroom-planes"),p.getByTestId("ballroom-depth")];
async function seek(page:Page,t:number){await page.getByRole("slider",{name:"Ballroom camera timeline"}).evaluate((el,v)=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;setter.call(el,String(v));el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));},t);}
async function activate(page:Page,browser:string){
 const supported=await page.evaluate(()=>{const canvas=document.createElement("canvas"),gl=canvas.getContext("webgl2"),ok=!!gl;gl?.getExtension("WEBGL_lose_context")?.loseContext();return ok;});
 await page.getByRole("button",{name:"Activate ballroom renderers"}).click();
 const ready=browser==="chromium"||supported;
 for(const p of panes(page)){await expect(p).toHaveAttribute("data-render-state",ready?"ready":"fallback",{timeout:20000});if(!ready){await expect(p.getByRole("status")).toContainText("WebGL2 unavailable");await expect(p.locator("img")).toBeVisible();}}
 if(!ready)console.log(`${browser}: actual WebGL2 unavailable, both ballroom stills retained`);return ready;
}
test("same-shot B/C experimental route, no activation or depth request by default",async({page},testInfo)=>{
 const requests:string[]=[];page.on("request",r=>requests.push(r.url()));await page.goto(path(testInfo,"/camera-lab"));await page.getByRole("link",{name:/Same-shot ballroom/}).click();await expect(page.getByRole("heading",{name:"One room, five surfaces."})).toBeVisible();
 for(const p of [page.getByTestId("ballroom-static"),...panes(page)])await expect(p.locator("img")).toHaveAttribute("src",/\/demo\/images\/03-ballroom\.jpg/);
 for(const p of panes(page)){await expect(p).toHaveAttribute("data-render-state","inactive");await expect(p.locator("canvas")).toHaveCount(0);}expect(requests.filter(u=>u.includes("ballroom-authored-depth.u16"))).toHaveLength(0);
});
test("actual five plane draws vs one depth draw and independent exact seek",async({page,browserName},testInfo)=>{
 await page.goto(path(testInfo,"/camera-lab/ballroom-spatial"));if(!await activate(page,browserName))return;const [b,c]=panes(page);await expect(b).toHaveAttribute("data-geometries","5");await expect(b).toHaveAttribute("data-draw-calls","5");await expect(c).toHaveAttribute("data-geometries","1");await expect(c).toHaveAttribute("data-draw-calls","1");await expect(c).toHaveAttribute("data-vertices","43200");await expect(b).toHaveAttribute("data-triangles","84228");await expect(c).toHaveAttribute("data-triangles","85202");
 for(const p of [b,c]){await expect(p).toHaveAttribute("data-textures","1");expect(Number(await p.getAttribute("data-triangles"))+Number(await p.getAttribute("data-omitted-triangles"))).toBe(85562);}
 await seek(page,1.75);for(const p of [b,c]){await expect(p).toHaveAttribute("data-rendered-time","1.750");await expect(p).toHaveAttribute("data-camera-x","-0.120");}
 const left=await Promise.all([b,c].map(p=>p.locator("canvas").screenshot()));expect(left[0].equals(left[1])).toBe(false);
 await seek(page,5.25);for(const p of [b,c]){await expect(p).toHaveAttribute("data-rendered-time","5.250");await expect(p).toHaveAttribute("data-camera-x","0.120");}
 for(const [i,p] of [b,c].entries())expect((await p.locator("canvas").screenshot()).equals(left[i])).toBe(false);
 await seek(page,1.75);for(const [i,p] of [b,c].entries()){await expect(p).toHaveAttribute("data-rendered-time","1.750");expect((await p.locator("canvas").screenshot()).equals(left[i])).toBe(true);}
 console.log(`${browserName}: real ballroom B five independent draws (${await b.getAttribute("data-triangles")} faces) vs C one depth draw (${await c.getAttribute("data-triangles")} faces), exact repeat seek pixels`);
});
test("mobile reduced motion, keyboard resize economy and release",async({page,browserName},testInfo)=>{
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:"reduce"});await page.goto(path(testInfo,"/camera-lab/ballroom-spatial"));const actual=await activate(page,browserName);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);await expect(page.getByRole("status").filter({hasText:"Reduced-motion preference"})).toBeVisible();if(!actual)return;
 await seek(page,5.25);for(const p of panes(page)){await expect(p).toHaveAttribute("data-rendered-time","5.250");await expect(p).toHaveAttribute("data-camera-x","0.000");}
 await page.emulateMedia({reducedMotion:"no-preference"});for(const p of panes(page))await expect(p).toHaveAttribute("data-camera-x","0.120");
 const [b]=panes(page),width=Number(await b.getAttribute("data-buffer-width"));await page.getByRole("combobox",{name:"Ballroom preview quality"}).selectOption("economy");await expect.poll(async()=>Number(await b.getAttribute("data-buffer-width"))).toBeLessThan(width);
 await page.locator("h1").click();await page.keyboard.press("ArrowLeft");for(const p of panes(page))await expect(p).toHaveAttribute("data-rendered-time","5.000");
 await page.getByRole("button",{name:"Release ballroom renderers"}).click();for(const p of panes(page)){await expect(p).toHaveAttribute("data-render-state","inactive");await expect(p).toHaveAttribute("data-disposed-textures","0");await expect(p).toHaveAttribute("data-disposed-geometries","0");await expect(p.locator("canvas")).toHaveCount(0);}
});
test("independent missing depth grid preserves B and same original C fallback",async({page,browserName},testInfo)=>{
 await page.route("**/demo/ballroom/ballroom-authored-depth.u16",r=>r.fulfill({status:404,body:"Unavailable"}));await page.goto(path(testInfo,"/camera-lab/ballroom-spatial"));await page.getByRole("button",{name:"Activate ballroom renderers"}).click();const [b,c]=panes(page);await expect(c).toHaveAttribute("data-render-state","fallback",{timeout:20000});await expect(c.locator("img")).toHaveAttribute("src",/03-ballroom\.jpg/);if(browserName==="chromium"){await expect(b).toHaveAttribute("data-render-state","ready");await expect(c.getByRole("status")).toContainText("depth grid could not be loaded");}
});
test("context loss isolates C, B continues, explicit retry",async({page,browserName},testInfo)=>{
 await page.goto(path(testInfo,"/camera-lab/ballroom-spatial"));if(!await activate(page,browserName))return;const [b,c]=panes(page);const lost=await c.locator("canvas").evaluate(el=>{const ext=(el as HTMLCanvasElement).getContext("webgl2")?.getExtension("WEBGL_lose_context");if(!ext)return false;ext.loseContext();return true;});
 if(!lost){if(browserName==="chromium")throw Error("Expected Chromium loss extension");return;}
 await expect(c).toHaveAttribute("data-render-state","fallback");await expect(c.getByRole("status")).toContainText("context lost");await expect(c.locator("img")).toBeVisible();await expect(b).toHaveAttribute("data-render-state","ready");await seek(page,1.75);await expect(b).toHaveAttribute("data-rendered-time","1.750");
 await page.getByRole("button",{name:"Retry ballroom renderers"}).click();for(const p of [b,c])await expect(p).toHaveAttribute("data-render-state","ready",{timeout:20000});
});
