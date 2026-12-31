import {expect,test,type Page} from "@playwright/test";
const depth=(p:Page)=>p.getByTestId("depth-pane"),planes=(p:Page)=>p.getByTestId("planes-pane");
async function seek(page:Page,value:number){await page.getByRole("slider",{name:"Depth camera timeline"}).evaluate((el,v)=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;setter.call(el,String(v));el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));},value);}
async function activate(page:Page,browser:string){
  const supported=await page.evaluate(()=>{const canvas=document.createElement("canvas");const gl=canvas.getContext("webgl2");const ok=!!gl;gl?.getExtension("WEBGL_lose_context")?.loseContext();return ok;});
  await page.getByRole("button",{name:"Activate both renderers"}).click();
  for(const p of [depth(page),planes(page)])await expect(p).toHaveAttribute("data-render-state",browser==="chromium"||supported?"ready":"fallback",{timeout:15000});
  if(browser!=="chromium"&&!supported){await expect(depth(page).getByRole("status")).toContainText("WebGL2 unavailable");await expect(planes(page).getByRole("status")).toContainText("WebGL2 unavailable");console.log(`Observed unsupported WebGL2 in ${browser}; matched stills verified`);return false;}
  return true;
}
test("authored depth comparison reachable and opt-in",async({page})=>{
  await page.goto("/camera-lab");await page.getByRole("link",{name:/Authored depth/}).click();
  await expect(page.getByRole("heading",{name:"The shape of absence."})).toBeVisible();await expect(page.getByText("MANUAL DEPTH FIELD / NOT AI INFERENCE")).toBeVisible();
  for(const p of [depth(page),planes(page)]){await expect(p).toHaveAttribute("data-render-state","inactive");await expect(p.locator("canvas")).toHaveCount(0);await expect(p.locator("img")).toBeVisible();}
  await expect(page.getByAltText("Grayscale visualization of authored positive depth grid")).toBeVisible();
});
test("real mesh, same camera as planes, gaps, and repeat seek pixel determinism",async({page,browserName})=>{
  await page.goto("/camera-lab/depth-projection");if(!await activate(page,browserName))return;
  await expect(depth(page)).toHaveAttribute("data-vertices","43200");await expect(depth(page)).toHaveAttribute("data-geometries","2");await expect(depth(page)).toHaveAttribute("data-textures","2");await expect(depth(page)).toHaveAttribute("data-draw-calls","2");
  const faces=Number(await depth(page).getAttribute("data-triangles")),omitted=Number(await depth(page).getAttribute("data-omitted-triangles"));expect(faces+omitted).toBe(85562);expect(omitted).toBeGreaterThan(0);
  await seek(page,1.75);for(const p of [depth(page),planes(page)]){await expect(p).toHaveAttribute("data-rendered-time","1.750");await expect(p).toHaveAttribute("data-camera-x","-0.120");}
  const a=await depth(page).locator("canvas").screenshot();const planeA=await planes(page).locator("canvas").screenshot();expect(a.equals(planeA)).toBe(false);
  await seek(page,5.25);for(const p of [depth(page),planes(page)]){await expect(p).toHaveAttribute("data-rendered-time","5.250");await expect(p).toHaveAttribute("data-camera-x","0.120");}
  const b=await depth(page).locator("canvas").screenshot();expect(b.equals(a)).toBe(false);
  await page.getByRole("button",{name:"Toggle synthetic fill"}).click();await expect(depth(page)).toHaveAttribute("data-draw-calls","1");await expect(page.getByText(/gaps visible/)).toBeVisible();expect((await depth(page).locator("canvas").screenshot()).equals(b)).toBe(false);
  await page.getByRole("button",{name:"Toggle synthetic fill"}).click();await expect(depth(page)).toHaveAttribute("data-draw-calls","2");await seek(page,1.75);await expect(depth(page)).toHaveAttribute("data-rendered-time","1.750");expect((await depth(page).locator("canvas").screenshot()).equals(a)).toBe(true);
  console.log(`Actual ${browserName} WebGL2 authored mesh: ${faces} rendered faces, ${omitted} omitted`);
});
test("resize, keyboard timeline, release and retry both",async({page,browserName})=>{
  await page.setViewportSize({width:1440,height:900});await page.goto("/camera-lab/depth-projection");if(!await activate(page,browserName))return;
  const before=Number(await depth(page).getAttribute("data-buffer-width"));await page.setViewportSize({width:390,height:844});
  await expect.poll(async()=>Number(await depth(page).getAttribute("data-buffer-width"))).toBeLessThan(before);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.locator("h1").click();await page.keyboard.press("ArrowRight");await expect(depth(page)).toHaveAttribute("data-rendered-time","0.250");await expect(planes(page)).toHaveAttribute("data-rendered-time","0.250");
  await page.getByRole("button",{name:"Release both renderers"}).click();for(const p of [depth(page),planes(page)]){await expect(p).toHaveAttribute("data-render-state","inactive");await expect(p).toHaveAttribute("data-disposed-textures","0");await expect(p).toHaveAttribute("data-disposed-geometries","0");await expect(p.locator("canvas")).toHaveCount(0);}
  await page.getByRole("button",{name:"Activate both renderers"}).click();await expect(depth(page)).toHaveAttribute("data-render-state","ready",{timeout:15000});await expect(planes(page)).toHaveAttribute("data-render-state","ready",{timeout:15000});
});
test("reduced motion centers both actual cameras",async({page,browserName})=>{
  await page.emulateMedia({reducedMotion:"reduce"});await page.goto("/camera-lab/depth-projection");const active=await activate(page,browserName);await seek(page,5.25);await expect(page.getByRole("status").filter({hasText:"Reduced-motion preference"})).toBeVisible();if(!active)return;
  for(const p of [depth(page),planes(page)]){await expect(p).toHaveAttribute("data-rendered-time","5.250");await expect(p).toHaveAttribute("data-camera-x","0.000");}
  await page.emulateMedia({reducedMotion:"no-preference"});for(const p of [depth(page),planes(page)])await expect(p).toHaveAttribute("data-camera-x","0.120");
});
test("forced unavailable WebGL2 retains original photos",async({page})=>{
  await page.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){if(type==="webgl2")return null;return Reflect.apply(native,this,[type,...args]);} as typeof native;});
  await page.goto("/camera-lab/depth-projection");await page.getByRole("button",{name:"Activate both renderers"}).click();for(const p of [depth(page),planes(page)]){await expect(p).toHaveAttribute("data-render-state","fallback",{timeout:15000});await expect(p.getByRole("status")).toContainText("WebGL2 unavailable");await expect(p.locator("img")).toBeVisible();}
  await expect(page.getByRole("button",{name:"Play depth camera"})).toBeDisabled();
});
test("missing grid isolates failure to depth renderer",async({page,browserName})=>{
  await page.route("**/demo/depth/chair-authored-depth.u16",r=>r.fulfill({status:404,body:"Unavailable"}));await page.goto("/camera-lab/depth-projection");await page.getByRole("button",{name:"Activate both renderers"}).click();
  await expect(depth(page)).toHaveAttribute("data-render-state","fallback",{timeout:15000});await expect(depth(page).locator("img")).toBeVisible();if(browserName==="chromium"){await expect(depth(page).getByRole("status")).toContainText("grid could not be loaded");await expect(planes(page)).toHaveAttribute("data-render-state","ready");}
});
test("actual depth context loss retains independent planes and permits retry",async({page,browserName})=>{
  await page.goto("/camera-lab/depth-projection");if(!await activate(page,browserName))return;
  const lost=await depth(page).locator("canvas").evaluate(el=>{const ext=(el as HTMLCanvasElement).getContext("webgl2")?.getExtension("WEBGL_lose_context");if(!ext)return false;ext.loseContext();return true;});
  if(!lost){if(browserName==="chromium")throw Error("Expected Chromium loss extension");console.log(`${browserName}: no context loss extension`);return;}
  await expect(depth(page)).toHaveAttribute("data-render-state","fallback",{timeout:15000});await expect(depth(page).getByRole("status")).toContainText("context lost");await expect(depth(page).locator("img")).toBeVisible();await expect(planes(page)).toHaveAttribute("data-render-state","ready");
  await page.getByRole("button",{name:"Release both renderers"}).click();await page.getByRole("button",{name:"Activate both renderers"}).click();await expect(depth(page)).toHaveAttribute("data-render-state","ready",{timeout:15000});
});

test("same pose and paused reduced-motion seeks reuse actual drawing buffer and frame",async({page,browserName})=>{
  await page.setViewportSize({width:1440,height:900});await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/camera-lab/depth-projection");if(!await activate(page,browserName))return;
  for(const p of [depth(page),planes(page)]){await expect(p).toHaveAttribute("data-buffer-allocations","1");await expect(p).toHaveAttribute("data-render-count","1");}
  const a=await depth(page).locator("canvas").screenshot();await seek(page,5.25);
  for(const p of [depth(page),planes(page)]){await expect(p).toHaveAttribute("data-rendered-time","5.250");await expect(p).toHaveAttribute("data-render-count","1");await expect(p).toHaveAttribute("data-frame-reused","true");}
  expect((await depth(page).locator("canvas").screenshot()).equals(a)).toBe(true);
  await page.emulateMedia({reducedMotion:"no-preference"});await expect(depth(page)).toHaveAttribute("data-render-count","2");await expect(depth(page)).toHaveAttribute("data-camera-x","0.120");
});
test("quality reduces drawing raster only and reference restoration is pixel-identical",async({page,browserName})=>{
  await page.setViewportSize({width:1440,height:900});await page.goto("/camera-lab/depth-projection");if(!await activate(page,browserName))return;
  await seek(page,1.75);await expect(depth(page)).toHaveAttribute("data-rendered-time","1.750");const a=await depth(page).locator("canvas").screenshot();
  const width=Number(await depth(page).getAttribute("data-buffer-width")),height=Number(await depth(page).getAttribute("data-buffer-height"));
  // Playwright's Desktop Safari uses DPR 2, unlike Chrome's DPR 1.
  // Both independent budgets are applied to CSS pixels, not one to the other.
  const css=await depth(page).evaluate(el=>{const r=el.getBoundingClientRect();return {width:Math.round(r.width),height:Math.round(r.height),dpr:window.devicePixelRatio};});
  const referenceRatio=Math.max(1,Math.min(1.5,css.dpr));
  expect(width).toBe(Math.floor(css.width*referenceRatio));expect(height).toBe(Math.floor(css.height*referenceRatio));
  await page.getByRole("combobox",{name:"Spatial preview quality"}).selectOption("economy");
  await expect(depth(page)).toHaveAttribute("data-buffer-width",String(Math.floor(css.width*.5)));await expect(depth(page)).toHaveAttribute("data-buffer-height",String(Math.floor(css.height*.5)));
  await expect(depth(page)).toHaveAttribute("data-buffer-allocations","2");await expect(depth(page)).toHaveAttribute("data-vertices","43200");await expect(depth(page)).toHaveAttribute("data-triangles","84728");await expect(depth(page)).toHaveAttribute("data-camera-x","-0.120");
  expect((await depth(page).locator("canvas").screenshot()).equals(a)).toBe(false);
  await page.getByRole("combobox",{name:"Spatial preview quality"}).selectOption("reference");await expect(depth(page)).toHaveAttribute("data-buffer-width",String(width));await expect(depth(page)).toHaveAttribute("data-buffer-allocations","3");
  expect((await depth(page).locator("canvas").screenshot()).equals(a)).toBe(true);
});
test("offscreen mobile playback defers draws, re-entry catches up, paused seek stays exact",async({page,browserName})=>{
  await page.setViewportSize({width:390,height:844});await page.goto("/camera-lab/depth-projection");if(!await activate(page,browserName))return;
  await page.getByRole("button",{name:"Play depth camera"}).click();await page.evaluate(()=>window.scrollTo(0,0));
  await expect(depth(page)).toHaveAttribute("data-render-visible","false");
  const count=Number(await depth(page).getAttribute("data-render-count")),start=Number((await page.getByTestId("depth-time").innerText()).split("/")[0]);
  await expect.poll(async()=>Number((await page.getByTestId("depth-time").innerText()).split("/")[0]),{timeout:10000}).toBeGreaterThan(start+.5);
  await expect(page.getByRole("button",{name:"Pause depth camera"})).toBeEnabled();
  expect(Number(await depth(page).getAttribute("data-render-count"))).toBe(count);
  await depth(page).scrollIntoViewIfNeeded();await expect(depth(page)).toHaveAttribute("data-render-visible","true");
  await expect.poll(async()=>Number(await depth(page).getAttribute("data-render-count"))).toBeGreaterThan(count);
  await page.getByRole("button",{name:"Pause depth camera"}).click();await seek(page,1.75);
  for(const p of [depth(page),planes(page)]){await expect(p).toHaveAttribute("data-rendered-time","1.750");await expect(p).toHaveAttribute("data-camera-x","-0.120");}
});
