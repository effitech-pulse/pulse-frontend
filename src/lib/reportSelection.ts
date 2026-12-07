export interface TelemetrySelection {start:string;end:string;channels:string[];zoom:[number,number]}
/** Reject incomplete shared views instead of mixing them with local defaults. */
export function readTelemetrySelection(search:URLSearchParams,knownChannels:string[]):TelemetrySelection|undefined{
 try{const raw=JSON.parse(search.get('telemetry_selection')??'null');
 if(!raw||typeof raw.start!=='string'||typeof raw.end!=='string'||!Number.isFinite(Date.parse(raw.start))||!Number.isFinite(Date.parse(raw.end))||Date.parse(raw.start)>Date.parse(raw.end)||!Array.isArray(raw.channels)||!raw.channels.length||raw.channels.some((k:unknown)=>typeof k!=='string'||!knownChannels.includes(k))||!Array.isArray(raw.zoom)||raw.zoom.length!==2||!raw.zoom.every((v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1)||raw.zoom[0]>=raw.zoom[1])return;
 return {start:raw.start,end:raw.end,channels:[...new Set<string>(raw.channels)],zoom:raw.zoom};
 }catch{return;}
}
