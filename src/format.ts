import type { Locale } from './i18n.ts';

export function formatEventDate(key: string, locale: Locale, options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }) {
  const id=locale+JSON.stringify(options);
  let formatter=cache.get(id);
  if(!formatter){
    formatter=new Intl.DateTimeFormat(locale,{...options,timeZone:'Asia/Seoul'});
    if(cache.size>=48)cache.clear();
    cache.set(id,formatter);
  }
  return formatter.format(new Date(key)).replaceAll(' ','\u00a0').replace(/(\d)([年月日일월년])/g,'$1\u2060$2');

}

const cache=new Map<string,Intl.DateTimeFormat>();
export function period(start:string,end:string,l:Locale,short=false){
 const date=(v:string)=>formatEventDate(v,l,short?{month:'short',day:'numeric'}:undefined);
 if(start===end)return date(start);
 if(start.slice(0,7)!==end.slice(0,7))return date(start)+' – '+date(end);
 const day=(v:string)=>Number(v.slice(8));
 if(l==='es')return day(start)+'–'+date(end);
 return date(start).replace(/(\d{1,2})(?=(?:\u2060[日일])?$|,)/,(_,v)=>v+'–'+day(end));
}
export const durationLabel=(n:number,l:Locale)=>n+({ko:'분',ja:'分',en:' min',es:' min'}[l]);
