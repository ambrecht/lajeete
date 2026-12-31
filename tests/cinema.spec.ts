import {expect,test,type TestInfo} from "@playwright/test";
const route=(info:TestInfo,path:string)=>info.config.metadata.pagesMount?"/lajeete"+(path==="/"?"/":path+"/"):path;
const media=(info:TestInfo,path:string)=>info.config.metadata.pagesMount?"/lajeete"+path:path;

const seek=async(page:import("@playwright/test").Page,seconds:number)=>{
  await page.getByRole("slider",{name:"Seek film timeline"}).evaluate((element,value)=>{
    const input=element as HTMLInputElement;
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;
    setter.call(input,String(value));
    input.dispatchEvent(new Event("input",{bubbles:true}));
    input.dispatchEvent(new Event("change",{bubbles:true}));
  },seconds);
};

test("landing links to actual Cinema and Reader",async({page},testInfo)=>{
  await page.goto(route(testInfo,"/"));
  await expect(page.getByRole("heading",{name:"Photographia Mortalis"})).toBeVisible();
  await page.getByRole("link",{name:"Enter cinema"}).click();
  await expect(page.getByRole("button",{name:"Start film",exact:true})).toBeVisible();
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-01");
  await page.getByRole("link",{name:"PHOTO-ROMAN"}).click();
  await expect(page.getByRole("heading",{name:"The arrival"})).toBeVisible();
});

test("play, pause and seek with real audio",async({page},testInfo)=>{
  await page.goto(route(testInfo,"/cinema"));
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

test("seek deterministically produces exact dissolve and hard cut",async({page},testInfo)=>{
  await page.goto(route(testInfo,"/cinema"));
  await seek(page,13.5);
  await expect(page.getByTestId("stage")).toHaveAttribute("data-layer-count","2");
  await expect(page.getByTestId("visual-layer").nth(1)).toHaveCSS("opacity","0.5");
  await seek(page,27);
  await expect(page.getByTestId("stage")).toHaveAttribute("data-layer-count","1");
  await seek(page,13.5);
  await expect(page.getByTestId("visual-layer").nth(1)).toHaveCSS("opacity","0.5");
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-03");
});

test("captions, scene navigation and replay",async({page},testInfo)=>{
  await page.goto(route(testInfo,"/cinema"));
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

test("manual reader and keyboard navigation",async({page},testInfo)=>{
  await page.goto(route(testInfo,"/reader"));
  await expect(page.getByRole("button",{name:"Previous"})).toBeDisabled();
  await page.getByRole("button",{name:"Next"}).click();
  await expect(page.getByRole("heading",{name:"Below the city"})).toBeVisible();
  await page.locator("body").click({position:{x:5,y:5}});
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading",{name:"The ballroom"})).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("heading",{name:"Below the city"})).toBeVisible();
});

test("mobile portrait has visible controls and no horizontal overflow",async({page},testInfo)=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(route(testInfo,"/cinema"));
  await expect(page.getByRole("button",{name:"Play film"})).toBeInViewport();
  await expect(page.getByRole("button",{name:"Fullscreen"})).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const stage=await page.getByTestId("stage").boundingBox();expect(stage?.width).toBeGreaterThan(300);
});

test("missing image has visible safe fallback",async({page},testInfo)=>{
  await page.route("**/demo/images/01-station.jpg",r=>r.abort());
  await page.goto(route(testInfo,"/cinema"));
  await expect(page.getByText("MEDIA UNAVAILABLE")).toBeVisible();
  await page.getByRole("button",{name:"Next scene"}).click();
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-02");
});

test("missing audio retains silent playback and visible notice",async({page},testInfo)=>{
  await page.route("**/demo/audio/noir-track.mp3",r=>r.abort());
  await page.goto(route(testInfo,"/cinema"));
  await page.getByRole("button",{name:"Start film",exact:true}).click();
  await expect(page.getByRole("status").filter({hasText:"Sound unavailable"})).toBeVisible();
  await expect(page.locator("main")).toHaveAttribute("data-playing","true");
  await expect.poll(async()=>Number(await page.getByRole("slider").getAttribute("value"))).toBeGreaterThan(.1);
  // Recover the independent original source while the fallback clock is playing.
  await page.getByRole("combobox",{name:"Narration track"}).selectOption("guide-track");
  await expect(page.locator("audio")).toHaveAttribute("src",media(testInfo,"/demo/audio/guide-track.mp3"));
  await expect.poll(()=>page.locator("audio").evaluate(a=>{const el=a as HTMLAudioElement;return el.readyState>=2&&!el.paused&&el.currentTime>.1;})).toBe(true);
  await expect(page.locator("main")).toHaveAttribute("data-playing","true");
});

test("reduced motion disables the deterministic photo zoom",async({page},testInfo)=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(route(testInfo,"/cinema"));
  await seek(page,16.5);
  await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-03");
  const transform=await page.getByTestId("visual-layer").last().locator("img").getAttribute("style");
  expect(transform).toContain("scale(1)");
});

test("all bundled photographs decode",async({page},testInfo)=>{
  await page.goto(route(testInfo,"/cinema"));
  for(let i=0;i<12;i++){
    const clipStart=[0,7,13,20,26,33,40,47,53,60,67,73][i]+2;
    await seek(page,clipStart);
    const img=page.getByTestId("visual-layer").last().locator("img");
    await expect.poll(()=>img.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
});


test("NOIR is default native 82-second source, GUIDE selection retains paused scene, time, mute and rate",async({page},testInfo)=>{
 await page.goto(route(testInfo,"/cinema"));const audio=page.locator("audio"),select=page.getByRole("combobox",{name:"Narration track"});
 await expect(select).toHaveValue("noir-track");
 await expect(audio).toHaveAttribute("src",media(testInfo,"/demo/audio/noir-track.mp3"));
 await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).readyState)).toBeGreaterThanOrEqual(2);
 expect(await audio.evaluate(a=>(a as HTMLAudioElement).duration)).toBeCloseTo(82,0);
 await seek(page,13.5);await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-03");
 await page.getByRole("button",{name:"Mute sound"}).click();
 await page.getByRole("combobox",{name:"Playback speed"}).selectOption("1.5");
 await select.selectOption("guide-track");
 await expect(audio).toHaveAttribute("src",media(testInfo,"/demo/audio/guide-track.mp3"));
 await expect.poll(()=>audio.evaluate(a=>{const el=a as HTMLAudioElement;return el.readyState>=2&&!el.seeking&&el.paused&&Math.abs(el.currentTime-13.5)<.05&&el.muted&&el.playbackRate===1.5&&Math.abs(el.volume-.85)<.01;})).toBe(true);
 await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-03");
 await expect(page.getByTestId("visual-layer").nth(1)).toHaveCSS("opacity","0.5");
 await select.selectOption("noir-track");
 await expect(audio).toHaveAttribute("src",media(testInfo,"/demo/audio/noir-track.mp3"));
 await expect.poll(()=>audio.evaluate(a=>{const el=a as HTMLAudioElement;return el.readyState>=2&&!el.seeking&&el.paused&&Math.abs(el.currentTime-13.5)<.05&&el.muted&&el.playbackRate===1.5&&Math.abs(el.volume-.85)<.01;})).toBe(true);
 await expect(page.getByTestId("visual-layer").nth(1)).toHaveCSS("opacity","0.5");
});

test("native narration switches while actually playing, then pauses and seeks on new source",async({page},testInfo)=>{
 await page.goto(route(testInfo,"/cinema"));const audio=page.locator("audio"),select=page.getByRole("combobox",{name:"Narration track"});
 await seek(page,26);await page.getByRole("button",{name:"Play film"}).click();
 await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeGreaterThan(26.1);
 const before=await audio.evaluate(a=>(a as HTMLAudioElement).currentTime);
 await select.selectOption("guide-track");
 await expect(audio).toHaveAttribute("src",media(testInfo,"/demo/audio/guide-track.mp3"));
 await expect.poll(()=>audio.evaluate(a=>{const el=a as HTMLAudioElement;return !el.paused&&el.currentTime>=26;})).toBe(true);
 await expect(page.locator("main")).toHaveAttribute("data-playing","true");
 expect(await audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeGreaterThanOrEqual(before-.05);
 expect(await audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeLessThan(before+1.5);
 await page.getByRole("button",{name:"Pause film"}).click();await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).paused)).toBe(true);
 await seek(page,54);await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-09");
 await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeCloseTo(54,1);
});

test("missing alternate GUIDE is isolated; paused selection remains paused and NOIR can recover same time",async({page},testInfo)=>{
 await page.route("**/demo/audio/guide-track.mp3",r=>r.abort());await page.goto(route(testInfo,"/cinema"));
 const audio=page.locator("audio"),select=page.getByRole("combobox",{name:"Narration track"});
 await seek(page,33);await select.selectOption("guide-track");await expect(page.getByRole("status").filter({hasText:"Sound unavailable"})).toBeVisible();
 await expect(page.locator("main")).toHaveAttribute("data-playing","false");await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-06");
 await page.getByRole("button",{name:"Play film"}).click();await expect(page.locator("main")).toHaveAttribute("data-playing","true");
 await expect.poll(async()=>Number(await page.getByRole("slider").getAttribute("value"))).toBeGreaterThan(33.1);
 await page.getByRole("button",{name:"Pause film"}).click();
 const saved=Number(await page.getByRole("slider").getAttribute("value"));
 await select.selectOption("noir-track");
 await expect.poll(()=>audio.evaluate(a=>{const el=a as HTMLAudioElement;return el.readyState>=2&&el.paused&&!el.seeking&&Math.abs(el.currentTime-33)<2;})).toBe(true);
 expect(await audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeCloseTo(saved,1);
});

test("mobile narration selector remains reachable and no horizontal overflow in portrait and landscape",async({page},testInfo)=>{
 await page.setViewportSize({width:320,height:720});await page.goto(route(testInfo,"/cinema"));
 for(const size of [{width:320,height:720},{width:844,height:390}]){
  await page.setViewportSize(size);await expect(page.getByRole("combobox",{name:"Narration track"})).toBeInViewport();await expect(page.getByRole("button",{name:"Fullscreen"})).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
 }
 await page.getByRole("combobox",{name:"Narration track"}).selectOption("guide-track");
 await expect(page.locator("audio")).toHaveAttribute("data-track","guide-track");
});

test("rapid paused track replacement cancels stale load without unintended autoplay",async({page},testInfo)=>{
 let unblock!:()=>void;const blocked=new Promise<void>(r=>{unblock=r;});
 await page.route("**/demo/audio/guide-track.mp3",async r=>{await blocked;await r.continue().catch(()=>{});});
 await page.goto(route(testInfo,"/cinema"));const audio=page.locator("audio"),select=page.getByRole("combobox",{name:"Narration track"});
 await seek(page,47);
 await select.selectOption("guide-track");await expect(audio).toHaveAttribute("data-track","guide-track");
 await select.selectOption("noir-track");unblock();
 await expect(audio).toHaveAttribute("src",media(testInfo,"/demo/audio/noir-track.mp3"));
 await expect.poll(()=>audio.evaluate(a=>{const el=a as HTMLAudioElement;return el.readyState>=2&&el.paused&&!el.seeking&&Math.abs(el.currentTime-47)<.05;})).toBe(true);
 await expect(page.locator("main")).toHaveAttribute("data-playing","false");
 await expect(page.getByRole("button",{name:"Play film"})).toBeVisible();
 await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-08");
});
