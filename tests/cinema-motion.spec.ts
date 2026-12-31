import {expect,test,type Page,type TestInfo} from "@playwright/test";
const route=(info:TestInfo)=>info.config.metadata.pagesMount?"/lajeete/cinema/":"/cinema";
const starts=[0,7,13,20,26,33,40,47,53,60,67,73];
const moves=new Set([0,1,2,3,6,7,8,9,10]);
const image=(page:Page)=>page.getByTestId("visual-layer").last().locator("img");
async function seek(page:Page,t:number){
 await page.getByRole("slider",{name:"Seek film timeline"}).evaluate((el,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(el,String(v));el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));},t);
 await page.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
}
async function pixels(page:Page,a:Buffer,b:Buffer){
 return page.evaluate(async images=>{
  const [x,y]=await Promise.all(images.map(async s=>{const i=new Image();i.src=s;await i.decode();return i;})),c=document.createElement("canvas");c.width=x.width;c.height=x.height;const g=c.getContext("2d")!;g.drawImage(x,0,0);const A=g.getImageData(0,0,c.width,c.height).data;g.clearRect(0,0,c.width,c.height);g.drawImage(y,0,0);const B=g.getImageData(0,0,c.width,c.height).data;let sum=0;for(let i=0;i<A.length;i+=4)sum+=(Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2]))/3;return sum/(A.length/4);
 },[a,b].map(p=>"data:image/png;base64,"+p.toString("base64")));
}
for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
 test(`actual main Cinema 9 visibly moving shots, 3 static holds, bounded repeat seek ${viewport.width}px`,async({page},info)=>{
  test.setTimeout(80000);await page.setViewportSize(viewport);await page.goto(route(info));
  await expect(page.locator("main")).toHaveAttribute("data-motion-version","photographic-motion-v2");await page.getByRole("button",{name:"Toggle captions"}).click();
  await expect(page.getByRole("button",{name:"Enable prepared chair spatial shot"})).toHaveAttribute("aria-pressed","false");
  const stage=page.getByTestId("stage");
  for(let i=0;i<starts.length;i++){
   const transforms:string[]=[],shots:Buffer[]=[];
   for(const time of [1.1,3.5,5.9]){
    await seek(page,starts[i]+time);await expect(stage).toHaveAttribute("data-scene","scene-"+String(i+1).padStart(2,"0"));
    await image(page).evaluate(el=>(el as HTMLImageElement).decode());
    transforms.push((await image(page).getAttribute("style"))!);
    const cover=await image(page).evaluate(el=>{const a=el.getBoundingClientRect(),b=el.closest('[data-testid="stage"]')!.getBoundingClientRect();return a.left<=b.left+.75&&a.top<=b.top+.75&&a.right>=b.right-.75&&a.bottom>=b.bottom-.75;});expect(cover).toBe(true);
    shots.push(await stage.screenshot());
   }
   const first=await pixels(page,shots[0],shots[1]),last=await pixels(page,shots[1],shots[2]),span=await pixels(page,shots[0],shots[2]);
   if(moves.has(i)){expect(new Set(transforms).size).toBe(3);expect(first).toBeGreaterThan(3);expect(last).toBeGreaterThan(3);expect(span).toBeGreaterThan(6);}
   else{expect(new Set(transforms).size).toBe(1);expect(span).toBeLessThan(1);}
   await seek(page,starts[i]+1.1);await expect(image(page)).toHaveAttribute("style",transforms[0]);expect(await pixels(page,shots[0],await stage.screenshot())).toBeLessThan(1);
   console.log(`Cinema ${viewport.width}px scene ${i+1}: early-mid ${first.toFixed(2)}, mid-late ${last.toFixed(2)}, early-late ${span.toFixed(2)} RGB MAE`);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
 });
}
test("main Cinema real audio playback visibly advances opening camera and reduced motion restores full still",async({page},info)=>{
 await page.goto(route(info));await page.getByRole("button",{name:"Toggle captions"}).click();await seek(page,1.1);
 const audio=page.locator("audio"),stage=page.getByTestId("stage"),first=await stage.screenshot(),transform=await image(page).getAttribute("style");
 await page.getByRole("button",{name:"Play film"}).click();await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeGreaterThan(2.2);await page.getByRole("button",{name:"Pause film"}).click();
 expect(await image(page).getAttribute("style")).not.toBe(transform);expect(await pixels(page,first,await stage.screenshot())).toBeGreaterThan(3);
 await page.emulateMedia({reducedMotion:"reduce"});await seek(page,1.1);await expect(image(page)).toHaveAttribute("style",/translate\(0%, 0%\) scale\(1\)/);const still=await stage.screenshot();
 await seek(page,5.9);await expect(image(page)).toHaveAttribute("style",/translate\(0%, 0%\) scale\(1\)/);expect(await pixels(page,still,await stage.screenshot())).toBeLessThan(1);
});
test("main Cinema optional genuine prepared chair remains on same audio time; unsupported fallback remains moving",async({page,browserName},info)=>{
 await page.goto(route(info));await seek(page,54.1);const stage=page.getByTestId("stage"),original=await image(page).getAttribute("style");
 const capable=await page.evaluate(()=>{const c=document.createElement("canvas"),g=c.getContext("webgl2"),ok=!!g;g?.getExtension("WEBGL_lose_context")?.loseContext();return ok;});
 await page.getByRole("button",{name:"Enable prepared chair spatial shot"}).click();const pane=page.getByTestId("spatial-scene-layer");
 const actual=browserName==="chromium"||capable;await expect(pane).toHaveAttribute("data-render-state",actual?"ready":"fallback",{timeout:20000});
 if(actual){await expect(pane).toHaveAttribute("data-draw-calls","2");await expect(pane).toHaveAttribute("data-textures","2");const left=await pane.locator("canvas").screenshot();await seek(page,58.9);await expect(pane).toHaveAttribute("data-rendered-time","5.900");expect((await pane.locator("canvas").screenshot()).equals(left)).toBe(false);await seek(page,54.1);await expect(pane).toHaveAttribute("data-rendered-time","1.100");expect((await pane.locator("canvas").screenshot()).equals(left)).toBe(true);}
 else{await expect(pane.getByRole("status")).toContainText("2D MOTION FALLBACK");await seek(page,58.9);expect(await pane.locator("img").getAttribute("style")).not.toBe(original);await seek(page,54.1);}
 await expect.poll(()=>page.locator("audio").evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeCloseTo(54.1,1);
 await page.getByRole("button",{name:"Enable prepared chair spatial shot"}).click();await expect(stage.getByTestId("spatial-scene-layer")).toHaveCount(0);await expect(image(page)).toHaveAttribute("style",original!);
});
test("forced missing WebGL2 retains actual moving chair fallback",async({page},info)=>{
 await page.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){if(type==="webgl2")return null;return Reflect.apply(native,this,[type,...args]);} as typeof native;});
 await page.goto(route(info));await seek(page,54.1);await page.getByRole("button",{name:"Enable prepared chair spatial shot"}).click();const pane=page.getByTestId("spatial-scene-layer");
 await expect(pane).toHaveAttribute("data-render-state","fallback");await expect(pane.getByRole("status")).toContainText("2D MOTION FALLBACK");const first=await pane.locator("img").getAttribute("style");await seek(page,58.9);expect(await pane.locator("img").getAttribute("style")).not.toBe(first);
 await page.emulateMedia({reducedMotion:"reduce"});await expect(pane).toHaveCount(0);await expect(image(page)).toHaveAttribute("style",/translate\(0%, 0%\) scale\(1\)/);
});
test("missing prepared foreground is isolated and retains actual moving original chair",async({page},info)=>{
 await page.route("**/demo/spatial/chair-foreground.png",r=>r.fulfill({status:404,body:"Unavailable"}));
 await page.goto(route(info));await seek(page,54.1);await page.getByRole("button",{name:"Enable prepared chair spatial shot"}).click();
 const pane=page.getByTestId("spatial-scene-layer");await expect(pane).toHaveAttribute("data-render-state","fallback",{timeout:20000});await expect(pane.getByRole("status")).toContainText("2D MOTION FALLBACK");
 await expect.poll(()=>pane.locator("img").evaluate(i=>(i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 const first=await pane.locator("img").getAttribute("style");await seek(page,58.9);expect(await pane.locator("img").getAttribute("style")).not.toBe(first);
});
