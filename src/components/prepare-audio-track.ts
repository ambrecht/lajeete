/** Wait for browser media readiness only while the current transport generation
 * owns the request. Cancellation removes listeners and timeout immediately. */
function waitForMedia(element:HTMLAudioElement,event:string,ready:()=>boolean,signal:AbortSignal):Promise<void>{
 return new Promise((resolve,reject)=>{
  let timer:ReturnType<typeof setTimeout>;
  const clean=()=>{clearTimeout(timer);element.removeEventListener(event,check);element.removeEventListener("error",failed);signal.removeEventListener("abort",cancel);};
  const check=()=>{if(ready()){clean();resolve();}};
  const failed=()=>{clean();reject(Error("Audio unavailable"));};
  const cancel=()=>{clean();reject(new DOMException("Audio selection superseded","AbortError"));};
  timer=setTimeout(failed,10000);
  element.addEventListener(event,check);element.addEventListener("error",failed);signal.addEventListener("abort",cancel,{once:true});
  if(signal.aborted)cancel();else if(element.error)failed();else check();
 });
}
export async function prepareAudioTrack(element:HTMLAudioElement,position:number,signal:AbortSignal){
 await waitForMedia(element,"loadedmetadata",()=>element.readyState>=1,signal);
 if(signal.aborted)throw new DOMException("Audio selection superseded","AbortError");
 element.currentTime=position;
 await waitForMedia(element,"seeked",()=>!element.seeking,signal);
}
