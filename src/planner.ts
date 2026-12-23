import {admission} from './pricing.ts';
import {available,hoursOn,clock,minutes} from './hours.ts';
import type {CultureEvent} from './events.ts';
import {pauseID,fits,overlaps,type Visit} from './visits.ts';
import {distance} from './distance.ts';
import {slug} from './share.ts';
export function onlineOnly(e:CultureEvent){
 const label=e.title+' '+e.place;
 if(/오프라인|온·오프라인|온오프라인/.test(label))return false;
 return /온라인(?!\s*(?:사전|접수|예약|신청|예매|등록))|비대면|[Zz][Oo][Oo][Mm]\s*(?:강의|수업)/.test(label);
}
export const venueKey=(e:CultureEvent)=>e.latitude!==undefined&&e.longitude!==undefined
 ?e.latitude.toFixed(4)+','+e.longitude.toFixed(4):e.place;
export type Preference={mode:string;saved:Set<string>;cap?:number;walk?:boolean;themes?:string[];affinity?:Map<string,number>;visited?:Set<string>;ratings?:Map<string,number>};
export function penalty(e:CultureEvent,previous:CultureEvent[],pref?:Preference){
 const repeated=previous.some(p=>p.place&&p.place===e.place||venueKey(p)&&venueKey(p)===venueKey(e));
 const weight=pref?.mode==='free'&&!e.free||pref?.mode==='saved'&&!pref.saved.has(e.id)||pref?.mode==='mix'&&previous.some(p=>p.category===e.category);
 const rating=pref?.ratings?.get(slug(e))||0;
 const personal=pref?.mode==='taste'?-(pref.affinity?.get(e.category)||0)-(pref.affinity?.get(e.district)||0)+(pref.saved.has(e.id)?-50:0)+(rating? (3-rating)*45:0):0;
 return (pref?.themes?.includes(e.category)?-18:0)+(repeated?120:0)+(weight?100:0)+personal+(rating&&rating<3?80:0)+(pref?.mode==='new'&&pref.visited?.has(slug(e))?150:0);
}
export function affordable(events:CultureEvent[],cap?:number){
 if(cap===undefined)return true;
 let total=0;
 for(const item of events){
   const price=admission(item);
   if(!price||price.extra)return false;
   total+=price.max;
 }
 return total<=cap;
}
export function plan(events:CultureEvent[],date:string,start:number,budget:number,existing:Visit[],duration=60,buffer=30,origin='',seed=0,breakMinutes=0,pref?:Preference){
 let at=start;
 const result:Visit[]=[],chosen:CultureEvent[]=[];
 let last:CultureEvent|undefined;
 const pool=events.filter(e=>!onlineOnly(e)&&available(e,date)&&e.latitude!==undefined&&e.longitude!==undefined)
   .map(e=>({e,h:hoursOn(e,date),id:slug(e)})).filter(item=>item.h.start!==undefined);
 while(result.length<4 && at+duration<=start+budget){
  const choices=pool.flatMap(({e,h,id})=>{
    if(!last && origin && e.district!==origin)return [];
    if(existing.some(v=>v.id===id&&v.date===date)||result.some(v=>v.id===id))return [];
    const begin=h.sessions.length?(h.sessions.find(n=>n>=at)??Infinity):Math.max(at,h.start!), km=last?distance(last,e):0;
    if(begin+duration>Math.min(start+budget,1440)||km>5)return [];
    if(pref?.walk&&km*15>buffer||!affordable([...chosen,e],pref?.cap))return [];
    const visit={id,date,time:clock(begin),duration};
    if(!fits(e,visit)||existing.some(v=>overlaps(v,visit)))return [];
    return [{e,visit,score:begin+penalty(e,chosen,pref)+km*15+(last&&km<0.025?30:0)+(h.end===undefined?0:10)}];
  }).sort((a,b)=>a.score-b.score);
  const best=choices[result.length?0:seed];if(!best)break;
  chosen.push(best.e);result.push(best.visit);last=best.e;at=minutes(best.visit.time)+duration+buffer;
  if(result.length===1)at+=breakMinutes;
 }
 return result;
}
export function alternatives(events:CultureEvent[],date:string,start:number,budget:number,existing:Visit[],duration:number,buffer:number,area:string,pause:boolean|number,pref?:Preference){
 const byId=new Map(events.map(e=>[slug(e),e]));
 const options:{rows:Visit[];size:number;km:number;score:number}[]=[];const seen=new Set<string>();
 for(let i=0;i<Math.min(events.length,48);i++){
   const rows=plan(events,date,start,budget,existing,duration,buffer,area,i,pause===true?45:Number(pause),pref);
   if(!rows.length)break;
   const ids=rows.map(v=>v.id).sort().join(',');
   if(seen.has(ids))continue;
   seen.add(ids);
   const km=rows.slice(1).reduce((total,row,j)=>total+distance(byId.get(rows[j]!.id)!,byId.get(row.id)!),0);
   const size=rows.length;
   if(pause&&size>1){
     const rest={id:pauseID,date,time:clock(minutes(rows[0]!.time)+duration),duration:pause===true?45:Number(pause)};
     if(existing.some(v=>overlaps(v,rest)))continue;
     rows.splice(1,0,rest);
   }
   const chosen=rows.filter(v=>v.id!==pauseID).map(v=>byId.get(v.id)!);
   const score=chosen.reduce((sum,e,i)=>sum+penalty(e,chosen.slice(0,i),pref),0);
   options.push({rows,size,km,score});
 }
 const selected:typeof options=[];
 const used=new Set<string>();
 while(options.length&&selected.length<3){
   const rank=(item:typeof options[number])=>item.score/item.size+item.km*(pref?.mode==='near'?16:4)-item.size*72+
    item.rows.filter(row=>row.id!==pauseID&&used.has(row.id)).length*180;
   options.sort((a,b)=>rank(a)-rank(b)||a.km-b.km);
   const candidate=options.shift()!;
   selected.push(candidate);
   for(const row of candidate.rows)used.add(row.id);
 }
 return selected;
}
