"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {demoAssetUrl} from "./demo-asset-url";
import {ballroomVideoRecipe as recipe} from "../domain/video-recipe";
import {clampVideoTime,validateVideoMetadata,type VideoMetadata} from "../engine/video-import";
import type {VideoSource} from "./probe-local-video";
type Status="inactive"|"loading"|"ready"|"fallback";
const initialMeta:VideoMetadata={duration:recipe.duration,width:recipe.width,height:recipe.height};
/** Native HTMLVideoElement currentTime is the single playback clock. Presented
 * frame timestamps, when available, are evidence separate from seek target. */
export function useVideoComparison(source:VideoSource,enabled:boolean,generation:number){
  const video=useRef<HTMLVideoElement>(null),[status,setStatus]=useState<Status>("inactive"),[reason,setReason]=useState("");
  const [metadata,setMetadata]=useState<VideoMetadata>(initialMeta),[format,setFormat]=useState(""),[time,setTime]=useState(0),[nativeTime,setNativeTime]=useState(0),[presentedTime,setPresentedTime]=useState<number|null>(null),[presentedFrames,setPresentedFrames]=useState<number|null>(null);
  const [playing,setPlaying]=useState(false),[seeking,setSeeking]=useState(false),[releasedUrl,setReleasedUrl]=useState(false),[playNotice,setPlayNotice]=useState("");
  useEffect(()=>{
    const base=source.kind==="authored"?initialMeta:source.metadata;
    if(!enabled){setStatus("inactive");setReason("");setPlaying(false);setSeeking(false);setMetadata(base);setTime(0);setNativeTime(0);setPresentedTime(null);setPresentedFrames(null);setFormat("");setPlayNotice("");return;}
    const element=video.current;if(!element)return;
    let cancelled=false,ready=false,localUrl:string|null=null,frameRequest:number|null=null,candidate=0;
    setStatus("loading");setReason("");setMetadata(base);setPlaying(false);setSeeking(false);setTime(0);setNativeTime(0);setPresentedTime(null);setPresentedFrames(null);setReleasedUrl(false);setPlayNotice("");
    const candidates=source.kind==="authored"?[...recipe.sources].sort((a,b)=>Number(!!element.canPlayType(b.mime))-Number(!!element.canPlayType(a.mime))):[{src:URL.createObjectURL(new Blob([source.file],{type:source.mime})),mime:source.mime}];
    if(source.kind==="local")localUrl=candidates[0].src;
    const sync=()=>{if(cancelled)return;const t=element.currentTime;setNativeTime(t);if(!element.seeking)setTime(t);};
    const fallback=(message:string)=>{if(cancelled)return;ready=false;element.pause();setPlaying(false);setSeeking(false);setReason(message);setStatus("fallback");};
    const loadedMetadata=()=>{if(cancelled)return;try{const m=validateVideoMetadata({duration:element.duration,width:element.videoWidth,height:element.videoHeight});if(source.kind==="authored"&&(Math.abs(m.duration-recipe.duration)>.05||m.width!==recipe.width||m.height!==recipe.height))throw Error("Prepared video metadata mismatch.");setMetadata(m);}catch(e){fallback(e instanceof Error?e.message:"Unsupported video metadata.");}};
    const loadedData=()=>{if(cancelled||ready)return;try{const m=validateVideoMetadata({duration:element.duration,width:element.videoWidth,height:element.videoHeight});if(source.kind==="authored"&&(Math.abs(m.duration-recipe.duration)>.05||m.width!==recipe.width||m.height!==recipe.height))throw Error("Prepared video metadata mismatch.");setMetadata(m);ready=true;setStatus("ready");setReason("");sync();}catch(e){fallback(e instanceof Error?e.message:"Video decoder unavailable.");}};
    const loadCandidate=()=>{if(cancelled)return;const item=candidates[candidate];if(!item){fallback("No compatible native video encoding could be decoded. Original photograph retained.");return;}
      setFormat(item.mime);element.src=source.kind==="authored"?demoAssetUrl(item.src):item.src;element.load();};
    const onError=()=>{if(cancelled)return;if(!ready&&source.kind==="authored"&&candidate+1<candidates.length){candidate++;loadCandidate();}else fallback("Native video could not be decoded or loaded. Original photograph retained.");};
    const onSeeking=()=>{if(!cancelled)setSeeking(true);};const onSeeked=()=>{if(!cancelled){setSeeking(false);sync();}};
    const onPlay=()=>{if(!cancelled){setPlaying(true);setPlayNotice("");}};const onPause=()=>{if(!cancelled){setPlaying(false);sync();}};
    const onEnded=()=>{if(!cancelled){setPlaying(false);setSeeking(false);sync();}};
    const onFrame=(_now:number,frame:VideoFrameCallbackMetadata)=>{if(cancelled)return;setPresentedTime(frame.mediaTime);setPresentedFrames(frame.presentedFrames);frameRequest=element.requestVideoFrameCallback(onFrame);};
    const listeners:{[key:string]:EventListener}={loadedmetadata:loadedMetadata,loadeddata:loadedData,error:onError,seeking:onSeeking,seeked:onSeeked,timeupdate:sync,play:onPlay,pause:onPause,ended:onEnded};
    for(const [name,fn] of Object.entries(listeners))element.addEventListener(name,fn);
    if(typeof element.requestVideoFrameCallback==="function")frameRequest=element.requestVideoFrameCallback(onFrame);
    element.muted=true;element.playsInline=true;loadCandidate();
    return()=>{cancelled=true;for(const [name,fn] of Object.entries(listeners))element.removeEventListener(name,fn);if(frameRequest!==null&&typeof element.cancelVideoFrameCallback==="function")element.cancelVideoFrameCallback(frameRequest);element.pause();element.removeAttribute("src");element.load();if(localUrl){URL.revokeObjectURL(localUrl);setReleasedUrl(true);}};
  },[source,enabled,generation]);
  useEffect(()=>{if(!playing)return;let raf=0;const tick=()=>{const el=video.current;if(!el||el.paused)return;const t=el.currentTime;setNativeTime(t);setTime(t);raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);},[playing]);
  const seek=useCallback((target:number)=>{const el=video.current;if(status!=="ready"||!el)return;const t=clampVideoTime(target,metadata.duration);setTime(t);if(Math.abs(el.currentTime-t)<1e-5&&!el.seeking){setNativeTime(el.currentTime);setSeeking(false);return;}setSeeking(true);try{el.currentTime=t;}catch{setSeeking(false);setPlayNotice("Native seek failed; retry or release the video.");}},[status,metadata.duration]);
  const toggle=useCallback(async()=>{const el=video.current;if(!el||status!=="ready")return;if(!el.paused){el.pause();return;}try{if(el.ended||el.currentTime>=metadata.duration-.001)el.currentTime=0;await el.play();}catch{setPlaying(false);setPlayNotice("Playback could not start. Press Play to retry.");}},[status,metadata.duration]);
  const pause=useCallback(()=>{video.current?.pause();setPlaying(false);},[]);
  return {video,status,reason,metadata,format,time,nativeTime,presentedTime,presentedFrames,playing,seeking,releasedUrl,playNotice,seek,toggle,pause};
}
