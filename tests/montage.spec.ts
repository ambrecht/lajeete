import {expect,test,type Page,type TestInfo} from "@playwright/test";
import {readFile} from "node:fs/promises";
const route=(info:TestInfo,path="/cinema/montage")=>info.config.metadata.pagesMount?"/lajeete"+(path==="/"?"/":path+"/"):path;
async function seek(page:Page,seconds:number,name="Seek film timeline"){
  await page.getByRole("slider",{name}).evaluate((element,value)=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(element,String(value));
    element.dispatchEvent(new Event("input",{bubbles:true}));element.dispatchEvent(new Event("change",{bubbles:true}));
  },seconds);
}
const image=(page:Page)=>page.getByTestId("visual-layer").last().locator("img");
async function pose(page:Page){await image(page).evaluate(el=>(el as HTMLImageElement).decode());return image(page).evaluate(el=>getComputedStyle(el).transform);}

test("homepage prioritises the new comparison while preserving the original and Studio",async({page},info)=>{
  await page.goto(route(info,"/"));
  await expect(page.getByText("GENESIS 5.0 / PHOTOGRAPHIC MONTAGE")).toBeVisible();
  await page.getByRole("link",{name:"Compare film editions"}).click();
  await expect(page).toHaveURL(route(info));await expect(page.locator("main")).toHaveAttribute("data-montage-study","montage");
  await expect(page.getByRole("button",{name:"B · Photographic montage"})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByRole("link",{name:/ORIGINAL FILM/})).toBeVisible();
  await expect(page.getByTestId("timecode")).toHaveText("00:00 / 01:00");
});

test("comparison preserves one actual playing audio element/time, captions and playhead",async({page},info)=>{
  await page.goto(route(info));
  const audio=page.locator("audio");
  await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).readyState)).toBeGreaterThanOrEqual(2);
  await page.getByRole("button",{name:"Start film",exact:true}).click();
  await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeGreaterThan(.1);
  const handle=await audio.elementHandle();
  const before=await audio.evaluate(a=>(a as HTMLAudioElement).currentTime);
  const caption=await page.getByTestId("caption").textContent();
  await page.getByRole("button",{name:"A · Current"}).click();
  await expect(page.locator("main")).toHaveAttribute("data-montage-study","current");
  await expect(page.getByTestId("caption")).toHaveText(caption!);
  await expect(page.locator("main")).toHaveAttribute("data-playing","true");
  await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeGreaterThan(before);
  expect(await handle!.evaluate(a=>a.isConnected&&!(a as HTMLAudioElement).paused)).toBe(true);
  await page.getByRole("button",{name:"C · Spatial cinema"}).click();
  expect(await handle!.evaluate(a=>a.isConnected&&!(a as HTMLAudioElement).paused)).toBe(true);
  await page.getByRole("button",{name:"Pause film"}).click();
  await seek(page,43.4);
  await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeCloseTo(43.4,1);
  await page.getByRole("button",{name:"B · Photographic montage"}).click();
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","m-photo-mid");
  await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeCloseTo(43.4,1);
});

test("montage holds, cuts to detail, delays movement, and preserves composition with reduced motion",async({page},info)=>{
  await page.goto(route(info)+"?motion=on");
  await page.getByRole("button",{name:"Toggle captions"}).click();
  await seek(page,1);const still=await pose(page),first=await page.getByTestId("stage").screenshot();
  await seek(page,4);expect(await pose(page)).toBe(still);expect((await page.getByTestId("stage").screenshot()).equals(first)).toBe(true);
  await seek(page,5.2);expect(await pose(page)).not.toBe(still);
  await expect(page.locator("main")).toHaveAttribute("data-montage-grammar","detail-discovery");
  await seek(page,7.3);const hold=await pose(page);await seek(page,8.9);expect(await pose(page)).toBe(hold);
  await seek(page,11.4);expect(await pose(page)).not.toBe(hold);
  await seek(page,12.96);const settled=await pose(page);await seek(page,12.99);expect(await pose(page)).toBe(settled);
  await seek(page,40.5);const wide=await pose(page);await seek(page,43.5);const near=await pose(page);await seek(page,45.5);const detail=await pose(page);expect(new Set([wide,near,detail]).size).toBe(3);
  await page.getByRole("combobox",{name:"Camera motion"}).selectOption("off");expect(await pose(page)).toBe(detail);
  await seek(page,7.3);const reduced=await pose(page);await seek(page,11.4);expect(await pose(page)).toBe(reduced);
  await page.getByRole("button",{name:"Go to Absence · the long hold"}).click();
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","m-chair"); // direct navigation shows fully arrived shot
});

test("spatial edition uses actual authored WebGL2 when available and deterministic fallback otherwise",async({page,browserName},info)=>{
  await page.goto(route(info)+"?motion=on");
  const supported=await page.evaluate(()=>{const gl=document.createElement("canvas").getContext("webgl2"),ok=!!gl;gl?.getExtension("WEBGL_lose_context")?.loseContext();return ok;});
  const ready=browserName==="chromium"||supported;
  await page.getByRole("button",{name:"C · Spatial cinema"}).click();await seek(page,54.1);
  const pane=page.getByTestId("spatial-scene-layer");
  await expect(pane).toHaveAttribute("data-render-state",ready?"ready":"fallback",{timeout:18000});
  if(ready){
    await expect(pane).toHaveAttribute("data-textures","2");
    const start=await pane.getAttribute("data-camera-x"),frame=await pane.locator("canvas").screenshot();
    await seek(page,58.8);await expect(pane).toHaveAttribute("data-rendered-time","5.800");
    expect(await pane.getAttribute("data-camera-x")).not.toBe(start);
    expect((await pane.locator("canvas").screenshot()).equals(frame)).toBe(false);
  }else{
    await expect(pane.getByRole("status")).toContainText("FALLBACK");
    await expect.poll(()=>pane.locator("img").evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  await page.getByRole("button",{name:"B · Photographic montage"}).click();
  await expect(pane).toHaveCount(0);await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","m-chair");
});

test("mobile and no WebGL2: accessible switch, no horizontal overflow, decoded still fallback",async({page},info)=>{
  await page.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){if(type==="webgl2")return null;return Reflect.apply(original,this,[type,...args]);} as typeof original;});
  await page.setViewportSize({width:390,height:844});await page.goto(route(info)+"?motion=on");
  await page.getByRole("button",{name:"C · Spatial cinema"}).click();await seek(page,56);
  const pane=page.getByTestId("spatial-scene-layer");await expect(pane).toHaveAttribute("data-render-state","fallback",{timeout:18000});await expect(pane.getByRole("status")).toContainText("WebGL2 unavailable");
  await expect.poll(()=>pane.locator("img").evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole("button",{name:"B · Photographic montage"})).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({width:320,height:720});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(page.getByRole("slider",{name:"Seek film timeline"})).toBeInViewport();
});


test("director curve lab previews two timings, edits duration and magnification, exports real keyframes",async({page},info)=>{
  await page.goto(route(info,"/camera-lab/motion-curves"));
  const reference=page.getByTestId("curve-reference"),chosen=page.getByTestId("curve-selected");
  await expect(page.getByRole("button",{name:"Hold · move · hold"})).toHaveAttribute("aria-pressed","true");
  for(const item of [reference,chosen])await expect.poll(()=>item.locator("img").evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await seek(page,2,"Director timeline");await expect(chosen.locator("strong")).toHaveText("1.000×");
  await expect(reference.locator("strong")).not.toHaveText("1.000×");
  await seek(page,8,"Director timeline");await expect(chosen.locator("strong")).not.toHaveText("1.000×");
  await page.getByRole("button",{name:"Delayed revelation"}).click();
  await seek(page,3,"Director timeline");await expect(chosen.locator("strong")).toHaveText("1.000×");
  await seek(page,15,"Shot duration");await expect(page.getByRole("slider",{name:"Director timeline"})).toHaveValue("0");
  await seek(page,25,"Magnification");await seek(page,15,"Director timeline");await expect(chosen.locator("strong")).toHaveText("1.250×");
  const event=page.waitForEvent("download");await page.getByRole("button",{name:"Camera JSON"}).click();
  const download=await event;const file=await download.path();const saved=JSON.parse(await readFile(file!,"utf8"));
  expect(saved.duration).toBe(15);expect(saved.keyframes).toHaveLength(5);expect(saved.keyframes[4].pose.scale).toBe(1.25);
  await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.emulateMedia({reducedMotion:"reduce"});await expect(chosen.locator("strong")).toHaveText("1.000×");
  await page.getByRole("checkbox",{name:/Show camera motion/}).check();await expect(chosen.locator("strong")).toHaveText("1.250×");
});
