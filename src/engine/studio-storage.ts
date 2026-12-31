import type {StudioSnapshot} from "../domain/studio";
import {verifyStudioSnapshot} from "./studio-media";
/** Namespaced v1 local database. A URL path is NOT a security boundary on a
 * shared browser origin. No server, login or account data. */
export const studioDatabase="photographia-mortalis-studio-local-v1";
const store="active-project",key="current";
export type StudioStored={schemaVersion:1;revision:number;snapshot:StudioSnapshot};
function openDatabase():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(studioDatabase,1);
  req.onupgradeneeded=()=>{req.result.createObjectStore(store);};
  req.onerror=()=>reject(req.error??Error("Local database unavailable"));
  req.onblocked=()=>reject(Error("Local database version blocked by another tab."));
  req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();resolve(db);};
 });
}
export async function loadStudio():Promise<StudioStored|null>{
 const db=await openDatabase();
 try{
  const result=await new Promise<StudioStored|null>((resolve,reject)=>{
   const tx=db.transaction(store,"readonly"),req=tx.objectStore(store).get(key);
   tx.oncomplete=()=>resolve(req.result??null);tx.onabort=()=>reject(tx.error??Error("Local read aborted"));tx.onerror=()=>reject(tx.error??Error("Local read failed"));
  });
  if(!result)return null;
  if(result.schemaVersion!==1||!Number.isSafeInteger(result.revision)||result.revision<1)throw Error("Unsupported local project record; existing bytes preserved.");
  return {...result,snapshot:await verifyStudioSnapshot(result.snapshot)};
 }finally{db.close();}
}
/** Whole metadata+all original Blobs in one transaction. Optimistic revision
 * check prevents a different tab from silently overwriting a newer save. */
export async function saveStudio(snapshot:StudioSnapshot,expectedRevision:number):Promise<number>{
 const checked=await verifyStudioSnapshot(snapshot),db=await openDatabase();
 try{
  return await new Promise<number>((resolve,reject)=>{
   const tx=db.transaction(store,"readwrite"),s=tx.objectStore(store),r=s.get(key);let error:unknown;
   const candidate=expectedRevision+1;
   tx.oncomplete=()=>resolve(candidate);tx.onabort=()=>reject(error??tx.error??Error("Local save aborted"));tx.onerror=()=>{/* onabort reports the transaction failure */};
   r.onsuccess=()=>{
    try{
     const current=r.result as StudioStored|undefined;
     if((current?.revision??0)!==expectedRevision)throw Error("Another tab changed the saved project. Export this draft or reload before saving.");
     if(!Number.isSafeInteger(candidate)||candidate<1)throw Error("Invalid local revision.");
     s.put({schemaVersion:1,revision:candidate,snapshot:checked} satisfies StudioStored,key);
    }catch(e){error=e;tx.abort();}
   };
  });
 }finally{db.close();}
}
