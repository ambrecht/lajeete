import {expect,test,type Page} from "@playwright/test";
const mount="/lajeete";
const seek=async(page:Page,seconds:number,name="Seek film timeline")=>{
 await page.getByRole("slider",{name}).evaluate((element,value)=>{
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(element,String(value));
  element.dispatchEvent(new Event("input",{bubbles:true}));element.dispatchEvent(new Event("change",{bubbles:true}));
 },seconds);
};
async function decoded(page:Page,selector:string){
 await expect.poll(()=>page.locator(selector).first().evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
}
test("static project mount: real navigation, decoded images, no rooted network requests",async({page})=>{
 const rooted:string[]=[];const failures:string[]=[];
 page.on("request",r=>{const u=new URL(r.url());if(u.origin==="http://127.0.0.1:3093"&&!u.pathname.startsWith(mount+"/"))rooted.push(u.pathname);});
 page.on("response",r=>{if(r.status()>=400)failures.push(r.url()+" "+r.status());});
 await page.goto(mount+"/");await expect(page.getByRole("heading",{name:"Photographia Mortalis"})).toBeVisible();
 await decoded(page,"img");
 await page.getByRole("link",{name:"Enter cinema"}).click();await expect(page).toHaveURL(mount+"/cinema/");
 await decoded(page,"img");await page.getByRole("link",{name:"PHOTO-ROMAN"}).click();
 await expect(page).toHaveURL(mount+"/reader/");await decoded(page,"img");
 await page.getByRole("button",{name:"Next"}).click();await expect(page.getByRole("heading",{name:"Below the city"})).toBeVisible();
 expect(rooted).toEqual([]);expect(failures).toEqual([]);
});
test("direct exported cinema: prefixed audio ready, real play/pause/seek and all 12 decoded photos",async({page})=>{
 await page.goto(mount+"/cinema/");
 const audio=page.locator("audio");await expect(audio).toHaveAttribute("src",mount+"/demo/audio/guide-track.mp3");
 await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).readyState)).toBeGreaterThanOrEqual(2);
 await page.getByRole("button",{name:"Start film",exact:true}).click();
 await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeGreaterThan(.1);
 await page.getByRole("button",{name:"Pause film"}).click();
 await expect(page.locator("main")).toHaveAttribute("data-playing","false");
 await seek(page,7);await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-02");
 await expect.poll(()=>audio.evaluate(a=>(a as HTMLAudioElement).currentTime)).toBeCloseTo(7,1);
 for(const t of [2,9,15,22,28,35,42,49,55,62,69,75]){await seek(page,t);const img=page.getByTestId("visual-layer").last().locator("img");await expect.poll(()=>img.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);}
});
test("direct nested routes: live multiplane with prefixed assets, hybrid seek and static fallback",async({page})=>{
 const spatial:string[]=[];page.on("request",r=>{if(r.url().includes("/demo/spatial/"))spatial.push(new URL(r.url()).pathname);});
 await page.goto(mount+"/camera-lab/multiplane/");await decoded(page,"img");
 await page.getByRole("button",{name:"Activate spatial renderer"}).click();
 const renderer=page.getByTestId("spatial-renderer");
 await expect(renderer).toHaveAttribute("data-render-state","ready",{timeout:15000});
 await expect(renderer).toHaveAttribute("data-textures","2");
 expect(spatial).toContain(mount+"/demo/spatial/chair-foreground.png");
 expect(spatial).toContain(mount+"/demo/spatial/chair-background-padded.png");
 await page.goto(mount+"/cinema/spatial-study/");await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","study-photo-a");
 await seek(page,5);const fallback=page.getByTestId("spatial-scene-layer");
 await expect(fallback).toHaveAttribute("data-render-state","disabled");await expect(fallback.locator("img")).toHaveAttribute("src",mount+"/demo/images/09-chair.jpg");
 await expect.poll(()=>fallback.locator("img").evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});
test("direct camera lab and missing-media fallback remain safe under mount",async({page})=>{
 await page.goto(mount+"/camera-lab/");await decoded(page,"img");
 await page.route("**/demo/images/01-station.jpg",r=>r.abort());
 await page.goto(mount+"/cinema/");await expect(page.getByText("MEDIA UNAVAILABLE")).toBeVisible();
 await page.getByRole("button",{name:"Next scene"}).click();await expect(page.getByTestId("stage")).toHaveAttribute("data-scene","scene-02");
});
test("missing spatial layer on nested mounted route retains decoded fallback",async({page})=>{
 await page.route("**/demo/spatial/chair-foreground.png",r=>r.abort());
 await page.goto(mount+"/camera-lab/multiplane/");await page.getByRole("button",{name:"Activate spatial renderer"}).click();
 const renderer=page.getByTestId("spatial-renderer");
 await expect(renderer).toHaveAttribute("data-render-state","fallback",{timeout:15000});
 await expect.poll(()=>renderer.locator("img").evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});
