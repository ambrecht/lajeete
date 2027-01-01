import {expect,test,type Page,type TestInfo} from "@playwright/test";
const route=(info:TestInfo,path="/cinema/continuity")=>info.config.metadata.pagesMount?"/lajeete"+(path==="/"?"/":path+"/"):path;
async function seek(page:Page,seconds:number){
  await page.getByRole("slider",{name:"Seek film timeline"}).evaluate((element,value)=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(element,String(value));
    element.dispatchEvent(new Event("input",{bubbles:true}));element.dispatchEvent(new Event("change",{bubbles:true}));
  },seconds);
}
const image=(page:Page)=>page.getByTestId("visual-layer").last().locator("img");
async function source(page:Page){await image(page).evaluate(el=>(el as HTMLImageElement).decode());return image(page).evaluate(el=>(el as HTMLImageElement).currentSrc);}
async function pose(page:Page){await source(page);return image(page).evaluate(el=>getComputedStyle(el).transform);}

test("actual distinct full-frame photographic exposures, contact sheet and return to anchor",async({page},info)=>{
  const outbound:string[]=[];page.on("request",r=>{if(r.method()!=="GET"&&r.method()!=="HEAD")outbound.push(r.method()+" "+r.url());});
  await page.goto(route(info,"/"));await page.getByRole("link",{name:"Watch photographic continuity"}).click();
  await expect(page).toHaveURL(route(info));await expect(page.locator("main")).toHaveAttribute("data-montage-study","separate-views");
  await expect(page.getByTestId("timecode")).toHaveText("00:00 / 00:30");
  await expect(page.locator("audio")).toHaveCount(0);await expect(page.getByText("SILENT STUDY",{exact:true})).toBeVisible();
  const shotButtons=page.getByRole("button",{name:/^Go to /});await expect(shotButtons).toHaveCount(5);
  // The actual source thumbnails must stay inside the contact-strip cells;
  // an intrinsic-height grid item previously clipped their compositions.
  const thumbLayout=await shotButtons.evaluateAll(buttons=>buttons.map(button=>{
    const img=button.querySelector("img")!;const b=button.getBoundingClientRect(),i=img.getBoundingClientRect();
    return {fits:i.top>=b.top-1&&i.bottom<=b.bottom+1&&i.left>=b.left-1&&i.right<=b.right+1,fit:getComputedStyle(img).objectFit};
  }));
  expect(thumbLayout).toEqual(Array(5).fill({fits:true,fit:"contain"}));
  const pictures:string[]=[];
  for(let i=0;i<5;i++){
    await shotButtons.nth(i).click();
    pictures.push(await source(page));
    expect(await pose(page)).toBe("matrix(1, 0, 0, 1, 0, 0)");
    await expect(shotButtons.nth(i)).toHaveAttribute("aria-current","true");
  }
  expect(new Set(pictures).size).toBe(4);expect(pictures.at(-1)).toBe(pictures[0]);
  expect(pictures[1]).toContain("02-window-axis.jpg");expect(pictures[2]).toContain("03-floor-light.jpg");expect(pictures[3]).toContain("04-threshold.jpg");
  expect(await image(page).evaluate(i=>[(i as HTMLImageElement).naturalWidth,(i as HTMLImageElement).naturalHeight])).toEqual([960,720]);
  expect(outbound).toEqual([]);
});

test("separate views stay still while reference crop visibly moves, one transport survives switching",async({page},info)=>{
  await page.goto(route(info)+"?motion=on");await seek(page,8);
  const still=await pose(page),stage=page.getByTestId("stage"),before=await stage.screenshot();
  await seek(page,10.5);expect(await pose(page)).toBe(still);expect((await stage.screenshot()).equals(before)).toBe(true);
  await page.getByRole("button",{name:"A · Single negative"}).click();await expect(page.getByRole("slider",{name:"Seek film timeline"})).toHaveValue("10.5");
  expect(await source(page)).toContain("03-ballroom.jpg");const crop=await pose(page);expect(crop).not.toBe(still);
  await seek(page,8);expect(await pose(page)).not.toBe(crop);
  await page.getByRole("button",{name:"Play film"}).click();await expect(page.locator("main")).toHaveAttribute("data-playing","true");
  const current=Number(await page.getByRole("slider",{name:"Seek film timeline"}).inputValue());
  await page.getByRole("button",{name:"B · Separate views"}).click();
  await expect(page.locator("main")).toHaveAttribute("data-playing","true");
  await expect.poll(async()=>Number(await page.getByRole("slider",{name:"Seek film timeline"}).inputValue())).toBeGreaterThan(current);
  await page.getByRole("button",{name:"Pause film"}).click();
  await seek(page,29.8);await page.getByRole("button",{name:"Play film"}).click();
  await expect(page.getByTestId("timecode")).toHaveText("00:30 / 00:30");await expect(page.locator("main")).toHaveAttribute("data-playing","false");
  await page.getByRole("button",{name:/Watch again/}).click();await expect(page.locator("main")).toHaveAttribute("data-playing","true");
  await expect.poll(async()=>Number(await page.getByRole("slider",{name:"Seek film timeline"}).inputValue())).toBeLessThan(3);
});

test("actual photographic overlap, optical curve and compact contact strip",async({page},info)=>{
  await page.setViewportSize({width:390,height:844});await page.goto(route(info));
  await seek(page,22.25);const stage=page.getByTestId("stage"),incoming=page.getByTestId("visual-layer").last();
  await expect(stage).toHaveAttribute("data-layer-count","2");await expect(incoming).toHaveCSS("opacity","0.25");
  await page.locator("details summary").click();await page.getByLabel("Soft dissolve curve").check();await page.getByRole("button",{name:"Close",exact:true}).click();
  await expect(incoming).toHaveCSS("opacity","0.15625");await seek(page,23);
  await expect(stage).toHaveAttribute("data-layer-count","1");await expect(stage).toHaveAttribute("data-scene","view-return");
  await page.setViewportSize({width:320,height:720});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(page.getByRole("button",{name:"Go to The threshold · near"})).toBeInViewport();
  await expect(page.getByRole("slider",{name:"Seek film timeline"})).toBeInViewport();
  await page.getByRole("button",{name:"Go to The threshold · near"}).click();expect(await source(page)).toContain("04-threshold.jpg");
});

test("missing generated exposure gives explicit recoverable media fallback, other views remain available",async({page},info)=>{
  await page.route("**/demo/continuity/03-floor-light.jpg",r=>r.abort());
  await page.goto(route(info));await seek(page,13);await expect(page.getByTestId("stage").getByText("MEDIA UNAVAILABLE")).toBeVisible();
  await seek(page,18);expect(await source(page)).toContain("04-threshold.jpg");await expect(page.getByTestId("stage").getByText("MEDIA UNAVAILABLE")).toHaveCount(0);
  await page.getByRole("button",{name:"A · Single negative"}).click();expect(await source(page)).toContain("03-ballroom.jpg");
});
