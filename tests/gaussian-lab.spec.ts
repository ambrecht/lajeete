import {expect,test,type Page} from "@playwright/test";
import {readFileSync} from "node:fs";
const pane=(p:Page)=>p.getByTestId("gaussian-renderer");
const file="public/demo/splats/ballroom-authored-gaussians.ply";
async function seek(page:Page,value:number){await page.getByRole("slider",{name:"Gaussian camera timeline"}).evaluate((el,v)=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;setter.call(el,String(v));el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));},value);}
async function activate(page:Page,browser:string){
  const supported=await page.evaluate(()=>{const canvas=document.createElement("canvas"),gl=canvas.getContext("webgl2");const ok=!!gl;gl?.getExtension("WEBGL_lose_context")?.loseContext();return ok;});
  await page.getByRole("button",{name:"Activate Gaussian renderer"}).click();
  if(browser==="chromium"||supported){await expect(pane(page)).toHaveAttribute("data-render-state","ready",{timeout:25000});return true;}
  await expect(pane(page)).toHaveAttribute("data-render-state","fallback",{timeout:15000});await expect(pane(page).getByRole("status")).toContainText("WebGL2 unavailable");await expect(pane(page).locator("img")).toBeVisible();console.log(`${browser}: actual unavailable WebGL2 Gaussian static fallback`);return false;
}
async function assertVisiblePixels(page:Page,png:Buffer){
  const statistics=await page.evaluate(async data=>{const img=new Image();img.src=data;await img.decode();const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;const ctx=canvas.getContext('2d')!;ctx.drawImage(img,0,0);const values=ctx.getImageData(0,0,canvas.width,canvas.height).data;let min=255,max=0,lit=0;for(let i=0;i<values.length;i+=4){min=Math.min(min,values[i]);max=Math.max(max,values[i]);if(values[i]>10)lit++;}return {min,max,lit,pixels:values.length/4};},'data:image/png;base64,'+png.toString('base64'));
  expect(statistics.max-statistics.min).toBeGreaterThan(30);expect(statistics.lit/statistics.pixels).toBeGreaterThan(.5);
}
test("same original ballroom comparison is reachable and Spark opt-in",async({page})=>{
  const requests:string[]=[];page.on('request',r=>requests.push(r.url()));await page.goto('/camera-lab');await page.getByRole('link',{name:/Gaussian splat/}).click();
  await expect(page.getByRole('heading',{name:'The empty ballroom.'})).toBeVisible();await expect(page.getByText('MANUALLY AUTHORED / NOT REAL 3D RECONSTRUCTION')).toBeVisible();
  for(const id of ['gaussian-static','gaussian-image-plane','gaussian-renderer']){const p=page.getByTestId(id);await expect(p.locator('img')).toHaveAttribute('src',/\/demo\/images\/03-ballroom\.jpg/);}
  await expect(pane(page)).toHaveAttribute('data-render-state','inactive');await expect(pane(page).locator('canvas')).toHaveCount(0);expect(requests.filter(url=>url.includes('ballroom-authored-gaussians.ply'))).toHaveLength(0);
});
test("actual Spark decode and draw; independent repeated seek pixels",async({page,browserName})=>{
  const external:string[]=[];page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:3081'))external.push(r.url());});await page.goto('/camera-lab/gaussian');if(!await activate(page,browserName))return;
  const p=pane(page);await expect(p).toHaveAttribute('data-splat-count','27648');await expect(p).toHaveAttribute('data-active-splats','27648');await expect(p).toHaveAttribute('data-draw-calls','1');await expect(p).toHaveAttribute('data-triangles','55296');
  await seek(page,1.75);await expect(p).toHaveAttribute('data-rendered-time','1.750',{timeout:15000});await expect(p).toHaveAttribute('data-camera-x','-0.120');const a=await p.locator('canvas').screenshot();await assertVisiblePixels(page,a);
  const cropA=await page.getByTestId('gaussian-image-plane').locator('img').getAttribute('style');await seek(page,5.25);await expect(p).toHaveAttribute('data-rendered-time','5.250',{timeout:15000});await expect(p).toHaveAttribute('data-camera-x','0.120');const b=await p.locator('canvas').screenshot();await assertVisiblePixels(page,b);expect(a.equals(b)).toBe(false);expect(await page.getByTestId('gaussian-image-plane').locator('img').getAttribute('style')).not.toBe(cropA);
  await seek(page,1.75);await expect(p).toHaveAttribute('data-rendered-time','1.750',{timeout:15000});expect((await p.locator('canvas').screenshot()).equals(a)).toBe(true);expect(external).toEqual([]);console.log(`${browserName}: real Spark decoded 27648 Gaussian splats, 1 draw, 55296 instanced triangles, repeat seek exact`);
});
test("actual reduced motion reuse, responsive economy raster and keyboard seek",async({page,browserName})=>{
  await page.setViewportSize({width:1440,height:900});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/camera-lab/gaussian');if(!await activate(page,browserName))return;
  const p=pane(page);const count=await p.getAttribute('data-render-count');await seek(page,5.25);await expect(p).toHaveAttribute('data-rendered-time','5.250',{timeout:15000});await expect(p).toHaveAttribute('data-camera-x','0.000');await expect(p).toHaveAttribute('data-render-count',count!);
  await page.emulateMedia({reducedMotion:'no-preference'});await expect(p).toHaveAttribute('data-camera-x','0.120',{timeout:15000});const reference=Number(await p.getAttribute('data-buffer-width'));
  await page.getByRole('combobox',{name:'Gaussian preview quality'}).selectOption('economy');await expect.poll(async()=>Number(await p.getAttribute('data-buffer-width'))).toBeLessThan(reference);await expect(p).toHaveAttribute('data-splat-count','27648');await expect(p).toHaveAttribute('data-camera-x','0.120');
  await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);await page.locator('h1').click();await page.keyboard.press('ArrowLeft');await expect(p).toHaveAttribute('data-rendered-time','5.000',{timeout:15000});
});
test("compatible user PLY remains local and invalid file preserves selected source",async({page,browserName})=>{
  let requests=0;page.on('request',r=>{if(r.url().includes('ballroom-authored-gaussians.ply'))requests++;});await page.goto('/camera-lab/gaussian');
  await page.locator('input[type="file"]').setInputFiles({name:'invalid.ply',mimeType:'application/octet-stream',buffer:Buffer.alloc(120,1)});await expect(page.getByRole('status').filter({hasText:'PLY header'})).toBeVisible();await expect(page.getByTestId('gaussian-source')).toHaveText('AUTHORED BALLROOM');
  await page.locator('input[type="file"]').setInputFiles({name:'local-authored-test.ply',mimeType:'application/octet-stream',buffer:readFileSync(file)});await expect(page.getByRole('status').filter({hasText:'Compatible local file validated'})).toBeVisible();await expect(page.getByTestId('gaussian-source')).toContainText('LOCAL FILE');await expect(pane(page)).toHaveAttribute('data-source-kind','local');expect(requests).toBe(0);
  if(await activate(page,browserName)){await expect(pane(page)).toHaveAttribute('data-splat-count','27648');await assertVisiblePixels(page,await pane(page).locator('canvas').screenshot());}
  expect(requests).toBe(0);await page.getByRole('button',{name:'Return to authored ballroom'}).click();await expect(page.getByTestId('gaussian-source')).toHaveText('AUTHORED BALLROOM');await expect(pane(page)).toHaveAttribute('data-render-state','inactive');expect(requests).toBe(0);
});
test("blocked WebGL2 fallback preserves original",async({page})=>{
  await page.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){if(type==='webgl2')return null;return Reflect.apply(native,this,[type,...args]);} as typeof native;});
  await page.goto('/camera-lab/gaussian');await page.getByRole('button',{name:'Activate Gaussian renderer'}).click();await expect(pane(page)).toHaveAttribute('data-render-state','fallback',{timeout:15000});await expect(pane(page).getByRole('status')).toContainText('WebGL2 unavailable');await expect(pane(page).locator('img')).toBeVisible();await expect(page.getByRole('button',{name:'Play Gaussian camera'})).toBeDisabled();
});
test("missing actual local PLY gives static asset fallback",async({page,browserName})=>{
  await page.route('**/demo/splats/ballroom-authored-gaussians.ply',r=>r.fulfill({status:404,body:'Missing'}));await page.goto('/camera-lab/gaussian');await page.getByRole('button',{name:'Activate Gaussian renderer'}).click();await expect(pane(page)).toHaveAttribute('data-render-state','fallback',{timeout:20000});await expect(pane(page).locator('img')).toBeVisible();if(browserName==='chromium')await expect(pane(page).getByRole('status')).toContainText('PLY could not be loaded');
});
test("actual context release and clean repeated activation; retained Spark counters disclosed",async({page,browserName})=>{
  await page.goto('/camera-lab/gaussian');if(!await activate(page,browserName))return;const p=pane(page);const textures=Number(await p.getAttribute('data-textures')),geometries=Number(await p.getAttribute('data-geometries'));
  const handle=await p.locator('canvas').elementHandle();const ext=await handle!.evaluate(el=>!!(el as HTMLCanvasElement).getContext('webgl2')?.getExtension('WEBGL_lose_context'));
  await page.getByRole('button',{name:'Release Gaussian renderer'}).click();await expect(p).toHaveAttribute('data-render-state','inactive');await expect(p.locator('canvas')).toHaveCount(0);const retainedTextures=Number(await p.getAttribute('data-disposed-textures')),retainedGeometries=Number(await p.getAttribute('data-disposed-geometries'));expect(retainedTextures).toBeLessThan(textures);expect(retainedGeometries).toBeLessThan(geometries);
  if(ext){await expect(p).toHaveAttribute('data-context-release-requested','true');await expect.poll(()=>handle!.evaluate(el=>Boolean((el as HTMLCanvasElement).getContext('webgl2')?.isContextLost()))).toBe(true);}
  await page.getByRole('button',{name:'Activate Gaussian renderer'}).click();await expect(p).toHaveAttribute('data-render-state','ready',{timeout:25000});await expect(p).toHaveAttribute('data-textures',String(textures));await expect(p).toHaveAttribute('data-geometries',String(geometries));
  console.log(`${browserName}: Spark retained pre-context-release accounting ${retainedTextures} texture(s), ${retainedGeometries} geometry(s), context loss extension ${ext}`);
});
test("actual Gaussian context loss fallback and manual retry",async({page,browserName})=>{
  await page.goto('/camera-lab/gaussian');if(!await activate(page,browserName))return;const p=pane(page);
  const lost=await p.locator('canvas').evaluate(el=>{const ext=(el as HTMLCanvasElement).getContext('webgl2')?.getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();return true;});if(!lost){if(browserName==='chromium')throw Error('Chromium context loss extension unavailable');return;}
  await expect(p).toHaveAttribute('data-render-state','fallback',{timeout:15000});await expect(p.getByRole('status')).toContainText('context lost');await expect(p.locator('img')).toBeVisible();await page.getByRole('button',{name:'Retry Gaussian renderer'}).click();await expect(p).toHaveAttribute('data-render-state','ready',{timeout:25000});
});
test("shared playback clock advances, pause then exact seek completes async sort",async({page,browserName})=>{
  await page.goto('/camera-lab/gaussian');if(!await activate(page,browserName))return;await page.getByRole('button',{name:'Play Gaussian camera'}).click();await expect.poll(async()=>Number((await page.getByTestId('gaussian-time').innerText()).split('/')[0]),{timeout:10000}).toBeGreaterThan(.4);await page.getByRole('button',{name:'Pause Gaussian camera'}).click();await seek(page,5.25);await expect(pane(page)).toHaveAttribute('data-rendered-time','5.250',{timeout:20000});await expect(pane(page)).toHaveAttribute('data-camera-x','0.120');
});

test("release during pending local asset fetch cancels without a stale ready frame",async({page,browserName})=>{
  const supported=await page.goto('/camera-lab/gaussian').then(()=>page.evaluate(()=>{const c=document.createElement('canvas'),gl=c.getContext('webgl2');const ok=!!gl;gl?.getExtension('WEBGL_lose_context')?.loseContext();return ok;}));
  if(browserName!=="chromium"&&!supported){await activate(page,browserName);return;}
  let unblock!:()=>void;const gate=new Promise<void>(resolve=>{unblock=resolve;});
  const path='**/demo/splats/ballroom-authored-gaussians.ply';await page.route(path,async route=>{await gate;try{await route.continue();}catch{}});
  const request=page.waitForRequest(r=>r.url().endsWith('/ballroom-authored-gaussians.ply'));
  await page.getByRole('button',{name:'Activate Gaussian renderer'}).click();await request;await expect(pane(page)).toHaveAttribute('data-render-state','loading');
  await page.getByRole('button',{name:'Release Gaussian renderer'}).click();await expect(pane(page)).toHaveAttribute('data-render-state','inactive');await expect(pane(page).locator('canvas')).toHaveCount(0);unblock();await page.unroute(path);
  await page.getByRole('button',{name:'Activate Gaussian renderer'}).click();await expect(pane(page)).toHaveAttribute('data-render-state','ready',{timeout:25000});await expect(pane(page)).toHaveAttribute('data-splat-count','27648');
});
