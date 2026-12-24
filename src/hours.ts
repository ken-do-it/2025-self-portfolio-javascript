import {weekly} from './weekly.ts';
import type {CultureEvent} from './events.ts';
import type {Locale} from './i18n.ts';
import {addDays} from './dates.ts';

export const minutes=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3,5));
export const clock=(n:number)=>[Math.floor(n/60)%24,n%60].map(i=>String(i).padStart(2,'0')).join(':');
export function seoulMinute(now=new Date()){return (now.getUTCHours()+9)%24*60+now.getUTCMinutes();}
const week='일월화수목금토';
export function normalizeTime(raw:string){
 return raw.normalize('NFKC').replace(/[∼〜～]/g,'~').replace(/^\s*(?:운영|관람|공연)\s*시간\s*[:：]\s*/,'').replace(/(\d)\s*시\s*반/g,'$1시 30분').replace(/(\d)\s*:\s*(?=\d\d)/g,'$1:').replace(/(?<!\d)(오전|오후)?\s*(\d{1,2})\s*(?:시(?!간)(?:\s*(\d{1,2})분)?|:(\d\d))/g,
  (all:string,amp:string,h:string,m:string,mm:string)=>{
    const value=Number(h),min=Number(m||mm||0);
    if(value>23||min>59||(amp&&(value<1||value>12)))return all;
    return (all.startsWith(' ')?' ':'')+clock((amp?value%12+(amp==='오후'?12:0):value)*60+min);
  }).trim();
}
export function dayHours(raw:string,date:string){
 const text=normalizeTime(raw);
 const split=text.match(/^평일\s*(\d\d:\d\d\s*[~–-]\s*\d\d:\d\d)\s*[,/ ]+\s*주말\s*(\d\d:\d\d\s*[~–-]\s*\d\d:\d\d)$/);
 return split?split[[0,6].includes(new Date(date).getUTCDay())?2:1]!:text;
}
function parse(e:CultureEvent){
 const text=normalizeTime(e.time||'')
   .replace(/^\(([일월화수목금토])\)\s*(\d\d:\d\d)$/,'매주 $1 $2')
   .replace(/\(([일월화수목금토]-[일월화수목금토])\)(?=\s*\d\d:)/g,'$1 ')
   .replace(/(\d\d:\d\d)\s*까지 입장가능/,'입장마감 $1')
   .replace(/\s*\*월요일 휴관일$/,' ※월요일 휴관')
   .replace(/(\d\d:\d\d)\s*입장\s*마감(?!\s*[:：]?\s*\d)/g,'입장마감 $1')
   .replace(/(월|화|수|목|금|토|일) 공연 없음/g,'$1 휴관').replace(/┃/g,' / ');
 const closed=new Set<number>(),open=new Set<number>();
 const days=/([월화수목금토일](?:요일)?(?:\s*[,·/]\s*[월화수목금토일](?:요일)?)*)/;
 const collect=(value:string,target:Set<number>)=>{
   for(const part of value.split(/[,·/]/))target.add(week.indexOf(part.trim()[0]!));
 };
 if(!/격주|첫째|둘째|셋째|넷째|[0-9]주|예외/.test(text)){
   for(const match of text.matchAll(new RegExp('(?:^|[ (,※]|매주)'+days.source+'(?:[,· ]*공휴일)?\\s*(?:휴관|휴무|휴일|휴장)','g')))collect(match[1]!,closed);
   const fixed=text.match(new RegExp('^매주\\s*'+days.source+'(?=\\s*(?:[0-9]|운영|공연|$))'));
   if(fixed)collect(fixed[1]!,open);
   if(/^주말만/.test(text))collect('토,일',open);
 }
 const admission=text.match(/(?:마지막\s*입장|입장\s*마감)\s*[:：]?\s*([01]?\d|2[0-3]):([0-5]\d)/);
 const cutoff=admission?Number(admission[1])*60+Number(admission[2]):undefined;
 const split=text.match(/^(?:매주\s*)?([월화수목금토일요일·,-]+)\s*\|?\s*(?:\(1회차\)\s*)?(\d\d:\d\d)\s*~\s*(\d\d:\d\d)\s*[/,]\s*(?:\(2회차\)\s*)?(\d\d:\d\d)\s*~\s*(\d\d:\d\d)$/);
 const pair=text.match(/^(?:1회차\s*)?(\d\d:\d\d)\s*~\s*(\d\d:\d\d)\s*[/,]\s*(?:2회차\s*)?(\d\d:\d\d)\s*~\s*(\d\d:\d\d)(?: ※월요일 휴관)?$/);
 const duration=text.match(/^(\d\d:\d\d)\s*\(소요시간:\s*(\d{1,3})분\)$/);
 const ends=new Map<number,number>();
 if(pair&&minutes(pair[1]!)<minutes(pair[2]!)&&minutes(pair[2]!)<=minutes(pair[3]!)&&minutes(pair[3]!)<minutes(pair[4]!)){
   for(const i of [1,3])ends.set(minutes(pair[i]!),minutes(pair[i+1]!));
 }
 if(duration&&Number(duration[2])>0)ends.set(minutes(duration[1]!),minutes(duration[1]!)+Number(duration[2]));
 if(split){
   for(const i of [2,4])ends.set(minutes(split[i]!),minutes(split[i+1]!));
 }
 const schedule=weekly(split?split[1]+' '+split[2]+','+split[4]:text);
 if(schedule)for(const d of schedule.keys())open.add(d);
 if(/주말(?:,?\s*공휴일)?\s*휴[무관]/.test(text)){closed.add(0);closed.add(6);}
 const body=text.replace(/\(?[월화수목금토일](?:요일)?[,· ]+공휴일\s*휴[관무]\)?/g,'').replace(admission?.[0]||'','').replace(/\d+회차\s*:?\s*/g,'').replace(/\((?:한국어|영어|일본어)\)/g,'').replace(/\s*\(※?매주 [월화수목금토일]요일 휴관\)/g,'').replace(/^매주\s*[월화수목금토일,· ]+(?:요일)?\s*/,'');
 const times=[...body.matchAll(/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)/g)].map(x=>Number(x[1])*60+Number(x[2]));
 const uncertain=/조정 가능|연장운영|공휴일|평일|격주|변동|상이|주말(?!만)|오[전후]|별도|미정|예외/.test(body);
 if(/(?:~|-)\s*24:00$/.test(body))times.push(1440);
 const range=!uncertain && times.length===2 && /:\d\d\s*[~–—-]\s*\d{1,2}:/.test(body)&&times[1]!>times[0]!;
 const sessions=!split&&ends.size?[...ends.keys()]:/^\s*\d\d:\d\d(?:\s*[,/]\s*\d\d:\d\d)+\s*(?:공연)?$/.test(body)?times.slice().sort((a,b)=>a-b):[];
 const single=!uncertain && times.length===1 && /공연|시작|^\d{1,2}:\d{2}$/.test(body);
 const notes=[text,e.description,e.fee].join(' ');
 return {ends,schedule,closed,open,sessions,start:range||single?times[0]:sessions[0],end:range?times[1]:undefined,cutoff,
  holiday:text.includes('공휴일'),booking:/사전\s*(예약|신청)\s*(필수|필요)|예약\s*필수/.test(notes),
  walkIn:/예약\s*없이|예약\s*불필요|자유\s*관람|현장\s*접수/.test(notes)};
}
const cache=new WeakMap<CultureEvent,ReturnType<typeof parse>>();
export function hours(e:CultureEvent){let h=cache.get(e);if(!h){h=parse(e);cache.set(e,h);}return h;}
const weeklyCache=new WeakMap<CultureEvent,Map<number,ReturnType<typeof parse>>>();
export function hoursOn(e:CultureEvent,date:string){
 if(!hours(e).schedule&&!e.time?.includes('평일'))return hours(e);
 const weekday=new Date(date).getUTCDay();
 let week=weeklyCache.get(e);
 if(!week)weeklyCache.set(e,week=new Map());
 if(!week.has(weekday))week.set(weekday,resolveHours(e,date));
 return week.get(weekday)!;
}
function resolveHours(e:CultureEvent,date:string){
 const base=hours(e);
 if(base.schedule){
   const time=base.schedule.get(new Date(date).getUTCDay());
   if(!time)return {...base,start:undefined,end:undefined,sessions:[]};
   const {start,end,sessions,cutoff,ends}=parse({...e,time});
   return {...base,start,end,sessions,cutoff,ends:ends.size?ends:base.ends};
 }
 if(!e.time?.includes('평일'))return base;
 const weekday=new Date(date).getUTCDay();
 if(weekday>=1&&weekday<=5&&/주말\s*\(하절기\)/.test(e.time)){
   const match=normalizeTime(e.time).match(/^평일\s*(\d\d:\d\d\s*~\s*\d\d:\d\d)/);
   if(match)return parse({...e,time:match[1]!});
 }
 const time=dayHours(e.time,date);
 return time.includes('평일')?base:parse({...e,time});
}
export function available(e:CultureEvent,day:string){
 if(day<e.start||day>e.end)return false;
 const h=hours(e),d=new Date(day).getUTCDay();
 return !h.closed.has(d)&&(!h.open.size||h.open.has(d));
}
export function firstDay(e:CultureEvent,from:string,to=e.end){
 const start=from>e.start?from:e.start;
 for(let i=0;i<7;i++){
   const day=i?addDays(start,i):start;
   if(day>to||day>e.end)break;
   if(available(e,day))return day;
 }
 return '';
}
export function status(e:CultureEvent,day:string,now=seoulMinute()){
 const {start,end,cutoff,sessions}=hoursOn(e,day);
 if(!available(e,day))return 'closed';
 if(start===undefined)return 'check';
 if(now<start)return 'later';
 if(end===undefined&&sessions.some(t=>t>now))return 'later';
 if(end===undefined)return now>(sessions.at(-1)??start)?'past':'check';
 if(now>=end)return 'ended';
 if(cutoff!==undefined && now>=cutoff)return 'last';
 return cutoff!==undefined && cutoff-now<=30?'soon':'open';
}
export const hourLabels={
 ko:{past:'마지막 회차 시작됨',closed:'휴관',check:'시간 확인',later:'시작 전',ended:'오늘 종료',last:'입장 종료',soon:'입장 마감 임박',open:'운영 시간 내',book:'예약 필요',holiday:'공휴일 확인'},
 en:{past:'Last session started',closed:'Closed',check:'Check hours',later:'Not started',ended:'Closed for today',last:'Entry closed',soon:'Last entry soon',open:'Within hours',book:'Booking required',holiday:'Check holidays'},
 ja:{past:'最終回開始済み',closed:'休館',check:'時間要確認',later:'開始前',ended:'本日終了',last:'入場終了',soon:'入場締切間近',open:'営業時間内',book:'要予約',holiday:'祝日要確認'},
 es:{past:'Última sesión iniciada',closed:'Cerrado',check:'Ver horario',later:'Aún no empieza',ended:'Cerrado por hoy',last:'Entrada cerrada',soon:'Última entrada pronto',open:'En horario',book:'Reserva necesaria',holiday:'Consultar festivos'}
} satisfies Record<Locale,Record<string,string>>;

export function reservation(e:CultureEvent,lang:Locale){
 const notes=[e.time,e.fee,e.description].join(' ');
 const labels=({ko:['예약 필요','선착순','현장 접수','별도 신청','자유 관람','예약 여부 확인'],en:['Booking required','First come, first served','On-site registration','Apply separately','Walk-in','Check booking'],ja:['要予約','先着順','当日受付','別途申込','予約不要','予約条件を確認'],es:['Reserva obligatoria','Por orden de llegada','Inscripción presencial','Solicitud aparte','Sin reserva','Consultar reserva']} as const)[lang];
 return labels[hours(e).booking?0:/선착순/.test(notes)?1:/현장\s*접수/.test(notes)?2:/별도\s*신청|사전\s*신청|사전\s*예약(?!\s*없이)/.test(notes)?3:hours(e).walkIn?4:5];
}

export function needsHours(e:CultureEvent,today:string){
 const day=firstDay(e,today);
 return !day||hoursOn(e,day).start===undefined;
}

export function visitRange(time:string,duration=60){
 const end=minutes(time)+duration;
 return time+'–'+clock(end)+(end>=1440?' (+1)':'');
}
