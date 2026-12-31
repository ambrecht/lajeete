import {studioProjectSchema,type StudioProject,type StudioSnapshot} from "../domain/studio";
import {verifyStudioSnapshot} from "./studio-media";
/** Same namespaced database and object store. A URL path is NOT a security
 * boundary on a shared browser origin. No server, login or account data. */
export const studioDatabase="photographia-mortalis-studio-local-v1";
const store="active-project",key="current";
export type StudioStored={schemaVersion:2;revision:number;snapshot:StudioSnapshot};
type LegacyRecord={schemaVersion:1;revision:number;snapshot:StudioSnapshot};
export type StudioByteRecord={schemaVersion:2;revision:number;project:StudioProject;media:{assetId:string;mime:string;bytes:ArrayBuffer}[]};
type RecordEnvelope=LegacyRecord|StudioByteRecord;
function isEnvelope(row:unknown):row is RecordEnvelope{
 if(!row||typeof row!=="object")return false;
 const r=row as Partial<RecordEnvelope>;
 return (r.schemaVersion===1||r.schemaVersion===2)&&Number.isSafeInteger(r.revision)&&(r.revision??0)>=1;
}
/** Browser IDB reliably clones ArrayBuffer; WebKit in the exact CI runner
 * failed native Blob preparation. Keep original bytes, not a re-encoding.
 * All validation and asynchronous conversion is completed before transaction. */
export async function encodeStudioRecord(snapshot:StudioSnapshot,revision:number):Promise<StudioByteRecord>{
 if(!Number.isSafeInteger(revision)||revision<1)throw Error("Invalid local revision.");
 const s=await verifyStudioSnapshot(snapshot),media=[];
 for(const a of s.project.assets){const e=s.media.find(e=>e.assetId===a.id)!;media.push({assetId:a.id,mime:a.mime,bytes:await e.blob.arrayBuffer()});}
 return {schemaVersion:2,revision,project:s.project,media};
}
/** Read v1 legacy Blob records without modifying storage. New record v2 uses
 * exact byte buffers; hydrate in-memory Blobs only after strict shape checks. */
export async function decodeStudioRecord(row:unknown):Promise<StudioStored>{
 if(!isEnvelope(row))throw Error("Unsupported local project record; existing bytes preserved.");
 if(row.schemaVersion===1)return {schemaVersion:2,revision:row.revision,snapshot:await verifyStudioSnapshot(row.snapshot)};
 const project=studioProjectSchema.parse(row.project);
 if(!Array.isArray(row.media)||row.media.length!==project.assets.length)throw Error("Stored media count mismatch; existing bytes preserved.");
 const entries=new Map<string,StudioByteRecord["media"][number]>();
 for(const e of row.media){if(!e||typeof e.assetId!=="string"||!(e.bytes instanceof ArrayBuffer)||entries.has(e.assetId))throw Error("Invalid stored original bytes.");entries.set(e.assetId,e);}
 const media=project.assets.map(a=>{
  const e=entries.get(a.id);if(!e||e.mime!==a.mime||e.bytes.byteLength!==a.bytes)throw Error("Stored original byte metadata mismatch.");
  return {assetId:a.id,blob:new Blob([e.bytes],{type:a.mime})};
 });
 return {schemaVersion:2,revision:row.revision,snapshot:await verifyStudioSnapshot({project,media})};
}
function openDatabase():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(studioDatabase,1);let abandoned=false;
  req.onupgradeneeded=()=>{req.result.createObjectStore(store);};
  req.onerror=()=>reject(req.error??Error("Local database unavailable"));
  req.onblocked=()=>{abandoned=true;reject(Error("Local database version blocked by another tab."));};
  req.onsuccess=()=>{const db=req.result;if(abandoned){db.close();return;}db.onversionchange=()=>db.close();resolve(db);};
 });
}
export async function loadStudio():Promise<StudioStored|null>{
 const db=await openDatabase();
 try{
  const result=await new Promise<unknown>((resolve,reject)=>{
   const tx=db.transaction(store,"readonly"),req=tx.objectStore(store).get(key);
   tx.oncomplete=()=>resolve(req.result??null);tx.onabort=()=>reject(tx.error??Error("Local read aborted"));tx.onerror=()=>reject(tx.error??Error("Local read failed"));
  });
  return result===null?null:await decodeStudioRecord(result);
 }finally{db.close();}
}
/** Whole metadata+all original bytes in one transaction. Optimistic revision
 * check prevents a different tab from silently overwriting a newer save. */
export async function saveStudio(snapshot:StudioSnapshot,expectedRevision:number):Promise<number>{
 if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error("Invalid expected revision.");
 const candidate=expectedRevision+1,record=await encodeStudioRecord(snapshot,candidate),db=await openDatabase();
 try{
  return await new Promise<number>((resolve,reject)=>{
   const tx=db.transaction(store,"readwrite"),s=tx.objectStore(store),r=s.get(key);let error:unknown;
   tx.oncomplete=()=>resolve(candidate);tx.onabort=()=>reject(error??tx.error??Error("Local save aborted"));tx.onerror=()=>{/* onabort reports the transaction failure */};
   r.onsuccess=()=>{
    try{
     const current:unknown=r.result;
     if(current!==undefined&&!isEnvelope(current))throw Error("Unsupported local record; existing bytes preserved.");
     if((current?.revision??0)!==expectedRevision)throw Error("Another tab changed the saved project. Export this draft or reload before saving.");
     // No awaits inside transaction; put exact bytes atomically.
     const write=s.put(record,key);write.onerror=()=>{error=write.error??Error("Local write failed");};
    }catch(e){error=e;tx.abort();}
   };
  });
 }finally{db.close();}
}
