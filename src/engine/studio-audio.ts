import {studioLimits,type StudioProject,type StudioSnapshot} from "../domain/studio";
import type {Timeline} from "./timeline";
export type SoundEvent={id:string;assetId:string;start:number;sourceIn:number;duration:number;gain:number};
export const hasSceneSound=(p:StudioProject)=>p.scenes.some(s=>!!s.sound);
/** The visual timeline is the sole source of scene starts, including dissolves. */
export function soundEvents(p:StudioProject,t:Timeline):SoundEvent[]{
 const events:SoundEvent[]=[];
 const global=p.audio&&p.assets.find(a=>a.id===p.audio!.assetId);
 if(p.audio&&global?.kind==="audio")events.push({id:"global",assetId:global.id,start:0,sourceIn:0,duration:Math.min(t.duration,global.duration),gain:p.audio.volume});
 for(const c of t.clips){const s=p.scenes[c.index].sound;if(s)events.push({id:c.scene.id,assetId:s.assetId,start:c.start+s.offset,sourceIn:s.sourceIn,duration:s.duration,gain:s.gain});}
 return events;
}
export function intersectSound(events:SoundEvent[],time:number){return events.flatMap(e=>{const elapsed=Math.max(0,time-e.start),duration=e.duration-elapsed;return duration>1e-8?[{...e,delay:Math.max(0,e.start-time),sourceIn:e.sourceIn+elapsed,duration}]:[]});}
/** Inspect supported encoded channel declarations before PCM decode. Browsers remain the codec boundary. */
export function inspectSoundChannels(bytes:Uint8Array,mime:string){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),tag=(i:number,n:number)=>String.fromCharCode(...bytes.subarray(i,i+n));let channels=0;
 if(mime==="audio/wav"){for(let i=12;i+8<=bytes.length;){const n=v.getUint32(i+4,true);if(i+8+n>bytes.length)break;if(tag(i,4)==="fmt "&&n>=16){channels=v.getUint16(i+10,true);break;}i+=8+n+(n%2);}}
 else if(mime==="audio/mpeg"){let i=0;if(tag(0,3)==="ID3"&&bytes.length>=10){i=10+((bytes[6]&127)<<21)+((bytes[7]&127)<<14)+((bytes[8]&127)<<7)+(bytes[9]&127);if(bytes[5]&16)i+=10;}if(i+4<=bytes.length&&bytes[i]===255&&(bytes[i+1]&224)===224)channels=(bytes[i+3]>>6)===3?1:2;}
 else if(mime==="audio/ogg"&&tag(0,4)==="OggS"&&bytes.length>=27){const i=27+bytes[26];if(tag(i,8)==="OpusHead"&&i+10<=bytes.length)channels=bytes[i+9];else if(bytes[i]===1&&tag(i+1,6)==="vorbis"&&i+12<=bytes.length)channels=bytes[i+11];}
 if(channels<1||channels>2)throw Error("Scene sound requires a supported mono or stereo WAV, MP3, Opus or Vorbis source.");return channels;
}
const sampleRate=48000,maxSamples=studioLimits.maxScheduledAudioSeconds*sampleRate*2;
let decodeTail:Promise<unknown>=Promise.resolve();
/** Serialize local decoder work across preview/save/import; native in-flight decode is not abortable. */
function decode(context:BaseAudioContext,project:StudioProject,media:StudioSnapshot["media"],ids:Set<string>,cancelled=()=>false){const task=decodeTail.then(()=>decodeNow(context,project,media,ids,cancelled));decodeTail=task.then(()=>{},()=>{});return task;}
async function decodeNow(context:BaseAudioContext,project:StudioProject,media:StudioSnapshot["media"],ids:Set<string>,cancelled:()=>boolean){
 const buffers=new Map<string,AudioBuffer>();let samples=0;
 for(const a of project.assets){if(a.kind!=="audio"||!ids.has(a.id))continue;if(cancelled())throw Error("Audio decoding cancelled.");const blob=media.find(m=>m.assetId===a.id)?.blob;if(!blob)throw Error("Original audio unavailable.");
  const encoded=await blob.arrayBuffer();inspectSoundChannels(new Uint8Array(encoded),a.mime);const b=await context.decodeAudioData(encoded);
  samples+=b.length*b.numberOfChannels;
  if(b.numberOfChannels<1||b.numberOfChannels>2||samples>maxSamples||Math.abs(b.duration-a.duration)>.15)throw Error("Decoded scene sound exceeds stereo/PCM budget or differs from source duration.");
  buffers.set(a.id,b);
 }
 if(buffers.size!==ids.size)throw Error("Missing scheduled original audio.");return buffers;
}
export async function verifyScheduledSound(snapshot:StudioSnapshot){
 if(!hasSceneSound(snapshot.project))return;
 const ids=new Set(snapshot.project.scenes.flatMap(s=>s.sound?[s.sound.assetId]:[]));if(snapshot.project.audio)ids.add(snapshot.project.audio.assetId);
 const context=new OfflineAudioContext(1,1,sampleRate);await decode(context,snapshot.project,snapshot.media,ids);
}
/** Firefox resolves resume only when the real audio graph starts. Keep a
 * zero-valued graph source alive during explicit user activation, never audible.
 * Device/autoplay failure must not freeze the film forever. */
async function activateContext(ctx:AudioContext){
 const unlock=ctx.createConstantSource();unlock.offset.value=0;unlock.connect(ctx.destination);unlock.start();
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{await Promise.race([ctx.resume(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error("Audio output did not activate within 3 seconds.")),3000);})]);if(ctx.state!=="running")throw Error("Audio output is not running.");}
 finally{if(timer!==undefined)clearTimeout(timer);try{unlock.stop();}catch{}unlock.disconnect();}
}
/** Local Web Audio clock and one-shot nodes. Stops/disconnects all old nodes on seek. */
export class SceneSoundClock{
 private context:AudioContext|null=null;private buffers:Map<string,AudioBuffer>|null=null;private decoding:Promise<Map<string,AudioBuffer>>|null=null;private nodes:{source:AudioBufferSourceNode;gain:GainNode}[]=[];
 private anchor=0;private projectTime=0;private active=false;private disposed=false;
 constructor(private project:StudioProject,private media:StudioSnapshot["media"],private events:SoundEvent[]){}
 get running(){return this.active&&this.context?.state==="running";}
 get position(){return this.projectTime+(this.active&&this.context?Math.max(0,this.context.currentTime-this.anchor):0);}
 get scheduled(){return this.nodes.length;}
 async start(time:number,valid:()=>boolean){
  if(this.disposed)return false;
  const ctx=this.context??(this.context=new AudioContext({sampleRate}));
  // Called directly from explicit Play click, before asynchronous local decode.
  await activateContext(ctx);if(!valid()||this.disposed)return false;
  if(!this.buffers){const task=this.decoding??(this.decoding=decode(ctx,this.project,this.media,new Set(this.events.map(e=>e.assetId)),()=>this.disposed));try{const b=await task;if(this.disposed)return false;this.buffers=b;}finally{if(this.decoding===task)this.decoding=null;}}
  if(!valid()||this.disposed||ctx.state!=="running")return false;
  this.schedule(time);return true;
 }
 schedule(time:number){
  this.stop();const ctx=this.context,buffers=this.buffers;if(!ctx||!buffers||ctx.state!=="running")throw Error("Scene sound clock unavailable.");
  this.projectTime=time;this.anchor=ctx.currentTime+.03;
  try{for(const e of intersectSound(this.events,time)){
   const buffer=buffers.get(e.assetId)!;const duration=Math.min(e.duration,buffer.duration-e.sourceIn);if(duration<=0)continue;
   const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;gain.gain.value=e.gain;source.connect(gain);gain.connect(ctx.destination);this.nodes.push({source,gain});source.start(this.anchor+e.delay,e.sourceIn,duration);
  }}catch(e){this.stop();throw e;}
  this.active=true;
 }
 stop(){this.projectTime=this.position;this.active=false;for(const {source,gain} of this.nodes){try{source.stop();}catch{}source.disconnect();gain.disconnect();}this.nodes=[];}
 dispose(){this.disposed=true;this.stop();this.buffers=null;this.decoding=null;const ctx=this.context;this.context=null;if(ctx&&ctx.state!=="closed")void ctx.close().catch(()=>{});}
}
