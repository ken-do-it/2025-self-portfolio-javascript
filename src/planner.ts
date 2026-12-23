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
export type Preference={mode:string;saved:Set<string>};
export function penalty(e:CultureEvent,previous:CultureEvent[],pref?:Preference){
 const repeated=previous.some(p=>p.place&&p.place===e.place);
 const weight=pref?.mode==='free'&&!e.free||pref?.mode==='saved'&&!pref.saved.has(e.id)||pref?.mode==='mix'&&previous.some(p=>p.category===e.category);
 return (repeated?120:0)+(weight?100:0);
}
export function plan(events:CultureEvent[],date:string,start:number,budget:number,existing:Visit[],duration=60,buffer=30,origin='',seed=0,breakMinutes=0,pref?:Preference){
 let at=start;
 const result:Visit[]=[];
 let last:CultureEvent|undefined;
 const pool=events.filter(e=>!onlineOnly(e)&&available(e,date)&&e.latitude!==undefined&&e.longitude!==undefined)
   .map(e=>({e,h:hoursOn(e,date),id:slug(e)})).filter(item=>item.h.start!==undefined);
 while(result.length<4 && at+duration<=start+budget){
  const choices=pool.flatMap(({e,h,id})=>{
    if(!last && origin && e.district!==origin)return [];
    if(existing.some(v=>v.id===id&&v.date===date)||result.some(v=>v.id===id))return [];
    const begin=h.sessions.length?(h.sessions.find(n=>n>=at)??Infinity):Math.max(at,h.start!), km=last?distance(last,e):0;
    if(begin+duration>Math.min(start+budget,1440)||km>5)return [];
    const visit={id,date,time:clock(begin),duration};
    if(!fits(e,visit)||existing.some(v=>overlaps(v,visit)))return [];
    return [{e,visit,score:begin+penalty(e,result.map(v=>pool.find(p=>p.id===v.id)!.e),pref)+km*15+(last&&km<0.025?30:0)+(h.end===undefined?0:10)}];
  }).sort((a,b)=>a.score-b.score);
  const best=choices[result.length?0:seed];if(!best)break;
  result.push(best.visit);last=best.e;at=minutes(best.visit.time)+duration+buffer;
  if(result.length===1)at+=breakMinutes;
 }
 return result;
}
export function alternatives(events:CultureEvent[],date:string,start:number,budget:number,existing:Visit[],duration:number,buffer:number,area:string,pause:boolean,pref?:Preference){
 const byId=new Map(events.map(e=>[slug(e),e]));
 const options=[];const seen=new Set<string>();
 for(let i=0;i<8;i++){
   const rows=plan(events,date,start,budget,existing,duration,buffer,area,i,pause?45:0,pref);
   if(!rows.length)break;
   const ids=rows.map(v=>v.id).sort().join(',');
   if(seen.has(ids))continue;
   seen.add(ids);
   const km=rows.slice(1).reduce((total,row,j)=>total+distance(byId.get(rows[j]!.id)!,byId.get(row.id)!),0);
   const size=rows.length;
   if(pause&&size>1){
     const rest={id:pauseID,date,time:clock(minutes(rows[0]!.time)+duration),duration:45};
     if(existing.some(v=>overlaps(v,rest)))continue;
     rows.splice(1,0,rest);
   }
   const chosen=rows.filter(v=>v.id!==pauseID).map(v=>byId.get(v.id)!);
   const score=chosen.reduce((sum,e,i)=>sum+penalty(e,chosen.slice(0,i),pref),0);
   options.push({rows,size,km,score});
 }
 return options.sort((a,b)=>b.size-a.size||a.score-b.score||a.km-b.km).slice(0,3);
}
