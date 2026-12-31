// Builds a single standalone HTML with embed-only assets. No runtime network.
import {readFile,mkdir,writeFile,mkdtemp,rm} from "node:fs/promises";
import {join,resolve,dirname} from "node:path";
import {tmpdir} from "node:os";
import {execFileSync} from "node:child_process";
const root=resolve(import.meta.dirname,"..");
const out=resolve(root,process.argv[2]??"artifacts/offline/Photographia-Mortalis-Multiplane.html");
const temp=await mkdtemp(join(tmpdir(),"pm-offline-"));
const bundlePath=join(temp,"spatial.js");
const uri=async(relative,mime)=>`data:${mime};base64,${(await readFile(join(root,relative))).toString("base64")}`;
const escape=s=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
try{
  execFileSync("pnpm",["dlx","esbuild@0.28.2","tools/offline-spatial-entry.ts","--bundle","--platform=browser","--format=iife","--minify","--legal-comments=inline",`--outfile=${bundlePath}`],{cwd:root,stdio:"inherit"});
  const [original,background,foreground]=await Promise.all([
    uri("public/demo/images/09-chair.jpg","image/jpeg"),
    uri("public/demo/spatial/chair-background-padded.png","image/png"),
    uri("public/demo/spatial/chair-foreground.png","image/png"),
  ]);
  const bundle=(await readFile(bundlePath,"utf8")).replace(/<\/script/gi,"<\\/script");
  const licenses=(await Promise.all(["node_modules/three/LICENSE","node_modules/zod/LICENSE"].map(async path=>path+"\n"+await readFile(join(root,path),"utf8")))).join("\n\n");
  const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>Photographia Mortalis — Offline Multiplane</title><style>
*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;background:#090909;color:#eae8e2;font:15px/1.55 Arial,sans-serif}main{max-width:1450px;margin:auto;padding:25px clamp(15px,4vw,60px)}header{display:flex;justify-content:space-between;border-bottom:1px solid #444;padding-bottom:15px;font:11px monospace;color:#aaa;gap:12px}h1{font:400 clamp(43px,6vw,78px)/.95 Georgia,serif;letter-spacing:-.05em;margin:28px 0 15px}p{max-width:830px;color:#bababa}.comparison{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:25px auto;width:100%;max-width:calc(120svh + 16px)}figure{margin:0;min-width:0}figcaption{font:11px monospace;color:#bbb;margin-bottom:8px}.frame{width:100%;aspect-ratio:4/3;position:relative;overflow:hidden;background:#000;outline:1px solid #444}.frame img,.frame canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transform-origin:center}.frame img[hidden]{display:none}.controls{border:1px solid #444;padding:16px}.actions{display:flex;flex-wrap:wrap;gap:10px}button{background:#151515;color:#eee;border:1px solid #444;padding:11px;cursor:pointer;font:12px monospace;min-height:44px}button:disabled{opacity:.5;cursor:default}#activate{background:#ddd;color:#111}:focus-visible{outline:2px solid #fff;outline-offset:3px}input{width:100%;accent-color:white;margin:16px 0}#status,#readout{font:12px/1.5 monospace;color:#ddd}details{margin-top:24px;color:#999;font-size:12px}pre{white-space:pre-wrap;overflow-wrap:anywhere} @media(max-width:600px){.comparison{grid-template-columns:1fr}header{font-size:9px}main{padding:16px 14px}}
</style></head><body><main><header><span>PM / GENESIS 3.0</span><span>OFFLINE LOCAL DEMONSTRATION</span></header>
<h1>The room between.</h1><p>Actual two-plane WebGL2 parallax using an original synthetic still. The chair is manually masked, the occluded wall is synthetic interpolation, and cast shadows remain baked into the background. Both views use a matching intentional 1.08× crop. Authored layer spacing is illustrative, not recovered scene geometry.</p>
<section class="comparison"><figure><figcaption>01 / MATCHED STATIC REFERENCE</figcaption><div class="frame"><img id="original" alt="Original generated photograph of an empty chair"></div></figure><figure><figcaption>02 / SPATIAL VIEW OR STATIC FALLBACK</figcaption><div class="frame" id="stage" data-state="inactive"><img id="fallback" alt="Static source photograph"></div></figure></section>
<section class="controls"><div class="actions"><button id="activate">Activate spatial renderer</button><button id="play" disabled>▶ Play</button><button id="reset">↺ Reset time</button><button id="release" disabled>Release renderer</button></div><input id="time" type="range" min="0" max="7" step=".01" value="0" aria-label="Spatial camera timeline"><div id="readout"></div><p id="status" role="status">Static reference · activation required.</p></section>
<p>Self-contained file: no server, connection, API key, account or model download at runtime. Software/hardware WebGL2 is optional; unsupported devices retain the static reference. This demonstration does not claim recovered depth, Gaussian splats, true hidden detail, or optical focus.</p>
<details><summary>Embedded third-party licence notices</summary><pre>${escape(licenses)}</pre></details>
</main><script type="application/json" id="assets">${JSON.stringify({original,background,foreground})}</script><script>${bundle}</script></body></html>`;
  await mkdir(dirname(out),{recursive:true});await writeFile(out,html);
  console.log(out,Buffer.byteLength(html));
}finally{await rm(temp,{recursive:true,force:true});}
