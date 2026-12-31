import {expect,test,type Page,type BrowserContext} from "@playwright/test";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {sha256Blob} from "../src/engine/studio-media";
import {importStudioZip,exportStudioZip} from "../src/engine/studio-zip";
const photos=[{name:"Station.jpg",mimeType:"image/jpeg",buffer:readFileSync("public/demo/images/01-station.jpg")},{name:"Ballroom.jpg",mimeType:"image/jpeg",buffer:readFileSync("public/demo/images/03-ballroom.jpg")}];
const audio={name:"Original synthetic guide.mp3",mimeType:"audio/mpeg",buffer:readFileSync("public/demo/audio/guide-track.mp3")};
const digest=(a:Buffer)=>createHash("sha256").update(a).digest("hex");
async function openStudio(page:Page,mounted=false){
 await page.goto(mounted?"/lajeete/":"/");await page.getByRole("link",{name:/STUDIO.*Available \/ local authoring/i}).click();await expect(page.getByRole("heading",{name:"Make a film of stills."})).toBeVisible();await expect(page.getByRole("status").filter({hasText:"Select your own photographs"})).toBeVisible();
}
async function upload(page:Page){
 await page.getByLabel("Import photographs").setInputFiles(photos);await expect(page.getByRole("status").filter({hasText:"Photographs imported locally"})).toBeVisible({timeout:20000});await expect(page.getByTestId("studio-scene")).toHaveCount(2);
 await page.getByLabel("Import audio").setInputFiles(audio);await expect(page.getByRole("status").filter({hasText:"Audio imported locally"})).toBeVisible({timeout:20000});
}
async function seek(page:Page,t:number){
 await page.getByRole("slider",{name:"Studio preview timeline"}).evaluate((el,v)=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;setter.call(el,String(v));el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));},t);
 await expect.poll(async()=>Math.abs(Number(await page.getByTestId("studio-stage").getAttribute("data-time"))-t)).toBeLessThan(.015);
 await expect(page.getByTestId("studio-raster")).toHaveAttribute("data-render-state","ready");await expect(page.getByTestId("studio-raster")).toHaveAttribute("data-rendered-time",t.toFixed(3));await expect(page.getByTestId("studio-display")).toHaveAttribute("data-rendered-time",t.toFixed(3));
 await page.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
}
async function captureStage(page:Page){
 // Identical scroll position for visible comparison; inspector actions can
 // scroll the containing document even while the actual 960x720 raster is exact.
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
 return page.getByTestId("studio-stage").screenshot();
}
async function readSaved(page:Page){return page.evaluate(async()=>{
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{const q=indexedDB.open("photographia-mortalis-studio-local-v1",1);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
 try{const row=await new Promise<any>((resolve,reject)=>{const q=db.transaction("active-project","readonly").objectStore("active-project").get("current");q.onsuccess=()=>resolve(q.result??null);q.onerror=()=>reject(q.error);});if(!row)return null;
 const entries=row.schemaVersion===2?row.media:row.snapshot.media;
 const media=await Promise.all(entries.map(async(e:{assetId:string;blob?:Blob;mime?:string;bytes?:ArrayBuffer})=>{
  const bytes=e.bytes??await e.blob!.arrayBuffer(),mime=e.mime??e.blob!.type;
  return {id:e.assetId,bytes:bytes.byteLength,mime,sha256:Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("")};
 }));
 return {project:row.schemaVersion===2?row.project:row.snapshot.project,media,revision:row.revision,schemaVersion:row.schemaVersion};
 }finally{db.close();}
});}
async function save(page:Page){await page.getByRole("button",{name:"Save project"}).click();await expect(page.getByRole("status").filter({hasText:"Saved locally: original media"})).toBeVisible({timeout:20000});await expect(page.getByTestId("studio-save-state")).toHaveAttribute("data-dirty","false");}
async function exportZip(page:Page){const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Export ZIP"}).click()]);expect(download.suggestedFilename()).toBe("Photographia-Mortalis-Project.zip");const p=await download.path();if(!p)throw Error("Download unavailable");return readFileSync(p);}
async function stage(page:Page,bytes:Buffer){await page.getByLabel("Import Studio project ZIP").setInputFiles({name:"project.zip",mimeType:"application/zip",buffer:bytes});await expect(page.getByRole("status").filter({hasText:"Archive verified"})).toBeVisible({timeout:20000});}
function auditNetwork(context:BrowserContext,origin:string,mounted=false){
 const unexpected:string[]=[];context.on("request",r=>{if(/^https?:/.test(r.url())&&(new URL(r.url()).origin!==origin||!["GET","HEAD"].includes(r.method())||r.postData()!==null||(mounted&&!new URL(r.url()).pathname.startsWith("/lajeete/"))))unexpected.push(r.method()+" "+r.url());});return unexpected;
}
test("complete author workflow: originals, reorder, duplicate, delete, camera, cut/dissolve, real audio playback, save/reload and fresh ZIP replay",async({page,browser,browserName},testInfo)=>{
 test.setTimeout(80000);await openStudio(page,!!testInfo.config.metadata.pagesMount);const origin=new URL(page.url()).origin,network=auditNetwork(page.context(),origin,!!testInfo.config.metadata.pagesMount);await upload(page);
 const strip=page.getByTestId("studio-scene");const before=await strip.evaluateAll(els=>els.map(e=>e.getAttribute("data-scene-id")));
 await page.getByRole("button",{name:"Move earlier"}).click();expect(await strip.evaluateAll(els=>els.map(e=>e.getAttribute("data-scene-id")))).toEqual([...before].reverse());
 await page.getByRole("button",{name:"Duplicate scene"}).click();await expect(strip).toHaveCount(3);await page.getByRole("button",{name:"Duplicate scene"}).click();await expect(strip).toHaveCount(4);await page.getByRole("button",{name:"Remove scene"}).click();await expect(strip).toHaveCount(3);
 await page.getByLabel("Project title",{exact:true}).fill("Memory of a room");
 await strip.nth(0).click();await page.getByLabel("Scene title",{exact:true}).fill("The ballroom");await page.getByLabel("Scene duration",{exact:true}).fill("5");await page.getByLabel("Scene caption").fill("Light remains.");await page.getByLabel("Scene camera preset").selectOption("zoom-in");
 await page.getByLabel("End scale",{exact:true}).evaluate(el=>{const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;set.call(el,"1.18");el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));});
 await page.getByLabel("Scene transition",{exact:true}).selectOption("dissolve");await page.getByLabel("Dissolve duration").fill(".8");
 await strip.nth(1).click();await page.getByLabel("Scene title",{exact:true}).fill("Echo");await page.getByLabel("Scene camera preset").selectOption("crop-left");
 await page.getByRole("button",{name:"Play Studio preview"}).click();await expect.poll(async()=>Number(await page.getByTestId("studio-stage").getAttribute("data-time")),{timeout:10000}).toBeGreaterThan(.3);
 await expect.poll(()=>page.getByTestId("studio-audio").evaluate(el=>(el as HTMLAudioElement).paused)).toBe(false);await page.getByRole("button",{name:"Pause Studio preview"}).click();await expect.poll(()=>page.getByTestId("studio-audio").evaluate(el=>(el as HTMLAudioElement).paused)).toBe(true);
 await seek(page,4.6);await expect(page.getByTestId("studio-stage")).toHaveAttribute("data-layer-count","2");expect(Number(await page.getByTestId("studio-preview-layer").last().getAttribute("data-opacity"))).toBeCloseTo(.5,2);
 const exactRgba=(p:Page,id:string)=>p.getByTestId(id).evaluate(async el=>{
  const c=el as HTMLCanvasElement,g=c.getContext("2d")!,bytes=Uint8Array.from(g.getImageData(0,0,c.width,c.height).data),hash=await crypto.subtle.digest("SHA-256",bytes);
  return c.width+"x"+c.height+":"+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
 });const raster=(p:Page)=>exactRgba(p,"studio-raster"),pixels=await raster(page),displayPixels=(p:Page)=>exactRgba(p,"studio-display");const screenRaster=await displayPixels(page);const shot=await captureStage(page);const snapDom=()=>page.getByTestId("studio-stage").evaluate(el=>({html:el.innerHTML,bounds:el.getBoundingClientRect().toJSON()}));const firstDom=await snapDom();await seek(page,9.5);await expect(page.getByTestId("studio-stage")).toHaveAttribute("data-layer-count","1");expect((await captureStage(page)).equals(shot)).toBe(false);await seek(page,4.6);expect(await raster(page)).toBe(pixels);expect(await displayPixels(page)).toBe(screenRaster);const again=await captureStage(page);if(!again.equals(shot)){writeFileSync("artifacts/studio-repeat-first.png",shot);writeFileSync("artifacts/studio-repeat-second.png",again);writeFileSync("artifacts/studio-repeat-dom.json",JSON.stringify({first: firstDom,second:await snapDom()},null,2));}expect(again.equals(shot)).toBe(true);
 await save(page);const saved=await readSaved(page);if(!saved)throw Error("Expected committed local project");expect(saved.revision).toBe(1);expect(saved.schemaVersion).toBe(2);expect(saved.project.title).toBe("Memory of a room");expect(saved.project.scenes.map((s:any)=>s.title)).toEqual(["The ballroom","Echo","Station.jpg"]);expect(saved.project.scenes[0].duration).toBe(5);expect(saved.project.scenes[0].transition).toEqual({type:"dissolve",duration:.8});expect(saved.project.scenes[0].camera.keyframes[1].pose.scale).toBeCloseTo(1.18,3);
 expect(saved.media.map((m:any)=>m.sha256).sort()).toEqual([...photos,audio].map(x=>digest(x.buffer)).sort());
 await page.reload();await expect(page.getByRole("status").filter({hasText:"Saved project restored locally"})).toBeVisible({timeout:20000});expect(await readSaved(page)).toEqual(saved);await seek(page,4.6);expect(await raster(page)).toBe(pixels);expect(await displayPixels(page)).toBe(screenRaster);const reloadShot=await captureStage(page);if(!reloadShot.equals(shot)){writeFileSync("artifacts/studio-reload-first.png",shot);writeFileSync("artifacts/studio-reload-second.png",reloadShot);writeFileSync("artifacts/studio-reload-dom.json",JSON.stringify({first:firstDom,second:await snapDom()},null,2));}expect(reloadShot.equals(shot)).toBe(true);
 const bytes=await exportZip(page),archive=await importStudioZip(new Blob([Uint8Array.from(bytes)]));expect(archive.project).toEqual(saved.project);expect(archive.media.length).toBe(3);
 if(process.env.PM_STUDIO_ARTIFACT==="1"){writeFileSync("artifacts/Studio-Author-Roundtrip.zip",bytes);await page.screenshot({path:"artifacts/Studio-Author-Roundtrip.png",fullPage:true});}
 const fresh=await browser.newContext({viewport:page.viewportSize()!,acceptDownloads:true});const net2=auditNetwork(fresh,origin,!!testInfo.config.metadata.pagesMount),p=await fresh.newPage();
 try{await p.goto(page.url());await expect(p.getByRole("status").filter({hasText:"Select your own photographs"})).toBeVisible();await stage(p,bytes);expect(await readSaved(p)).toBeNull();await p.getByRole("button",{name:"Replace active project from ZIP"}).click();await expect(p.getByRole("status").filter({hasText:"Verified archive imported and saved atomically"})).toBeVisible({timeout:20000});expect(await readSaved(p)).toEqual(saved);
  await seek(p,4.6);expect(await raster(p)).toBe(pixels);expect(await displayPixels(p)).toBe(screenRaster);expect((await captureStage(p)).equals(shot)).toBe(true);
  await p.getByRole("button",{name:"Play Studio preview"}).click();await expect.poll(async()=>Number(await p.getByTestId("studio-stage").getAttribute("data-time"))).toBeGreaterThan(4.8);await p.getByRole("button",{name:"Pause Studio preview"}).click();
  expect(await exportZip(p)).toEqual(bytes);expect(net2).toEqual([]);
 }finally{await fresh.close();}
 expect(network).toEqual([]);console.log(`${browserName}: real local author workflow complete, 3 exact originals, 3 scenes, exact independent ZIP replay ${bytes.length} bytes`);
});
test("invalid media, corrupt ZIP, staged cancellation, quota and stale-tab conflict preserve prior project",async({page,browser,browserName},testInfo)=>{
 test.setTimeout(80000);await openStudio(page,!!testInfo.config.metadata.pagesMount);await upload(page);await save(page);const before=await readSaved(page),zip=await exportZip(page);
 await page.getByLabel("Import photographs").setInputFiles({name:"bad.jpg",mimeType:"image/jpeg",buffer:Buffer.alloc(64)});await expect(page.getByRole("status").filter({hasText:"Current project unchanged"})).toBeVisible();expect(await readSaved(page)).toEqual(before);
 const broken=Buffer.from(zip);broken[45]^=255;await page.getByLabel("Import Studio project ZIP").setInputFiles({name:"broken.zip",mimeType:"application/zip",buffer:broken});await expect(page.getByRole("status").filter({hasText:"Current project unchanged"})).toBeVisible();expect(await readSaved(page)).toEqual(before);
 const invalid=await importStudioZip(new Blob([Uint8Array.from(zip)]));const photoAsset=invalid.project.assets.find(a=>a.kind==="photo")!;const original=invalid.media.find(m=>m.assetId===photoAsset.id)!;
 // Correct JPEG header + SOF declares exact dimensions, but truncated entropy data.
 const fake=Buffer.from([0xff,0xd8,0xff,0xc0,0,17,8,2,208,3,192,3,1,17,0,2,17,0,3,17,0,0xff,0xd9]);
 const badBlob=new Blob([Uint8Array.from(fake)],{type:"image/jpeg"}),badId=await sha256Blob(badBlob),oldId=photoAsset.id;
 invalid.project.assets=invalid.project.assets.map(a=>a.id===oldId?{...a,id:badId,sha256:badId,bytes:badBlob.size}:a);invalid.project.scenes=invalid.project.scenes.map(s=>s.assetId===oldId?{...s,assetId:badId}:s);invalid.media=invalid.media.map(m=>m.assetId===oldId?{assetId:badId,blob:badBlob}:m);
 expect(original.blob.size).toBeGreaterThan(badBlob.size);const decoderInvalid=Buffer.from(await (await exportStudioZip(invalid)).arrayBuffer());await page.getByLabel("Import Studio project ZIP").setInputFiles({name:"decoder-invalid.zip",mimeType:"application/zip",buffer:decoderInvalid});await expect(page.getByRole("status").filter({hasText:/could not decode photograph|decode timed out/})).toBeVisible({timeout:20000});expect(await readSaved(page)).toEqual(before);
 const candidate=await importStudioZip(new Blob([Uint8Array.from(zip)]));candidate.project.title="A different valid archive";const good=Buffer.from(await (await exportStudioZip(candidate)).arrayBuffer());await stage(page,good);await page.getByRole("button",{name:"Cancel import"}).click();expect(await readSaved(page)).toEqual(before);
 await page.getByLabel("Project title",{exact:true}).fill("Unsaved work");await page.evaluate(()=>{const original=IDBObjectStore.prototype.put;Object.defineProperty(window,"__restoreStudioPut",{value:()=>{IDBObjectStore.prototype.put=original},configurable:true});IDBObjectStore.prototype.put=function(){throw new DOMException("Synthetic quota test","QuotaExceededError");};});
 await page.getByRole("button",{name:"Save project"}).click();await expect(page.getByRole("status").filter({hasText:"quota exceeded"})).toBeVisible();expect(await readSaved(page)).toEqual(before);await expect(page.getByLabel("Project title",{exact:true})).toHaveValue("Unsaved work");
 await stage(page,good);await page.getByRole("button",{name:"Replace active project from ZIP"}).click();await expect(page.getByRole("status").filter({hasText:"quota exceeded"})).toBeVisible();expect(await readSaved(page)).toEqual(before);await expect(page.getByLabel("Project title",{exact:true})).toHaveValue("Unsaved work");
 await page.evaluate(()=>{(window as any).__restoreStudioPut()});await page.getByRole("button",{name:"Cancel import"}).click();
 // Two tabs, one origin, one optimistic revision. Never overwrite newer save.
 const p2=await page.context().newPage();await p2.goto(page.url());await expect(p2.getByRole("status").filter({hasText:"Saved project restored locally"})).toBeVisible();await p2.getByLabel("Project title",{exact:true}).fill("Newer tab");await save(p2);await page.getByRole("button",{name:"Save project"}).click();await expect(page.getByRole("status").filter({hasText:"Another tab changed"})).toBeVisible();expect((await readSaved(page))?.project.title).toBe("Newer tab");await p2.close();
 console.log(`${browserName}: failed invalid input/corrupt ZIP/quota and cross-tab conflict preserve prior originals; quota fault injection only, not physical storage exhaustion`);
});
test("mobile author preview, keyboard, reduced motion and initial no media",async({page},testInfo)=>{
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:"reduce"});await openStudio(page,!!testInfo.config.metadata.pagesMount);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);await upload(page);
 await page.getByLabel("Scene camera preset").selectOption("zoom-in");await seek(page,6);await expect(page.getByTestId("studio-preview-layer").first()).toHaveAttribute("data-transform",/scale\(1\)/);
 await page.getByRole("region",{name:"Studio film preview"}).focus();await page.keyboard.press("ArrowRight");await expect.poll(async()=>Number(await page.getByTestId("studio-stage").getAttribute("data-time"))).toBeCloseTo(6.25,2);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("loaded Studio creates, saves and exports entirely offline",async({page},testInfo)=>{
 await openStudio(page,!!testInfo.config.metadata.pagesMount);await page.context().setOffline(true);try{await upload(page);await seek(page,2);await save(page);const row=await readSaved(page);expect(row?.media.length).toBe(3);const zip=await exportZip(page);expect((await importStudioZip(new Blob([Uint8Array.from(zip)]))).project).toEqual(row?.project);}finally{await page.context().setOffline(false);}
});

test("actual fixed canvas raster blends photo pixels once per dissolve and preserves still PNG bytes",async({page},testInfo)=>{
 await openStudio(page,!!testInfo.config.metadata.pagesMount);const make=async(color:string)=>Buffer.from(await page.evaluate(c=>{const el=document.createElement("canvas");el.width=32;el.height=24;const g=el.getContext("2d")!;g.fillStyle=c;g.fillRect(0,0,32,24);return el.toDataURL("image/png").split(",")[1];},color),"base64");
 const a=await make("#ff0000"),b=await make("#00ff00");await page.getByLabel("Import photographs").setInputFiles([{name:"Red.png",mimeType:"image/png",buffer:a},{name:"Green.png",mimeType:"image/png",buffer:b}]);
 await expect(page.getByRole("status").filter({hasText:"Photographs imported locally"})).toBeVisible();await page.getByTestId("studio-scene").first().click();await page.getByLabel("Scene transition",{exact:true}).selectOption("dissolve");await seek(page,3.75);
 const pixel=await page.getByTestId("studio-raster").evaluate(el=>Array.from((el as HTMLCanvasElement).getContext("2d")!.getImageData(480,360,1,1).data));
 expect(pixel[0]).toBeGreaterThanOrEqual(127);expect(pixel[0]).toBeLessThanOrEqual(128);expect(pixel[1]).toBeGreaterThanOrEqual(127);expect(pixel[1]).toBeLessThanOrEqual(128);expect(pixel.slice(2)).toEqual([0,255]);await save(page);expect((await readSaved(page))?.media.map(m=>m.sha256).sort()).toEqual([digest(a),digest(b)].sort());
});

test("read valid legacy v1 record without mutating it; next save commits v2 original bytes atomically",async({page,browserName},testInfo)=>{
 await openStudio(page,!!testInfo.config.metadata.pagesMount);await upload(page);await save(page);const before=await readSaved(page);if(!before)throw Error("Missing byte record");
 // Synthetic migration fixture only. Real WebKit previously failed Blob
 // preparation; when this platform refuses the legacy record, verify that
 // failure does not alter the already committed v2 record. Do not mask errors.
 const result=await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const q=indexedDB.open("photographia-mortalis-studio-local-v1",1);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
  try{
   return await new Promise<{stored:boolean;message:string}>(resolve=>{
    const tx=db.transaction("active-project","readwrite"),s=tx.objectStore("active-project"),read=s.get("current");let msg="";
    tx.oncomplete=()=>resolve({stored:true,message:""});tx.onabort=()=>resolve({stored:false,message:msg||tx.error?.message||"Unknown error"});
    read.onsuccess=()=>{const r=read.result;const media=r.media.map((e:{assetId:string;bytes:ArrayBuffer;mime:string})=>({assetId:e.assetId,blob:new Blob([e.bytes],{type:e.mime})}));try{const write=s.put({schemaVersion:1,revision:r.revision,snapshot:{project:{...r.project,schemaVersion:1},media}},"current");write.onerror=()=>{msg=write.error?.message??"";};}catch(e){msg=e instanceof Error?e.message:String(e);tx.abort();}};
   });
  }finally{db.close();}
 });
 if(!result.stored){expect(browserName).toBe("webkit");expect(result.message).toMatch(/Blob\/File|Blob|File data/);expect(await readSaved(page)).toEqual(before);console.log(`${browserName}: genuine legacy Blob structured-clone issue reproduced, v2 original bytes retained`);return;}
 const old=await readSaved(page);expect(old?.schemaVersion).toBe(1);expect(old?.media).toEqual(before.media);
 await page.reload();await expect(page.getByRole("status").filter({hasText:"Saved project restored locally"})).toBeVisible();expect(await readSaved(page)).toEqual(old);
 await save(page);const restored=await readSaved(page);expect(restored?.schemaVersion).toBe(2);expect(restored?.revision).toBe(before.revision+1);expect(restored?.project).toEqual(before.project);expect(restored?.media).toEqual(before.media);
});
