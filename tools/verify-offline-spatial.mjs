import {chromium} from "@playwright/test";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {strict as assert} from "node:assert";
const html=resolve(process.argv[2]??"artifacts/offline/Photographia-Mortalis-Multiplane.html");
const browser=await chromium.launch({...(process.env.PM_CHROMIUM_PATH?{executablePath:process.env.PM_CHROMIUM_PATH}:{}),args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
  const context=await browser.newContext({viewport:{width:1440,height:900},offline:true,serviceWorkers:"block"});
  const page=await context.newPage();const external=[];
  page.on("request",r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
  await page.goto(pathToFileURL(html).href);
  await page.getByRole("button",{name:"Activate spatial renderer"}).click();
  await page.waitForFunction(()=>document.querySelector("#stage")?.getAttribute("data-state")==="ready",{timeout:15000});
  const stage=page.locator("#stage");
  assert.equal(await stage.getAttribute("data-textures"),"2");assert.equal(await stage.getAttribute("data-geometries"),"2");
  const seek=async value=>{
    await page.getByRole("slider",{name:"Spatial camera timeline"}).evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event("input",{bubbles:true}));},value);
    await page.waitForFunction(v=>document.querySelector("#stage")?.getAttribute("data-rendered-time")===v.toFixed(3),value);
  };
  await seek(1.75);const a=await stage.locator("canvas").screenshot();assert.equal(await stage.getAttribute("data-camera-x"),"-0.120");
  await seek(5.25);const b=await stage.locator("canvas").screenshot();assert.equal(await stage.getAttribute("data-camera-x"),"0.120");assert(!a.equals(b));
  await seek(1.75);assert(a.equals(await stage.locator("canvas").screenshot()));
  await page.getByRole("button",{name:"Release renderer"}).click();
  assert.equal(await stage.getAttribute("data-state"),"inactive");assert.equal(await stage.getAttribute("data-disposed-textures"),"0");assert.equal(await stage.getAttribute("data-disposed-geometries"),"0");
  assert.deepEqual(external,[]);
  await context.close();
  const fallbackContext=await browser.newContext({offline:true});
  await fallbackContext.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(type==="webgl2")return null;return Reflect.apply(native,this,[type,...args]);};});
  const fallback=await fallbackContext.newPage();await fallback.goto(pathToFileURL(html).href);
  await fallback.getByRole("button",{name:"Activate spatial renderer"}).click();
  await fallback.waitForFunction(()=>document.querySelector("#stage")?.getAttribute("data-state")==="fallback");
  assert(await fallback.locator("#status").textContent().then(s=>s.includes("WebGL2 unavailable")));
  assert(await fallback.locator("#fallback").isVisible());
  await fallbackContext.close();
  console.log("PASS file:// OFFLINE real WebGL2; no HTTP requests; exact seek pixels; texture/geometry release; forced unsupported fallback.");
}finally{await browser.close();}
