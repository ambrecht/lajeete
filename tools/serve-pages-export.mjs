// Dev/test-only static host matching GitHub Pages project path. Nothing outside out is served.
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
const out = resolve("out");
const types = { ".html":"text/html; charset=utf-8", ".css":"text/css", ".js":"text/javascript", ".json":"application/json", ".txt":"text/plain; charset=utf-8", ".jpg":"image/jpeg", ".png":"image/png", ".mp3":"audio/mpeg", ".svg":"image/svg+xml", ".ico":"image/x-icon" };
const server=createServer(async (req,res)=>{
  try {
    const url=new URL(req.url,"http://127.0.0.1");
    if (!url.pathname.startsWith("/lajeete/")) { res.writeHead(404).end("Not mounted");return; }
    const pathname=decodeURIComponent(url.pathname.slice("/lajeete/".length));
    let file=resolve(out,pathname);
    if(file!==out&&!file.startsWith(out+sep)){res.writeHead(403).end();return;}
    let info=await stat(file);
    if(info.isDirectory()){
      if(!url.pathname.endsWith("/")){res.writeHead(308,{Location:url.pathname+"/"+url.search}).end();return;}
      file=resolve(file,"index.html");info=await stat(file);
    }
    if(!info.isFile()){res.writeHead(404).end();return;}
    const headers={"Content-Type":types[extname(file)]??"application/octet-stream","Accept-Ranges":"bytes"};
    const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if(range){
      const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),info.size-1):info.size-1;
      if(start> end){res.writeHead(416,{"Content-Range":`bytes */${info.size}`}).end();return;}
      res.writeHead(206,{...headers,"Content-Length":end-start+1,"Content-Range":`bytes ${start}-${end}/${info.size}`});
      if(req.method==="HEAD")res.end();else createReadStream(file,{start,end}).pipe(res);
    }else{
      res.writeHead(200,{...headers,"Content-Length":info.size});
      if(req.method==="HEAD")res.end();else createReadStream(file).pipe(res);
    }
  }catch{res.writeHead(404).end("Not found");}
});
server.listen(3093,"127.0.0.1");
