import {chromium} from "@playwright/test";
import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const dir=process.argv[2];if(!dir)throw Error("Output directory required");mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.PM_CHROMIUM_PATH||undefined,args:["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const start=[0,7,13,20,26,33,40,47,53,60,67,73],names=["station","corridor","ballroom","room","window","portrait","photo","mirror","chair","door","stairwell","platform"],records=[];
const seek=async(page,t)=>{await page.getByRole("slider",{name:"Seek film timeline"}).evaluate((el,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,String(v));el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));},t);await page.locator('[data-testid="visual-layer"] img').last().evaluate(i=>i.decode());await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
 const page=await browser.newPage({viewport});await page.goto("http://127.0.0.1:3093/lajeete/cinema/");await page.getByRole("button",{name:"Toggle captions"}).click();
 const profile=viewport.width===1280?"desktop":"mobile";
 for(let i=0;i<start.length;i++)for(const [label,elapsed] of [["early",1.1],["mid",3.5],["late",5.9]]){
  await seek(page,start[i]+elapsed);const stage=page.getByTestId("stage"),img=page.getByTestId("visual-layer").last().locator("img");
  const file=profile+"-"+names[i]+"-"+label+".png";await stage.screenshot({path:join(dir,file)});records.push({profile,scene:names[i],elapsed,time:start[i]+elapsed,transform:await img.getAttribute("style"),stage:await stage.boundingBox(),file});
 }
 if(profile==="desktop"){
  for(const [segment,idx] of [[0,1],[1,2],[2,6],[3,10]])for(let frame=0;frame<32;frame++){
   await seek(page,start[idx]+1.25+frame/8);await page.getByTestId("stage").screenshot({path:join(dir,"frame-"+String(segment*32+frame).padStart(3,"0")+".png")});
  }
 }
 await page.close();
}}finally{await browser.close()}
writeFileSync(join(dir,"manifest.json"),JSON.stringify(records,null,2));
