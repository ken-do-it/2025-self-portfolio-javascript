import {dateKey,seoulToday,type CultureEvent} from './events.ts';
import {messages,type Locale} from './i18n.ts';
import {displayEvent,type TranslationMap} from './translations.ts';
import {button,el,label} from './dom.ts';
import {calendarLinks,slug,pathFor} from './share.ts';
import {read,write,storageFailed} from './preferences.ts';
import {distance} from './distance.ts';

type Visit={id:string;date:string;time:string};
const key='hiken:visits';
export function parseVisits(data:unknown):Visit[]{
 if(!Array.isArray(data))return [];
 const result:Visit[]=[];
 for(const row of data.slice(0,30)){
   if(!row || typeof row.id!=='string'|| !/^[a-f0-9]{16}$/.test(row.id)||typeof row.date!=='string'||!row.date||
      dateKey(row.date)!==row.date || typeof row.time!=='string'||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(row.time))continue;
   if(!result.some(v=>v.id===row.id))result.push({id:row.id,date:row.date,time:row.time});
 }
 return result;
}
export function overlaps(a:Visit,b:Visit){
 const ms=(v:Visit)=>Date.parse(v.date+'T'+v.time+':00+09:00');
 return a!==b && Math.abs(ms(a)-ms(b))<3600000;
}
const copy={
 ko:['내 일정','일정에 추가','서울 시간 · 방문당 1시간 가정 · 실제 운영 시간 확인','시간 중복','행사 기간을 확인하세요','삭제','공유 링크','인쇄 / PDF','공유 일정 가져오기','행사 정보 없음','방문 시간','일정은 최대 30개입니다','저장한 행사에서 일정을 추가하세요.'],
 en:['My itinerary','Add visit','Seoul time · 1 hour per visit · Check opening hours','Time conflict','Check event dates','Remove','Share link','Print / PDF','Import shared visits','Event unavailable','Visit time','Limit of 30 visits','Add visits from saved events.'],
 ja:['旅程','予定を追加','ソウル時間・1件1時間の目安・営業時間要確認','時間が重複','開催期間を確認','削除','共有リンク','印刷 / PDF','共有予定を追加','情報なし','訪問時刻','上限30件','保存済みのイベントから追加できます。'],
 es:['Mi itinerario','Añadir visita','Hora de Seúl · 1 h por visita · Confirma el horario','Horario solapado','Revisa las fechas','Eliminar','Compartir enlace','Imprimir / PDF','Importar visitas','Evento no disponible','Hora de visita','Máximo 30 visitas','Añade visitas desde los eventos guardados.']
} as const;
export function itinerary(events:CultureEvent[],saved:Set<string>,lang:Locale,translations:TranslationMap){
 const box=el('section','itinerary'), index=new Map(events.map(e=>[slug(e),e]));
 const [heading,add,hint,conflict,invalid,remove,share,print,load,missing,time,limit,empty]=copy[lang];
 let visits=parseVisits(read(key));
 let shared:Visit[]=[];
 if(location.hash.startsWith('#plan=')){
  try{shared=parseVisits(JSON.parse(decodeURIComponent(location.hash.slice(6,6006))));}catch{/* Ignore invalid links. */}
 }
 function update(){write(key,visits);draw();}
 function draw(){
  box.replaceChildren(el('h2','',heading+' · '+visits.length),el('p','muted',hint));
  if(storageFailed)box.append(el('p','notice',messages[lang].storage));
  if(shared.length){
    const preview=el('details');preview.open=true;
    preview.append(el('summary','',load+' · '+shared.length));
    for(const v of shared){
      const e=index.get(v.id);
      preview.append(el('p','',v.date+' '+v.time+' · '+(e?displayEvent(e,translations.get(e.id)).title:missing)));
    }
    preview.append(button(load,()=>{
      const next=[...visits,...shared.filter(v=>!visits.some(a=>a.id===v.id))];
      if(next.length>30){alert(limit);return;}
      visits=next;shared=[];history.replaceState(null,'',location.pathname+location.search);update();
    }));box.append(preview);
  }
  visits.forEach((v,i)=>{
    const e=index.get(v.id), row=el('article','visit');
    const d=el('input');d.type='date';d.value=v.date;d.required=true;
    const h=el('input');h.type='time';h.value=v.time;h.required=true;
    d.onchange=()=>{if(dateKey(d.value)&&d.value.length===10){v.date=d.value;update();}else d.value=v.date;};
    h.onchange=()=>{if(h.value.length===5){v.time=h.value;update();}else h.value=v.time;};
    row.append(el('strong','',e?displayEvent(e,translations.get(e.id)).title:missing),label(messages[lang].date,d),label(time,h));
    if(visits.some(a=>overlaps(v,a)))row.append(el('small','warning',conflict));
    if(e && (v.date<e.start||v.date>e.end))row.append(el('small','warning',invalid));
    for(const dir of [-1,1]){
      const j=i+dir;
      const move=button(dir<0?'↑':'↓',()=>{visits.splice(i,1);visits.splice(j,0,v);update();});
      move.setAttribute('aria-label',(dir<0?{ko:'위로',en:'Move up',ja:'上へ',es:'Subir'}:{ko:'아래로',en:'Move down',ja:'下へ',es:'Bajar'})[lang]);
      move.disabled=!visits[j];row.append(move);
    }
    row.append(button(remove,()=>{visits.splice(i,1);update();},'remove-visit'));
    const previous=index.get(visits[i-1]?.id||'');
    if(e && previous && Number.isFinite(distance(e,previous)))row.append(el('small','',distance(e,previous).toFixed(1)+' km'));
    if(e && v.date>=e.start && v.date<=e.end){
      const links=calendarLinks(displayEvent(e,translations.get(e.id)),location.origin+pathFor(e,lang),v);
      const google=el('a','','Google Calendar ↗');google.href=links.google;google.target='_blank';google.rel='noopener noreferrer';
      row.append(google,button('Apple / ICS',()=>{
        const a=el('a');a.href=URL.createObjectURL(new Blob([links.ics],{type:'text/calendar'}));a.download='hiken.ics';a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),10000);
      }));
    }
    box.append(row);
  });
  if(visits.length)box.append(button(share,()=>prompt(share,location.origin+'/?lang='+lang+'&saved=1#plan='+encodeURIComponent(JSON.stringify(visits)))),button(print,()=>window.print()));
  else box.append(el('p','muted',empty));
  if(visits.length){
    const backup=button({ko:'일정 백업',en:'Back up itinerary',es:'Descargar copia',ja:'旅程のバックアップ'}[lang],()=>{
      const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(visits)],{type:'application/json'}));a.download='hiken-plan.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    });
    box.append(backup);
  }
  const file=el('input');file.type='file';file.accept='.json';file.hidden=true;
  file.onchange=async()=>{
    const item=file.files?.[0];if(!item)return;
    try{
      if(item.size>12000)throw Error();
      const rows=parseVisits(JSON.parse(await item.text()));
      if(!rows.length)throw Error();
      shared=rows;draw();
    }catch{alert({ko:'백업 파일을 확인해 주세요.',en:'Check your backup file.',ja:'ファイルをご確認ください。',es:'Comprueba el archivo.'}[lang]);}
  };
  box.append(file,button({ko:'백업 불러오기',en:'Open backup',ja:'バックアップを開く',es:'Abrir copia'}[lang],()=>file.click()));
  const today=seoulToday();
  const select=el('select');select.setAttribute('aria-label',heading);
  for(const e of events){
    if(!saved.has(e.id)||e.end<today||visits.some(v=>v.id===slug(e)))continue;
    const option=el('option','',displayEvent(e,translations.get(e.id)).title);option.value=slug(e);select.append(option);
  }
  if(select.length && visits.length<30)box.append(select,button(add,()=>{
    const e=index.get(select.value)!;
    visits.push({id:select.value,date:e.start>seoulToday()?e.start:seoulToday(),time:'10:00'});update();
  },'add-visit'));
  if(visits.length>=30)box.append(el('small','',limit));
 }
 draw();return box;
}
