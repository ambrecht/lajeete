export type CinemaMotionPreference="auto"|"on"|"off";
export const CINEMA_MOTION_STORAGE_KEY="pm.cinema.motion-preference.v1";
export const parseCinemaMotionPreference=(value:string|null|undefined):CinemaMotionPreference|null=>value==="auto"||value==="on"||value==="off"?value:null;
export function initialCinemaMotionPreference(query:string|null,saved:string|null):CinemaMotionPreference{
 return parseCinemaMotionPreference(query)??parseCinemaMotionPreference(saved)??"auto";
}
export function cinemaMotionEnabled(preference:CinemaMotionPreference,systemReduced:boolean):boolean{
 return preference==="on"||(preference==="auto"&&!systemReduced);
}
