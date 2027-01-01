// Real engine, normal trusted click, no autoplay preference or clock override.
import {firefox} from "@playwright/test";
const required=process.argv.includes("--require-running");
const browser=await firefox.launch();
let result;
try{
 const page=await browser.newPage();
 await page.setContent(`<button id="play">Activate sound</button><script>
 window.probe={result:'not clicked',state:'none',time:0};
 play.onclick=async()=>{const c=new AudioContext({sampleRate:48000});window.ctx=c;
  const zero=c.createConstantSource();zero.offset.value=0;zero.connect(c.destination);zero.start();
  window.probe.result='resume pending';try{await c.resume();window.probe.result='resume resolved';}catch(e){window.probe.result='resume rejected: '+e.name;}
 };</script>`);
 await page.locator("#play").click();
 try{await page.waitForFunction(()=>window.ctx?.state==="running"&&window.ctx.currentTime>.1,undefined,{timeout:3500});}catch{}
 result=await page.evaluate(()=>({result:window.probe.result,state:window.ctx?.state,time:window.ctx?.currentTime}));
 console.log(JSON.stringify({engine:browser.version(),requireRunning:required,...result}));
}finally{await browser.close()}
if(required&&(result?.result!=="resume resolved"||result?.state!=="running"||!(result?.time>.1)))throw Error("Actual Firefox audio output graph did not start or progress with virtual audio device.");
