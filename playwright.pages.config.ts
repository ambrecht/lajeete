import {defineConfig,devices} from "@playwright/test";
const executablePath=process.env.PM_CHROMIUM_PATH||undefined;
const live=process.env.PM_PAGES_LIVE==="1";
export default defineConfig({
  testDir:"./tests",
  testMatch:["**/pages-static.spec.ts","**/video-lab.spec.ts","**/ballroom-lab.spec.ts","**/studio.spec.ts","**/cinema.spec.ts","**/cinema-motion.spec.ts","**/montage.spec.ts","**/continuity.spec.ts","**/studio-spatial.spec.ts","**/studio-scene-audio.spec.ts","**/studio-timeline.spec.ts"],
  metadata:{pagesMount:true},
  timeout:30000,
  retries:0,
  workers:2,
  use:{baseURL:live?"https://ambrecht.github.io":"http://127.0.0.1:3093",trace:"retain-on-failure",screenshot:"only-on-failure"},
  projects:[{name:"chromium",use:{...devices["Desktop Chrome"],launchOptions:{...(executablePath?{executablePath}:{}),args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",...(executablePath?["--no-sandbox"]:[])]}}}],
  ...(live?{}:{webServer:{command:"node tools/serve-pages-export.mjs",url:"http://127.0.0.1:3093/lajeete/",timeout:15000,reuseExistingServer:false}})
});
