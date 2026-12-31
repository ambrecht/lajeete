import {studioLimits,studioProjectSchema,type StudioAsset,type StudioMime,type StudioSnapshot} from "../domain/studio";
export async function sha256Blob(blob:Blob):Promise<string>{
 return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),b=>b.toString(16).padStart(2,"0")).join("");
}
const ascii=(a:Uint8Array,start:number,len:number)=>String.fromCharCode(...a.subarray(start,start+len));
export function detectStudioMime(a:Uint8Array):StudioMime{
 if(a[0]===255&&a[1]===216&&a[2]===255)return "image/jpeg";
 if(a.length>=8&&a[0]===137&&ascii(a,1,3)==="PNG"&&a[4]===13&&a[5]===10&&a[6]===26&&a[7]===10)return "image/png";
 if(ascii(a,0,4)==="RIFF"&&ascii(a,8,4)==="WEBP")return "image/webp";
 if(ascii(a,0,4)==="RIFF"&&ascii(a,8,4)==="WAVE")return "audio/wav";
 if(ascii(a,0,4)==="OggS")return "audio/ogg";
 if(ascii(a,0,3)==="ID3"||(a[0]===255&&(a[1]&224)===224))return "audio/mpeg";
 throw Error("Unsupported or damaged media header.");
}
/** Bound dimensions from the encoded container before invoking the browser
 * decoder. This blocks huge compressed image declarations and animated formats
 * from entering the still-film timeline. Browser decode remains authoritative. */
export function inspectPhotoDimensions(a:Uint8Array,mime:StudioMime):{width:number;height:number}{
 const v=new DataView(a.buffer,a.byteOffset,a.byteLength);let width=0,height=0;
 const ensure=(condition:boolean)=>{if(!condition)throw Error("Invalid or unsupported photograph structure.");};
 if(mime==="image/png"){
  ensure(a.length>=33&&v.getUint32(8,false)===13&&ascii(a,12,4)==="IHDR");
  width=v.getUint32(16,false);height=v.getUint32(20,false);
  for(let o=8;o+12<=a.length;){const n=v.getUint32(o,false),end=o+12+n;ensure(end<=a.length);const tag=ascii(a,o+4,4);if(tag==="acTL")throw Error("Animated PNG is not a still photograph.");if(tag==="IEND")break;o=end;}
 }else if(mime==="image/jpeg"){
  let o=2;
  while(o<a.length){
   ensure(a[o++]===255);while(o<a.length&&a[o]===255)o++;ensure(o<a.length);
   const marker=a[o++];if(marker===0xd9||marker===0xda)break;
   if(marker===1||(marker>=0xd0&&marker<=0xd7))continue;
   ensure(o+2<=a.length);const n=v.getUint16(o,false);ensure(n>=2&&o+n<=a.length);
   if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){ensure(n>=8);height=v.getUint16(o+3,false);width=v.getUint16(o+5,false);break;}o+=n;
  }
 }else if(mime==="image/webp"){
  ensure(a.length>=20&&v.getUint32(4,true)+8===a.length);
  for(let o=12;o+8<=a.length;){
   const tag=ascii(a,o,4),n=v.getUint32(o+4,true),b=o+8,end=b+n;ensure(end<=a.length);
   if(tag==="ANIM"||tag==="ANMF")throw Error("Animated WebP is not a still photograph.");
   if(tag==="VP8X"){ensure(n>=10);if(a[b]&2)throw Error("Animated WebP is not a still photograph.");width=1+a[b+4]+(a[b+5]<<8)+(a[b+6]<<16);height=1+a[b+7]+(a[b+8]<<8)+(a[b+9]<<16);}
   if(tag==="VP8 "&&(!width||!height)){ensure(n>=10&&a[b+3]===0x9d&&a[b+4]===1&&a[b+5]===0x2a);width=v.getUint16(b+6,true)&0x3fff;height=v.getUint16(b+8,true)&0x3fff;}
   if(tag==="VP8L"&&(!width||!height)){ensure(n>=5&&a[b]===0x2f);const bits=v.getUint32(b+1,true);width=(bits&0x3fff)+1;height=((bits>>>14)&0x3fff)+1;}
   o=end+(n&1);
  }
 }else throw Error("Unsupported still photograph.");
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>studioLimits.maxPhotoSide||height>studioLimits.maxPhotoSide||width*height>studioLimits.maxPhotoPixels)throw Error("Encoded photograph exceeds dimension budget or has no valid dimensions.");
 return {width,height};
}
const matchingPhotoSize=(encoded:{width:number;height:number},decoded:{width:number;height:number},mime:StudioMime)=>encoded.width===decoded.width&&encoded.height===decoded.height||mime==="image/jpeg"&&encoded.width===decoded.height&&encoded.height===decoded.width;
export async function verifyStudioSnapshot(snapshot:StudioSnapshot,verifyHashes=true):Promise<StudioSnapshot>{
 const project=studioProjectSchema.parse(snapshot.project);
 if(!Array.isArray(snapshot.media)||snapshot.media.length!==project.assets.length)throw Error("Missing or extra original media.");
 const media=new Map<string,Blob>();
 for(const e of snapshot.media){if(!e||typeof e.assetId!=="string"||!(e.blob instanceof Blob)||media.has(e.assetId))throw Error("Duplicate or invalid media payload.");media.set(e.assetId,e.blob);}
 for(const a of project.assets){
  const blob=media.get(a.id);if(!blob||blob.size!==a.bytes||blob.type!==a.mime)throw Error("Original media metadata mismatch.");
  if(detectStudioMime(new Uint8Array(await blob.slice(0,32).arrayBuffer()))!==a.mime)throw Error("Original media signature mismatch.");
  if(a.kind==="photo"){const size=inspectPhotoDimensions(new Uint8Array(await blob.arrayBuffer()),a.mime);if(!matchingPhotoSize(size,a,a.mime))throw Error("Original photograph dimensions mismatch.");}
  if(verifyHashes&&await sha256Blob(blob)!==a.sha256)throw Error("Original media integrity hash mismatch.");
 }
 return {project,media:project.assets.map(a=>({assetId:a.id,blob:media.get(a.id)!}))};
}
export function studioFilename(name:string){const safe=name.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,200);return safe||"Local media";}
export async function prepareStudioFile(file:File,expected:"photo"|"audio",probe:(b:Blob,kind:"photo"|"audio")=>Promise<{width:number;height:number}|{duration:number}>):Promise<{asset:StudioAsset;blob:Blob}>{
 const max=expected==="photo"?studioLimits.photoBytes:studioLimits.audioBytes;
 if(file.size<12||file.size>max)throw Error("File size exceeds the local media budget.");
 const mime=detectStudioMime(new Uint8Array(await file.slice(0,32).arrayBuffer()));
 if((mime.startsWith("image/")?"photo":"audio")!==expected)throw Error("Selected file is not the expected media type.");
 const blob=new Blob([file],{type:mime});const encoded=expected==="photo"?inspectPhotoDimensions(new Uint8Array(await blob.arrayBuffer()),mime):null;
 const metadata=await probe(blob,expected),sha256=await sha256Blob(blob);
 const base={id:sha256,sha256,name:studioFilename(file.name),bytes:blob.size,provenance:"user-selected-local" as const};
 if(expected==="photo"&&"width" in metadata){if(!encoded||!matchingPhotoSize(encoded,metadata,mime))throw Error("Encoded and decoded photograph dimensions mismatch.");return {asset:{...base,kind:"photo",mime:mime as "image/jpeg"|"image/png"|"image/webp",...metadata},blob};}
 if(expected==="audio"&&"duration" in metadata)return {asset:{...base,kind:"audio",mime:mime as "audio/mpeg"|"audio/wav"|"audio/ogg",...metadata},blob};
 throw Error("Media decoder metadata mismatch.");
}
