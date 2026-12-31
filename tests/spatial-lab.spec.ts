import {expect,test,type Page} from "@playwright/test";

const surface=(page:Page)=>page.getByTestId("spatial-renderer");
async function seek(page:Page,value:number){
  await page.getByRole("slider",{name:"Spatial camera timeline",exact:true}).evaluate((el,v)=>{
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;
    setter.call(el,String(v));el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));
  },value);
}
/** Capability probe; software WebGL2 is required in Chromium, unsupported browsers take the real fallback. */
async function activate(page:Page,browserName:string){
  const supported=await page.evaluate(()=>{
    const canvas=document.createElement("canvas");
    const context=canvas.getContext("webgl2");
    const ok=!!context;
    context?.getExtension("WEBGL_lose_context")?.loseContext();return ok;
  });
  await page.getByRole("button",{name:"Activate spatial renderer"}).click();
  if(browserName==="chromium"||supported){
    await expect(surface(page)).toHaveAttribute("data-render-state","ready",{timeout:15000});
    return true;
  }
  await expect(surface(page)).toHaveAttribute("data-render-state","fallback",{timeout:15000});
  await expect(page.getByRole("status").filter({hasText:"WebGL2 unavailable"})).toContainText("WebGL2 unavailable");
  console.log(`Observed unsupported WebGL2 in ${browserName}; static fallback verified`);
  return false;
}
test("actual experiment is reachable, not initialized before activation",async({page})=>{
  await page.goto("/camera-lab");
  await page.getByRole("link",{name:/Multiplane/}).click();
  await expect(page.getByRole("heading",{name:"The room between."})).toBeVisible();
  await expect(surface(page)).toHaveAttribute("data-render-state","inactive");
  await expect(surface(page).locator("canvas")).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Activate spatial renderer"})).toBeVisible();
  await expect(page.getByText("AUTHORED SPACE / NOT RECONSTRUCTION")).toBeVisible();
});
test("real two-plane render uses two textures, repeat seek is deterministic",async({page,browserName})=>{
  await page.goto("/camera-lab/multiplane");
  if(!await activate(page,browserName))return;
  await expect(surface(page)).toHaveAttribute("data-textures","2");
  await expect(surface(page)).toHaveAttribute("data-geometries","2");
  await expect(surface(page)).toHaveAttribute("data-draw-calls","2");
  await seek(page,1.75);
  await expect(surface(page)).toHaveAttribute("data-rendered-time","1.750");
  await expect(surface(page)).toHaveAttribute("data-camera-x","-0.120");
  const relativeA=Number(await surface(page).getAttribute("data-relative-projection"));
  const canvas=surface(page).locator("canvas");
  const a=await canvas.screenshot();
  await seek(page,5.25);
  await expect(surface(page)).toHaveAttribute("data-rendered-time","5.250");
  await expect(surface(page)).toHaveAttribute("data-camera-x","0.120");
  const relativeB=Number(await surface(page).getAttribute("data-relative-projection"));
  const b=await canvas.screenshot();
  expect(relativeA*relativeB).toBeLessThan(0);
  expect(Math.abs(relativeA-relativeB)).toBeGreaterThan(.05);
  expect(a.equals(b)).toBe(false);
  await seek(page,1.75);
  await expect(surface(page)).toHaveAttribute("data-rendered-time","1.750");
  expect((await canvas.screenshot()).equals(a)).toBe(true);
  console.log(`Observed actual WebGL2 two-plane draws in ${browserName}: relative projection ${relativeA} to ${relativeB}`);
});
test("resize, explicit release and retry preserve safe resource lifecycle",async({page,browserName})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/camera-lab/multiplane");
  if(!await activate(page,browserName))return;
  const before=Number(await surface(page).getAttribute("data-buffer-width"));
  expect(before).toBeGreaterThan(400);
  await page.setViewportSize({width:390,height:844});
  await expect.poll(async()=>Number(await surface(page).getAttribute("data-buffer-width"))).toBeLessThan(before);
  await expect(surface(page)).toHaveAttribute("data-textures","2");
  await expect(surface(page)).toHaveAttribute("data-geometries","2");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button",{name:"Release renderer"}).click();
  await expect(surface(page)).toHaveAttribute("data-render-state","inactive");
  await expect(surface(page)).toHaveAttribute("data-disposed-textures","0");
  await expect(surface(page)).toHaveAttribute("data-disposed-geometries","0");
  await expect(surface(page).locator("canvas")).toHaveCount(0);
  await page.getByRole("button",{name:"Activate spatial renderer"}).click();
  await expect(surface(page)).toHaveAttribute("data-render-state","ready",{timeout:15000});
  await expect(surface(page)).toHaveAttribute("data-textures","2");
});
test("reduced motion keeps actual camera centered while program time seeks",async({page,browserName})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/camera-lab/multiplane");
  if(!await activate(page,browserName)){
    await expect(page.getByRole("status").filter({hasText:"Reduced-motion preference"})).toBeVisible();
    await seek(page,5.25);
    await expect(surface(page)).toHaveAttribute("data-render-state","fallback");
    await expect(surface(page).locator("img")).toBeVisible();
    return;
  }
  await seek(page,5.25);
  await expect(surface(page)).toHaveAttribute("data-rendered-time","5.250");
  await expect(surface(page)).toHaveAttribute("data-camera-x","0.000");
  await expect(page.getByRole("status")).toContainText("Reduced-motion preference");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await expect(surface(page)).toHaveAttribute("data-camera-x","0.120");
});
test("blocked WebGL2 shows real static fallback alongside reduced-motion notice",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.addInitScript(()=>{
    const native=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){
      if(type==="webgl2")return null;
      return Reflect.apply(native,this,[type,...args]);
    } as typeof native;
  });
  await page.goto("/camera-lab/multiplane");
  await page.getByRole("button",{name:"Activate spatial renderer"}).click();
  await expect(surface(page)).toHaveAttribute("data-render-state","fallback",{timeout:15000});
  await expect(page.getByRole("status").filter({hasText:"WebGL2 unavailable"})).toContainText("WebGL2 unavailable");
  await expect(surface(page).locator("img")).toBeVisible();
  await expect(page.getByRole("status").filter({hasText:"Reduced-motion preference"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Play spatial camera"})).toBeDisabled();
});
test("real missing prepared layer is reported and photograph retained",async({page,browserName})=>{
  await page.route("**/demo/spatial/chair-foreground.png",r=>r.abort());
  await page.goto("/camera-lab/multiplane");
  await page.getByRole("button",{name:"Activate spatial renderer"}).click();
  await expect(surface(page)).toHaveAttribute("data-render-state","fallback",{timeout:15000});
  await expect(surface(page).locator("img")).toBeVisible();
  if(browserName==="chromium")await expect(page.getByRole("status")).toContainText("layer could not be decoded");
});
test("actual WebGL context loss restores static photo and allows clean retry",async({page,browserName})=>{
  await page.goto("/camera-lab/multiplane");
  if(!await activate(page,browserName))return;
  const lost=await surface(page).locator("canvas").evaluate(el=>{
    const gl=(el as HTMLCanvasElement).getContext("webgl2");
    const ext=gl?.getExtension("WEBGL_lose_context");if(!ext)return false;ext.loseContext();return true;
  });
  if(!lost){
    if(browserName==="chromium")throw Error("Chromium WebGL_lose_context extension unavailable");
    console.log(`${browserName}: loss extension not available; forced feature-block fallback tested separately`);return;
  }
  await expect(surface(page)).toHaveAttribute("data-render-state","fallback",{timeout:15000});
  await expect(page.getByRole("status")).toContainText("context lost");
  await expect(surface(page).locator("img")).toBeVisible();
  await page.getByRole("button",{name:"Retry spatial renderer"}).click();
  await expect(surface(page)).toHaveAttribute("data-render-state","ready",{timeout:15000});
});
