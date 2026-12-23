import {available,hours,clock,minutes,seoulMinute} from './hours.ts';
import {seoulToday,type CultureEvent} from './events.ts';
import {fits,overlaps,type Visit} from './visits.ts';
import {distance} from './distance.ts';
import {slug} from './share.ts';
import {el,button} from './dom.ts';
import {messages,type Locale} from './i18n.ts';
import {displayEvent,type TranslationMap} from './translations.ts';
import {districtName,districts} from './districts.ts';
import {matchesTopic} from './discovery.ts';

export function plan(events:CultureEvent[],date:string,start:number,budget:number,existing:Visit[]){
 let at=start;
 const result:Visit[]=[];
 let last:CultureEvent|undefined;
 const pool=events.filter(e=>available(e,date)&&e.latitude!==undefined&&e.longitude!==undefined&&hours(e).start!==undefined);
 while(result.length<4 && at+60<=start+budget){
  const choices=pool.flatMap(e=>{
    const h=hours(e),id=slug(e);
    if(result.some(v=>v.id===id))return [];
    const begin=Math.max(at,h.start!), km=last?distance(last,e):0;
    if(begin+60>Math.min(start+budget,1440)||km>5)return [];
    const visit={id,date,time:clock(begin),duration:60};
    if(!fits(e,visit)||existing.some(v=>overlaps(v,visit)))return [];
    return [{e,visit,score:begin+km*15+(h.end===undefined?0:10)}];
  }).sort((a,b)=>a.score-b.score);
  const best=choices[0];if(!best)break;
  result.push(best.visit);last=best.e;at=minutes(best.visit.time)+90;
 }
 return result;
}
const labels={
 ko:['문화 코스 만들기','전체','가족','혼자','데이트','전통문화','번역 완료','실내 명시','코스 제안','일정에 추가','시간','방문 60분 · 사이 30분은 임시 여유 시간입니다. 이동·예약·휴관 여부를 확인하세요.','조건에 맞는 시간 정보가 부족합니다.'],
 en:['Plan a route','All','Family','Solo','Date','Tradition','Translated','Indoor','Suggest route','Add to itinerary','hours','60 min visits with a 30 min buffer. Check travel, reservations and closures.','No matching time slots.'],
 ja:['コース作成','すべて','家族','ひとり','デート','伝統','翻訳済み','屋内','コース提案','旅程に追加','時間','滞在60分、間隔30分の目安です。移動・予約・休館を確認してください。','該当する時間枠がありません。'],
 es:['Crear ruta','Todos','Familia','En solitario','En pareja','Tradición','Traducidos','Interior','Sugerir ruta','Añadir al itinerario','horas','Visitas de 60 min con 30 min de margen. Confirma traslados, reservas y cierres.','Sin horarios compatibles.']
} as const;
export function course(events:CultureEvent[],lang:Locale,tr:TranslationMap,existing:Visit[],accept:(rows:Visit[])=>void){
 const c=labels[lang],box=el('details','course'),form=el('div','choices'),out=el('div','course-out');
 const day=el('input'),time=el('input'),area=el('select'),topic=el('select'),budget=el('select');
 day.type='date';day.min=day.value=seoulToday();time.type='time';time.value='10:00';
 function option(s:HTMLSelectElement,value:string,name:string){const o=el('option','',name);o.value=value;s.append(o);}
 option(area,'',messages[lang].district);
 for(const k of districts.keys())option(area,k,districtName(k,lang));
 for(let i=1;i<=7;i++)if(i!==6||lang!=='ko')option(topic,String(i-1),c[i]!);
 option(topic,'7',messages[lang].free);
 for(const n of [3,5,8])option(budget,String(n),n+' '+c[10]);
 for(const [node,title] of [[day,messages[lang].date],[time,'KST'],[area,messages[lang].district],[topic,c[0]],[budget,c[10]]] as const){
  node.setAttribute('aria-label',title);node.oninput=()=>out.replaceChildren();form.append(node);
 }
 const index=new Map(events.map(e=>[slug(e),e]));
 box.append(el('summary','',c[0]),el('p','',c[11]),form,button(c[8],()=>{
   out.replaceChildren();
   if(!day.value||!day.validity.valid||!time.value)return;
   const id=Number(topic.value),start=Math.max(minutes(time.value),day.value===seoulToday()?seoulMinute():0);
   const rows=plan(events.filter(e=>(!area.value||area.value===e.district)&&
     (id===7?e.free:id===6?/실내/.test(e.description||''):matchesTopic(e,id,tr))),day.value,start,Number(budget.value)*60,existing);
   if(!rows.length){out.textContent=c[12];return;}
   for(const v of rows){
     const e=index.get(v.id)!;
     out.append(el('p','',v.time+' · '+displayEvent(e,tr.get(v.id)).title+' · '+districtName(e.district,lang)));
   }
   out.append(button(c[9],()=>accept(rows),'primary'));
 },'generate'),out);
 return box;
}
