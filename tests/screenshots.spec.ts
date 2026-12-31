import {expect,test} from "@playwright/test";
import {mkdir} from "node:fs/promises";
import {join} from "node:path";

const root=join(process.cwd(),"artifacts/design-review/screenshots");
const sizes=[[1920,1080],[1440,900],[1280,720],[768,1024],[390,844]] as const;
test.describe.configure({mode:"serial"});
for(const [width,height] of sizes){
  test(`design review ${width}x${height}`,async({page,browserName})=>{
    test.skip(process.env.PM_SCREENSHOTS!=="1","Run PM_SCREENSHOTS=1 for actual screenshot evidence");
    await mkdir(root,{recursive:true});
    await page.setViewportSize({width,height});
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.goto("/");
    await expect.poll(()=>page.locator(".poster img, main img").first().evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.screenshot({path:join(root,`landing-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.goto("/cinema");
    await expect.poll(()=>page.getByTestId("stage").locator("img").first().evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.screenshot({path:join(root,`cinema-ready-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.getByRole("button",{name:"Next scene"}).click();
    await expect.poll(()=>page.getByTestId("stage").locator("img").last().evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.screenshot({path:join(root,`cinema-scene-${width}x${height}-${browserName}.png`),fullPage:true});
    await page.goto("/reader");
    await expect.poll(()=>page.getByTestId("stage").locator("img").first().evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.screenshot({path:join(root,`reader-${width}x${height}-${browserName}.png`),fullPage:true});
  });
}
test("design review error state",async({page,browserName})=>{
  test.skip(process.env.PM_SCREENSHOTS!=="1","Run PM_SCREENSHOTS=1");
  await mkdir(root,{recursive:true});
  await page.setViewportSize({width:1440,height:900});
  await page.route("**/demo/images/01-station.jpg",r=>r.abort());
  await page.goto("/cinema");
  await expect(page.getByText("MEDIA UNAVAILABLE")).toBeVisible();
  await page.screenshot({path:join(root,`media-fallback-1440x900-${browserName}.png`)});
});
