import {z} from "zod";
import {studioLimits,studioMediaPath,studioProjectSchema,studioProjectSchemaV1,studioProjectSchemaV2,parseStudioProject,type StudioSnapshot} from "../domain/studio";
import {verifyStudioSnapshot} from "./studio-media";
/** Strict standard ZIP STORED profile. No compression, ZIP64, extra fields,
 * encrypted entries, data descriptors, noncanonical names or external paths.
 * Parser reads bounded local bytes; CRC and SHA both validated before import. */
const encoder=new TextEncoder(),decoder=new TextDecoder("utf-8",{fatal:true});
const manifestName="project.json",MAX_ENTRIES=studioLimits.photos+studioLimits.audios+1;
export const maximumStudioZipBytes=studioLimits.totalBytes+studioLimits.manifestBytes+1024*1024;
const crcTable=Uint32Array.from({length:256},(_,i)=>{let v=i;for(let j=0;j<8;j++)v=v&1?0xedb88320^(v>>>1):v>>>1;return v>>>0;});
export function crc32(a:Uint8Array){let c=0xffffffff;for(const b of a)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
export type ZipEntry={name:string;bytes:Uint8Array<ArrayBuffer>};
const validName=(s:string)=>s===manifestName||/^media\/[a-f0-9]{64}\.(?:jpg|png|webp|mp3|wav|ogg)$/.test(s);
function makeHeader(length:number){const bytes=new Uint8Array(length);return {bytes,view:new DataView(bytes.buffer)};}
export function encodeStoredZip(entries:ZipEntry[]):Blob{
 if(!entries.length||entries.length>MAX_ENTRIES)throw Error("ZIP entry count exceeds budget.");
 const local:BlobPart[]=[],central:BlobPart[]=[],seen=new Set<string>();let offset=0,centralSize=0;
 for(const e of entries){
  if(!validName(e.name)||seen.has(e.name)||!e.bytes.length)throw Error("Invalid or duplicate ZIP entry.");
  seen.add(e.name);const name=encoder.encode(e.name),crc=crc32(e.bytes),length=e.bytes.length;
  if((e.name===manifestName&&length>studioLimits.manifestBytes)||length>studioLimits.audioBytes)throw Error("ZIP entry exceeds media budget.");
  const a=makeHeader(30+name.length),l=a.view;l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(12,33,true);l.setUint32(14,crc,true);l.setUint32(18,length,true);l.setUint32(22,length,true);l.setUint16(26,name.length,true);a.bytes.set(name,30);
  const c=makeHeader(46+name.length),v=c.view;v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(14,33,true);v.setUint32(16,crc,true);v.setUint32(20,length,true);v.setUint32(24,length,true);v.setUint16(28,name.length,true);v.setUint32(42,offset,true);c.bytes.set(name,46);
  local.push(a.bytes,e.bytes);central.push(c.bytes);offset+=a.bytes.length+length;centralSize+=c.bytes.length;
  if(offset+centralSize+22>maximumStudioZipBytes)throw Error("ZIP total exceeds budget.");
 }
 const end=makeHeader(22),v=end.view;v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);
 return new Blob([...local,...central,end.bytes],{type:"application/zip"});
}
export async function decodeStoredZip(zip:Blob):Promise<Map<string,Uint8Array<ArrayBuffer>>>{
 if(zip.size<22||zip.size>maximumStudioZipBytes)throw Error("ZIP size exceeds budget or is incomplete.");
 const bytes=new Uint8Array(await zip.arrayBuffer()),v=new DataView(bytes.buffer),end=bytes.length-22;
 const u16=(i:number)=>v.getUint16(i,true),u32=(i:number)=>v.getUint32(i,true);
 if(u32(end)!==0x06054b50||u16(end+4)!==0||u16(end+6)!==0||u16(end+20)!==0)throw Error("Unsupported ZIP end directory.");
 const count=u16(end+10),centralSize=u32(end+12),centralOffset=u32(end+16);
 if(!count||count>MAX_ENTRIES||u16(end+8)!==count||centralOffset+centralSize!==end)throw Error("Invalid ZIP directory limits.");
 const entries=new Map<string,Uint8Array<ArrayBuffer>>();let c=centralOffset,expectedLocal=0;
 for(let i=0;i<count;i++){
  if(c+46>end||u32(c)!==0x02014b50||u16(c+8)!==0||u16(c+10)!==0||u16(c+30)!==0||u16(c+32)!==0||u16(c+34)!==0)throw Error("Unsupported compressed, encrypted or extended ZIP entry.");
  const crc=u32(c+16),size=u32(c+24),nameLength=u16(c+28),offset=u32(c+42),next=c+46+nameLength;
  if(!size||u32(c+20)!==size||nameLength<1||nameLength>80||next>end||offset!==expectedLocal||offset+30+nameLength>centralOffset)throw Error("Invalid ZIP structure or overlapping payload.");
  const name=decoder.decode(bytes.subarray(c+46,next));
  if(!validName(name)||entries.has(name)||(name===manifestName&&size>studioLimits.manifestBytes)||size>studioLimits.audioBytes)throw Error("Unsafe ZIP entry path, duplicate or size.");
  if(u32(offset)!==0x04034b50||u16(offset+6)!==0||u16(offset+8)!==0||u32(offset+14)!==crc||u32(offset+18)!==size||u32(offset+22)!==size||u16(offset+26)!==nameLength||u16(offset+28)!==0)throw Error("ZIP local header mismatch.");
  const localName=decoder.decode(bytes.subarray(offset+30,offset+30+nameLength));if(localName!==name)throw Error("ZIP local path mismatch.");
  const payload=offset+30+nameLength,last=payload+size;if(last>centralOffset)throw Error("ZIP payload exceeds directory.");
  const data=bytes.slice(payload,last);if(crc32(data)!==crc)throw Error("ZIP CRC mismatch; archive damaged.");
  entries.set(name,data);expectedLocal=last;c=next;
 }
 if(c!==end||expectedLocal!==centralOffset)throw Error("Unexpected ZIP trailing data.");
 return entries;
}
const archiveSchema=z.object({format:z.literal("photographia-mortalis-studio-archive-v1"),project:z.union([studioProjectSchema,studioProjectSchemaV2,studioProjectSchemaV1])}).strict();
export async function exportStudioZip(snapshot:StudioSnapshot):Promise<Blob>{
 const s=await verifyStudioSnapshot(snapshot),entries:ZipEntry[]=[{name:manifestName,bytes:encoder.encode(JSON.stringify({format:"photographia-mortalis-studio-archive-v1",project:s.project},null,2)+"\n")}];
 for(const a of s.project.assets){const e=s.media.find(e=>e.assetId===a.id)!;entries.push({name:studioMediaPath(a),bytes:new Uint8Array(await e.blob.arrayBuffer())});}
 return encodeStoredZip(entries);
}
export async function importStudioZip(zip:Blob):Promise<StudioSnapshot>{
 const entries=await decodeStoredZip(zip),json=entries.get(manifestName);
 if(!json)throw Error("Missing versioned Studio project manifest.");
 const {project:raw}=archiveSchema.parse(JSON.parse(decoder.decode(json))),project=parseStudioProject(raw);
 if(entries.size!==project.assets.length+1)throw Error("Archive contains unexpected or missing media.");
 const media=project.assets.map(a=>{const bytes=entries.get(studioMediaPath(a));if(!bytes)throw Error("Original media missing from archive.");return {assetId:a.id,blob:new Blob([bytes],{type:a.mime})};});
 return verifyStudioSnapshot({project,media});
}
