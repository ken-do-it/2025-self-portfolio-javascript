import {seoulToday,dateKey,type CultureEvent} from './events.ts';
import {seoulMinute,available,firstDay,minutes,hoursOn,clock} from './hours.ts';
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
 return at+(v.duration??60)<=(h.ends.get(at)??1440)&&available(e,v.date) && (!h.sessions.length||h.sessions.includes(at)) && (h.start===undefined || (h.end===undefined?at===h.start||h.sessions.includes(at):at>=h.start))
  && (h.cutoff===undefined||at<h.cutoff) && (h.end===undefined||at+(v.duration??60)<=h.end);
}
export function slots(e:CultureEvent,date:string,today=seoulToday(),now=seoulMinute(),duration=60){
 if(date<today||!available(e,date))return [];
 const h=hoursOn(e,date),minimum=date===today?now:0;
 if(h.start===undefined)return [];
 const candidates=h.sessions.length?h.sessions:h.start!==undefined&&h.end===undefined?[h.start]:
   [Math.max(h.start,Math.ceil(minimum/15)*15)];
 return candidates.filter(n=>n>=minimum&&n+duration<=(h.ends.get(n)??1440)&&(h.end===undefined||n+duration<=h.end)&&(h.cutoff===undefined||n<h.cutoff))
   .map(n=>({id:slug(e),date,time:clock(n),duration}));
}
export function suggest(e:CultureEvent,from:string,visits:Visit[],today=seoulToday(),now=seoulMinute(),after=0,duration=60,until=e.end){
 let day=firstDay(e,from<today?today:from);
 if(day&&hoursOn(e,day).start===undefined&&!hoursOn(e,day).schedule&&!e.time?.includes("평일"))return;
 for(let i=0;day && day<=until && i<=(visits.length+2)*7;i++){
   const v=slots(e,day,after?day:today,Math.max(after,day===today?now:0),duration).find(row=>!visits.some(a=>sameVisit(a,row)));
   if(v)return v;
   day=firstDay(e,addDays(day,1));
 }
}

function clone(rows:Visit[]){return rows.map(v=>({...v}));}
export function visitHistory(initial:Visit[]){
 const past:Visit[][]=[],future:Visit[][]=[];
 let current=clone(initial),group='';
 function move(source:Visit[][],target:Visit[][]){
   const next=source.pop();
   if(next){target.push(current);current=next;}
   group='';return clone(current);
 }
 return {
   save(rows:Visit[],batch=''){
     if(JSON.stringify(rows)===JSON.stringify(current))return;
     if(!batch||batch!==group)past.push(current);
     if(past.length>50)past.shift();
     current=clone(rows);future.length=0;group=batch;
   },
   end(){group='';},
   undo:()=>move(past,future),redo:()=>move(future,past),
   get canUndo(){return !!past.length;},get canRedo(){return !!future.length;}
 };
}
export function backupRows(value:unknown){
 const rows=Array.isArray(value)?value:
   value && typeof value==='object' && 'version' in value && value.version===1 && 'visits' in value?value.visits:null;
 const valid=parseVisits(rows);
 if(!Array.isArray(rows)||!valid.length||valid.length!==rows.length)throw new Error('Invalid itinerary');
 return valid;
}

export function retime(rows:Visit[],from:number,to:number,index:Map<string,CultureEvent>,today=seoulToday(),now=seoulMinute()){
 const items=clone(rows);
 if(!items[from]||!items[to]||items[from]!.date!==items[to]!.date)return;
 const lo=Math.min(from,to),hi=Math.max(from,to);
 const start=minutes(items[lo]!.time);
 if(items[lo]!.date<today||items[lo]!.date===today&&start<now)return;
 const gaps=items.slice(lo,hi).map((row,i)=>Math.max(0,minutes(items[lo+i+1]!.time)-minutes(row.time)-(row.duration??60)));
 items.splice(to,0,...items.splice(from,1));
 let at=start;
 for(let i=lo;i<=hi;i++){
   const row=items[i]!,event=index.get(row.id);
   row.time=clock(at);
   at+=row.duration??60;
   if(at>1440||row.id!==pauseID&&(!event||!fits(event,row)))return;
   at+=gaps[i-lo]??0;
 }
 if(items.slice(lo,hi+1).some(v=>items.some(a=>overlaps(v,a))))return;
 return items;
}

export function selectVisit(e:CultureEvent,date:string,time:string,today=seoulToday(),now=seoulMinute(),duration=60){
 const row={date,time,id:slug(e),duration};
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||dateKey(date)!==date||!date||date<today||
   (date===today&&minutes(time)<now)||!Number.isInteger(duration)||duration<5||duration>720||minutes(time)+duration>1440||!fits(e,row))return;
 return row;
}

export function visitLength(raw:string|null){
 const n=Number(raw);
 return Number.isInteger(n)&&n>=5&&n<=720?n:60;
}
