import {expect,test} from "@playwright/test";
async function slider(page:import("@playwright/test").Page,name:string,value:number){
  await page.getByRole("slider",{name,exact:true}).evaluate((element,v)=>{
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;
    setter.call(element,String(v));element.dispatchEvent(new Event("input",{bubbles:true}));element.dispatchEvent(new Event("change",{bubbles:true}));
  },value);
}
test("landing opens live camera lab, same decoded photo in static and camera pane",async({page})=>{
  await page.goto("/");
  await page.getByRole("link",{name:/CAMERA LAB/}).click();
  await expect(page.getByRole("heading",{name:"The moving still."})).toBeVisible();
  const a=page.getByTestId("camera-static").locator("img"),b=page.getByTestId("camera-projected").locator("img");
  expect(await a.getAttribute("src")).toBe(await b.getAttribute("src"));
  await expect.poll(()=>a.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect.poll(()=>b.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(a).toHaveAttribute("style",/scale\(1\)/);
  await expect(b).toHaveAttribute("style",/scale\(1\)/);
});
test("Ken Burns and static compare at deterministic project times",async({page})=>{
  await page.goto("/camera-lab");
  await page.getByRole("combobox",{name:"Camera preset"}).selectOption("ken-burns");
  await slider(page,"Camera timeline",3.5);
  await expect(page.getByTestId("camera-scale")).toHaveText("1.100×");
  const actual=await page.getByTestId("camera-projected").locator("img").getAttribute("style");
  await expect(page.getByTestId("camera-static").locator("img")).toHaveAttribute("style",/scale\(1\)/);
  await slider(page,"Camera timeline",7);
  await expect(page.getByTestId("camera-scale")).toHaveText("1.160×");
  await slider(page,"Camera timeline",3.5);
  expect(await page.getByTestId("camera-projected").locator("img").getAttribute("style")).toBe(actual);
});
test("editing keyframe selects custom crop and exported JSON validates expected values",async({page})=>{
  await page.goto("/camera-lab");
  await slider(page,"End Scale",1.3);
  await expect(page.getByRole("combobox",{name:"Camera preset"})).toHaveValue("custom");
  await slider(page,"End Center X",.55);
  await page.getByRole("combobox",{name:"Camera easing"}).selectOption("linear");
  await slider(page,"Camera timeline",7);
  await expect(page.getByTestId("camera-scale")).toHaveText("1.300×");
  const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Download camera JSON"}).click()]);
  expect(download.suggestedFilename()).toBe("photographia-camera-v1.json");
  const stream=await download.createReadStream();
  const chunks:Buffer[]=[];for await(const chunk of stream!)chunks.push(chunk as Buffer);
  const p=JSON.parse(Buffer.concat(chunks).toString("utf8"));
  expect(p.schemaVersion).toBe(1);expect(p.space).toBe("image-2d");expect(p.keyframes[1].pose.scale).toBeCloseTo(1.3);expect(p.keyframes[1].pose.centerX).toBeCloseTo(.55,2);expect(p.keyframes[0].easing).toBe("linear");
});
test("play pause and duration changes use the same timeline",async({page})=>{
  await page.goto("/camera-lab");
  await page.getByRole("combobox",{name:"Camera preset"}).selectOption("zoom-in");
  await page.getByRole("button",{name:"Play camera",exact:true}).click();
  await expect.poll(async()=>Number(await page.getByRole("slider",{name:"Camera timeline"}).getAttribute("value"))).toBeGreaterThan(.1);
  await page.getByRole("button",{name:"Pause camera"}).click();
  const captured=await page.getByRole("slider",{name:"Camera timeline"}).getAttribute("value");
  await page.waitForTimeout(150);
  expect(await page.getByRole("slider",{name:"Camera timeline"}).getAttribute("value")).toBe(captured);
  await page.getByRole("combobox",{name:"Camera duration"}).selectOption("4");
  await expect(page.getByTestId("camera-time")).toHaveText("0.00 / 4.00 s");
});
test("reduced motion preserves numerical keyframes but renders full image",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/camera-lab");
  await page.getByRole("combobox",{name:"Camera preset"}).selectOption("zoom-in");
  await slider(page,"Camera timeline",7);
  await expect(page.getByTestId("camera-scale")).toHaveText("1.120×");
  await expect(page.getByTestId("camera-projected").locator("img")).toHaveAttribute("style",/scale\(1\)/);
  await expect(page.getByRole("status")).toContainText("Reduced-motion");
});
test("mobile lab has no horizontal overflow and future renderers are clearly planned",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/camera-lab");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(page.getByRole("combobox",{name:"Camera preset"})).toBeVisible();
  const future=page.getByRole("region",{name:"Other rendering experiments"});
  await expect(future.getByText("Planned",{exact:true})).toHaveCount(0);
  await expect(future.getByRole("button")).toHaveCount(0);
  await expect(future.getByRole("link",{name:/Multiplane/})).toBeVisible();
  await expect(future.getByRole("link",{name:/Authored depth/})).toBeVisible();
  await expect(future.getByRole("link",{name:/Gaussian splat/})).toBeVisible();
  await expect(future.getByRole("link",{name:/Native video/})).toBeVisible();
});
test("missing image reports unavailable in both comparison panes",async({page})=>{
  await page.route("**/demo/images/03-ballroom.jpg",r=>r.abort());
  await page.goto("/camera-lab");
  await expect(page.getByRole("status").filter({hasText:"Image unavailable"})).toHaveCount(2);
});

test("desktop camera controls are reachable without page scrolling",async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/camera-lab");
  await expect(page.getByRole("combobox",{name:"Camera preset"})).toBeInViewport();
  await expect(page.getByRole("slider",{name:"Camera timeline",exact:true})).toBeInViewport();
});
