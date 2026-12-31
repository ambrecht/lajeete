import {expect,test} from "@playwright/test";

const seek=async(page:import("@playwright/test").Page,seconds:number)=>{
  await page.getByRole("slider",{name:"Seek film timeline"}).evaluate((element,value)=>{
    const input=element as HTMLInputElement;
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;
    setter.call(input,String(value));
    input.dispatchEvent(new Event("input",{bubbles:true}));
    input.dispatchEvent(new Event("change",{bubbles:true}));
  },seconds);
};

test("landing links to actual Cinema and Reader",async({page})=>{
  await page.goto("/");
  await expect(page.getByRole("heading",{name:"Photographia Mortalis"})).toBeVisible();
  await page.getByRole("link",{name:"Enter cinema"}).click();
  await expect(page.getByRole("button",{name:"Start film",exact:true})).toBeVisible();
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-01");
  await page.getByRole("link",{name:"PHOTO-ROMAN"}).click();
  await expect(page.getByRole("heading",{name:"The arrival"})).toBeVisible();
});

test("play, pause and seek with real audio",async({page})=>{
  await page.goto("/cinema");
  const audio=page.locator("audio");
  await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).readyState)).toBeGreaterThanOrEqual(2);
  await page.getByRole("button",{name:"Start film",exact:true}).click();
  await expect(page.locator("main")).toHaveAttribute("data-playing","true");
  await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeGreaterThan(.1);
  await page.getByRole("button",{name:"Pause film"}).click();
  await expect(page.locator("main")).toHaveAttribute("data-playing","false");
  await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).paused)).toBe(true);
  const position=await audio.evaluate(a=>(a as HTMLAudioElement).currentTime);
  await page.waitForTimeout(300);
  expect(await audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBe(position);
  await seek(page,7);
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-02");
  await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeCloseTo(7,1);
  await page.getByRole("button",{name:"Play film"}).click();
  await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeGreaterThan(7.1);
  await expect(page.getByRole("button",{name:"Pause film"})).toBeVisible();
});

test("seek deterministically produces exact dissolve and hard cut",async({page})=>{
  await page.goto("/cinema");
  await seek(page,13.5);
  await expect(page.getByTestId("stage")).toHaveAttribute("data-layer-count","2");
  await expect(page.getByTestId("visual-layer").nth(1)).toHaveCSS("opacity","0.5");
  await seek(page,27);
  await expect(page.getByTestId("stage")).toHaveAttribute("data-layer-count","1");
  await seek(page,13.5);
  await expect(page.getByTestId("visual-layer").nth(1)).toHaveCSS("opacity","0.5");
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-03");
});

test("captions, scene navigation and replay",async({page})=>{
  await page.goto("/cinema");
  await expect(page.getByTestId("caption")).toBeVisible();
  await page.getByRole("button",{name:"Toggle captions"}).click();
  await expect(page.getByTestId("caption")).toHaveCount(0);
  await page.getByRole("button",{name:"Toggle captions"}).click();
  await page.getByRole("button",{name:"Next scene"}).click();
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-02");
  await page.getByRole("button",{name:"Previous scene"}).click();
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-01");
  await seek(page,82);
  await expect(page.getByRole("button",{name:"Watch again"})).toBeVisible();
  await page.getByRole("button",{name:"Watch again"}).click();
  await expect(page.locator("main")).toHaveAttribute("data-playing","true");
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-01");
});

test("manual reader and keyboard navigation",async({page})=>{
  await page.goto("/reader");
  await expect(page.getByRole("button",{name:"Previous"})).toBeDisabled();
  await page.getByRole("button",{name:"Next"}).click();
  await expect(page.getByRole("heading",{name:"Below the city"})).toBeVisible();
  await page.locator("body").click({position:{x:5,y:5}});
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading",{name:"The ballroom"})).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("heading",{name:"Below the city"})).toBeVisible();
});

test("mobile portrait has visible controls and no horizontal overflow",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/cinema");
  await expect(page.getByRole("button",{name:"Play film"})).toBeInViewport();
  await expect(page.getByRole("button",{name:"Fullscreen"})).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const stage=await page.getByTestId("stage").boundingBox();expect(stage?.width).toBeGreaterThan(300);
});

test("missing image has visible safe fallback",async({page})=>{
  await page.route("**/demo/images/01-station.jpg",r=>r.abort());
  await page.goto("/cinema");
  await expect(page.getByText("MEDIA UNAVAILABLE")).toBeVisible();
  await page.getByRole("button",{name:"Next scene"}).click();
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-02");
});

test("missing audio retains silent playback and visible notice",async({page})=>{
  await page.route("**/demo/audio/guide-track.mp3",r=>r.abort());
  await page.goto("/cinema");
  await page.getByRole("button",{name:"Start film",exact:true}).click();
  await expect(page.getByRole("status").filter({hasText:"Sound unavailable"})).toBeVisible();
  await expect(page.locator("main")).toHaveAttribute("data-playing","true");
  await expect.poll(async()=>Number(await page.getByRole("slider").getAttribute("value"))).toBeGreaterThan(.1);
});

test("reduced motion disables the deterministic photo zoom",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/cinema");
  await seek(page,16.5);
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-03");
  const transform=await page.getByTestId("visual-layer").last().locator("img").getAttribute("style");
  expect(transform).toContain("scale(1)");
});

test("all bundled photographs decode",async({page})=>{
  await page.goto("/cinema");
  for(let i=0;i<12;i++){
    const clipStart=[0,7,13,20,26,33,40,47,53,60,67,73][i]+2;
    await seek(page,clipStart);
    const img=page.getByTestId("visual-layer").last().locator("img");
    await expect.poll(()=>img.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
});
