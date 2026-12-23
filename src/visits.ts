import {dateKey,type CultureEvent} from './events.ts';
import {available,firstDay,minutes,hoursOn,clock} from './hours.ts';
import {slug} from './share.ts';
import {addDays} from './dates.ts';
export const pauseID='0000000000000000';
export type Visit={id:string;date:string;time:string;duration?:number;note?:string};
export const sameVisit=(a:Visit,b:Visit)=>a.id===b.id&&a.date===b.date&&a.time===b.time;
export const key='hiken:visits';
export function parseVisits(data:unknown):Visit[]{
 if(!Array.isArray(data))return [];
 const result:Visit[]=[];
 for(const row of data.slice(0,30)){
   if(!row || typeof row.id!=='string'|| !/^[a-f0-9]{16}$/.test(row.id)||typeof row.date!=='string'||!row.date||
      dateKey(row.date)!==row.date || typeof row.time!=='string'||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(row.time))continue;
   const v:Visit={id:row.id,date:row.date,time:row.time};
   if(Number.isInteger(row.duration)&&row.duration>=5&&row.duration<=720)v.duration=row.duration;
   if(typeof row.note==='string')v.note=row.note.slice(0,160);
   if(!result.some(other=>sameVisit(other,v)))result.push(v);
 }
 return result;
}
export function overlaps(a:Visit,b:Visit){
 const ms=(v:Visit)=>Date.parse(v.date+'T'+v.time+':00+09:00');
 return a!==b && ms(a)<ms(b)+(b.duration??60)*60000 && ms(b)<ms(a)+(a.duration??60)*60000;
}

export function fits(e:CultureEvent,v:Visit){
 const h=hoursOn(e,v.date),at=minutes(v.time);
 return available(e,v.date) && (h.start===undefined || (h.end===undefined?at===h.start||h.sessions.includes(at):at>=h.start))
  && (h.cutoff===undefined||at<h.cutoff) && (h.end===undefined||at+(v.duration??60)<=h.end);
}
export function suggest(e:CultureEvent,from:string,visits:Visit[]){

 let day=firstDay(e,from);
 for(let i=0;day && i<=visits.length;i++){
   const h=hoursOn(e,day),at=h.start??600;
   const v={id:slug(e),date:day,time:clock(at),duration:Math.max(5,Math.min(60,(h.end??at+60)-at))};
   if(!visits.some(a=>sameVisit(a,v)))return v;
   day=firstDay(e,addDays(day,1));
 }
}

export function backupRows(value:unknown){
 const rows=Array.isArray(value)?value:
   value && typeof value==='object' && 'version' in value && value.version===1 && 'visits' in value?value.visits:null;
 const valid=parseVisits(rows);
 if(!Array.isArray(rows)||!valid.length||valid.length!==rows.length)throw new Error('Invalid itinerary');
 return valid;
}
