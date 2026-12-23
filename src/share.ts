import type { CultureEvent } from './events.ts';
import type { Locale } from './i18n.ts';
import { addDays } from './dates.ts';
export function slug(e: CultureEvent) {
  let a=2166136261,b=5381;
  for(const ch of JSON.stringify([e.title,e.start,e.place])) {
    const n=ch.codePointAt(0)!;
    a=Math.imul(a^n,16777619); b=Math.imul(b,33)^n;
  }
  return [a,b].map(n=>(n>>>0).toString(16).padStart(8,'0')).join('');
}
export const pathFor=(e:CultureEvent,l:Locale)=>'/events/'+slug(e)+(l==='ko'?'':'?lang='+l);
export const homePath = (locale: Locale) => '/?lang=' + locale;
function escapeText(s:string){return s.replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&');}
function fold(line:string) {
  let bytes=0,result='';
  const encoder=new TextEncoder();
  for(const ch of line){
    const len=encoder.encode(ch).length;
    if(bytes+len>75){result+='\r\n ';bytes=1;}
    bytes+=len;result+=ch;
  }
  return result;
}
export function calendarLinks(e:CultureEvent,url:string,visit?:{date:string;time:string;duration?:number}) {
  const stamp=(ms:number)=>new Date(ms).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
  const ms=visit?Date.parse(visit.date+'T'+visit.time+':00+09:00'):0;
  const start=visit?stamp(ms):e.start.replaceAll('-',''),end=visit?stamp(ms+(visit.duration??60)*60000):addDays(e.end,1).replaceAll('-','');
  const kind=visit?'':';VALUE=DATE';
  const details=[e.time,url].filter(Boolean).join('\n');
  const params=new URLSearchParams({action:'TEMPLATE',text:e.title,dates:start+'/'+end,location:e.place,details});
  const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Hiken//Seoul//EN','BEGIN:VEVENT','UID:'+slug(e)+(visit?'-'+start:'')+'@hiken.org',
    'DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z',
    'DTSTART'+kind+':'+start,'DTEND'+kind+':'+end,'SUMMARY:'+escapeText(e.title),
    'LOCATION:'+escapeText(e.place),'DESCRIPTION:'+escapeText(details),'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
  return {google:'https://calendar.google.com/calendar/render?'+params,ics};
}
