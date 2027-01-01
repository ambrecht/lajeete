import {defineConfig,devices} from "@playwright/test";
const executablePath=process.env.PM_CHROMIUM_PATH||undefined;
export default defineConfig({
  testDir:"./tests",
  testMatch:process.env.PM_SCREENSHOTS==="1"?"**/screenshots.spec.ts":["**/cinema.spec.ts","**/cinema-motion.spec.ts","**/montage.spec.ts","**/continuity.spec.ts","**/camera-lab.spec.ts","**/spatial-lab.spec.ts","**/hybrid-cinema.spec.ts","**/depth-lab.spec.ts","**/gaussian-lab.spec.ts","**/video-lab.spec.ts","**/ballroom-lab.spec.ts","**/studio.spec.ts","**/studio-spatial.spec.ts","**/studio-scene-audio.spec.ts","**/studio-timeline.spec.ts"],
  timeout:30000,
  retries:0,
  workers:2,
  use:{baseURL:"http://127.0.0.1:3081",trace:"retain-on-failure",screenshot:"only-on-failure"},
  projects:[
    {name:"chromium",use:{
      ...devices["Desktop Chrome"],
      launchOptions:{...(executablePath?{executablePath}:{}),args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",...(executablePath?["--no-sandbox"]:[])]},
    }},
    ...(process.env.PM_ALL_BROWSERS==="1"?[
      {name:"firefox",use:{...devices["Desktop Firefox"]}},
      {name:"webkit",use:{...devices["Desktop Safari"]}}
    ]:[])
  ],
  webServer:{command:"pnpm start --port 3081 --hostname 127.0.0.1",url:"http://127.0.0.1:3081",timeout:60000,reuseExistingServer:false}
});
