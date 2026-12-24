import {budget} from './budget.ts';
import {conflictText} from './journal.ts';
import {saveImage,costLabel} from './plan-export.ts';


import {retime,visitHistory,backupRows,pauseID,parseVisits,key,overlaps,sameVisit,suggest,fits,type Visit} from './visits.ts';
export {parseVisits,overlaps} from './visits.ts';
import {seoulMinute,visitRange,clock,minutes,hoursOn,hourLabels} from './hours.ts';
import {dateKey,seoulToday,type CultureEvent} from './events.ts';
import {messages,type Locale} from './i18n.ts';
import {displayEvent,type TranslationMap} from './translations.ts';
import {button,el,label} from './dom.ts';
import {calendarLinks,slug,pathFor} from './share.ts';
import {read,write,storageFailed} from './preferences.ts';
import {distance} from './distance.ts';

const copy={
 ko:['내 일정','일정에 추가','서울 시간 · 소요 시간은 분 단위 · 실제 운영 시간 확인','시간 중복','행사 기간을 확인하세요','삭제','공유 링크','인쇄 / PDF','공유 일정 가져오기','행사 정보 없음','방문 시간','일정은 최대 30개입니다','저장한 행사에서 일정을 추가하세요.'],
 en:['My itinerary','Add visit','Seoul time · Duration in minutes · Check opening hours','Time conflict','Check event dates','Remove','Share link','Print / PDF','Import shared visits','Event unavailable','Visit time','Limit of 30 visits','Add visits from saved events.'],
 ja:['旅程','予定を追加','ソウル時間・所要時間は分単位・営業時間要確認','時間が重複','開催期間を確認','削除','共有リンク','印刷 / PDF','共有予定を追加','情報なし','訪問時刻','上限30件','保存済みのイベントから追加できます。'],
 es:['Mi itinerario','Añadir visita','Hora de Seúl · Duración en minutos · Confirma el horario','Horario solapado','Revisa las fechas','Eliminar','Compartir enlace','Imprimir / PDF','Importar visitas','Evento no disponible','Hora de visita','Máximo 30 visitas','Añade visitas desde los eventos guardados.']
} as const;
export function itinerary(events:CultureEvent[],saved:Set<string>,lang:Locale,translations:TranslationMap,windowDates={from:seoulToday(),until:undefined as string|undefined},origin="",after=0,stay=60){
 const box=el('section','itinerary'), index=new Map(events.map(e=>[slug(e),e]));
 const [heading,add,hint,conflict,invalid,remove,share,print,load,missing,time,limit,empty]=copy[lang];
 const pause={ko:'식사·휴식',en:'Meal or break',ja:'食事・休憩',es:'Comida o descanso'}[lang];
 const [duration,memo,undo,sort,all,warning,again]={
   ko:['소요 시간(분)','개인 메모 · 링크에 미포함','실행 취소','시간순 정리','전체 일정 ICS','휴관 또는 운영 시간 외','추가 가능한 날짜가 없습니다'],
   en:['Minutes','Private note · excluded from links','Undo','Sort by time','All visits ICS','Closed or outside hours','No available dates'],
   ja:['所要時間（分）','個人メモ・共有対象外','元に戻す','時刻順','全予定 ICS','休館または時間外','追加できる日がありません'],
   es:['Minutos','Nota privada · no se comparte','Deshacer','Ordenar por hora','Todo en ICS','Cerrado o fuera de horario','Sin fechas disponibles']
 }[lang] as [string,string,string,string,string,string,string];

 let drag=-1;
 let visits=parseVisits(read(key));
 let snapshot=JSON.stringify(read(key));
 function persistVisits(){
   if(snapshot!==JSON.stringify(read(key))){alert(conflictText[lang]);return false;}
   if(!write(key,visits)){visits=parseVisits(read(key));alert(messages[lang].storage);draw();return false;}snapshot=JSON.stringify(visits);return true;
 }
 const locked=new Set<Visit>();
 let buffer=Number(read('hiken:buffer'));if(![0,5,10,15,30].includes(buffer))buffer=0;
 const stack=visitHistory(visits);
 const back=button(undo,()=>{visits=stack.undo();persist();},'undo');
 const forward=button({ko:'다시 실행',en:'Redo',ja:'やり直す',es:'Rehacer'}[lang],()=>{visits=stack.redo();persist();},'redo');
 function sync(){back.disabled=!stack.canUndo;forward.disabled=!stack.canRedo;}
 let shared:Visit[]=[];
 if(location.hash.startsWith('#plan=')){
  try{shared=parseVisits(JSON.parse(decodeURIComponent(location.hash.slice(6,12006)))).map(({id,date,time,duration})=>({id,date,time,duration}));}catch{/* Ignore invalid links. */}
 }
 function persist(){
   if(!persistVisits())return;draw();
   const profile=box.parentElement?.querySelector<HTMLDetailsElement>('.profile[open]');
   if(profile&&!profile.querySelector('.journal-edit'))profile.dispatchEvent(new Event('toggle'));
 }
 function reorder(from:number,to:number){
   if(from===to)return;
   const moved=retime(visits,from,to,index);
   if(!moved){alert(warning+' · '+conflict);return;}
   visits=moved;update();
 }
 function update(){stack.save(visits);persist();}
 function draw(){
  const today=seoulToday();
  box.replaceChildren(el('h2','',heading+' · '+visits.length),el('p','muted',hint));
  const placeholder=el('div');
  box.append(placeholder);
  void import('./course.ts').then(({course})=>{
    if(!placeholder.isConnected)return;
    const panel=course(events,lang,translations,visits,rows=>{
    if(visits.length+rows.length>30){alert(limit);return;}
    visits.push(...rows);update();
  },saved,origin,windowDates.from);
    placeholder.replaceWith(panel);
    if(box.hasAttribute('data-open-course')){box.removeAttribute('data-open-course');panel.open=true;panel.querySelector<HTMLDetailsElement>('.fine-tune')!.open=true;panel.scrollIntoView({block:'start'});}
  }).catch(()=>placeholder.append(button(messages[lang].retry,draw)));
  if(storageFailed)box.append(el('p','notice',messages[lang].storage));
  if(shared.length){
    const duplicates=shared.filter(v=>visits.some(a=>sameVisit(a,v))).length;
    const overlapsCount=shared.filter(v=>visits.some(a=>!sameVisit(a,v)&&overlaps(a,v))).length;
    const preview=el('details','preview-plan');preview.open=true;
    preview.append(el('summary','',load+' · '+shared.length));
    preview.append(el('p','', {ko:'중복 제외 · 시간 겹침',en:'Skipped duplicates · Time conflicts',ja:'重複除外・時間重複',es:'Duplicados omitidos · Conflictos'}[lang]+' — '+duplicates+' / '+overlapsCount));
    const selected=new Set<Visit>();
    for(const v of shared){
      const e=index.get(v.id);
      const toggle=el('input');toggle.type='checkbox';
      toggle.disabled=visits.some(a=>sameVisit(a,v))||(!e&&v.id!==pauseID)||v.date<seoulToday()||!!e&&(v.date>e.end||v.date<e.start||!fits(e,v));
      const clash=visits.some(a=>overlaps(a,v))||shared.some(a=>a!==v&&overlaps(a,v));
      toggle.checked=!toggle.disabled&&!clash;
      if(toggle.checked)selected.add(v);
      toggle.onchange=()=>toggle.checked?selected.add(v):selected.delete(v);
      const line=el('label','',v.date+' '+v.time+' · '+(e?displayEvent(e,translations.get(e.id)).title+' · '+costLabel([e],lang):v.id===pauseID?pause:missing)+(e&&!fits(e,v)?' · '+warning:'')+(clash?' · '+conflict:'')+(v.date<seoulToday()||e&&v.date>e.end?' · '+invalid:''));
      line.prepend(toggle);preview.append(line);
    }
    const accept=button(load,()=>{
      if(!selected.size)return;
      if([...selected].some(v=>visits.some(a=>overlaps(a,v))||[...selected].some(a=>overlaps(a,v)))&&!confirm(conflict))return;
      const next=[...visits,...shared.filter(v=>selected.has(v))];
      if(next.length>30){alert(limit);return;}
      visits=next;shared=[];history.replaceState(null,'',location.pathname+location.search);update();
    });
    accept.disabled=!selected.size;
    preview.onchange=()=>{accept.disabled=!selected.size;};
    preview.append(accept);box.append(preview);
  }
  const blocks:string[]=[];
  sync();box.append(back,forward);
  if(visits.length>1)box.append(button(sort,()=>{visits.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));update();}));
  visits.sort((a,b)=>a.date.localeCompare(b.date));
  if(visits.length){
    const place=el('div','pending-route');box.append(place);
    void import('./route-map.ts').then(({routeMap})=>{
      if(!place.isConnected)return;
      const route=routeMap(visits,index,lang,translations);place.replaceWith(route);
      if(box.hasAttribute('data-route')){route.open=true;box.removeAttribute('data-route');route.scrollIntoView({block:'center'});}
    }).catch(()=>place.append(button(messages[lang].retry,()=>location.reload())));
  }
  let day:HTMLDetailsElement;
  if(visits.length>1){
    const margin=el('select','walk-margin');
    for(const n of [0,5,10,15,30])margin.append(new Option(n+' min',String(n)));
    margin.value=String(buffer);margin.onchange=()=>{buffer=Number(margin.value);write('hiken:buffer',buffer);draw();};
    const name=el('label','',{ko:'이동 여유 시간 ',ja:'移動の余裕 ',en:'Travel buffer ',es:'Margen de traslado '}[lang]);name.append(margin);box.append(name);
  }
  if(visits.length)box.append(button({ko:'보기 / 편집',en:'View / edit',ja:'表示・編集',es:'Ver / editar'}[lang],()=>box.classList.toggle('reading'),'edit-plan'));
  visits.forEach((v,i)=>{
    if(visits[i-1]?.date!==v.date){
      day=el('details','plan-day');day.open=true;
      const summary=el('summary','',v.date+' · '+visits.filter(a=>a.date===v.date).length);
      if(v.date===seoulToday())summary.setAttribute('aria-current','date');
      const rows=visits.filter(a=>a.date===v.date&&a.id!==pauseID).map(a=>index.get(a.id));
      day.append(summary,el('p','',costLabel(rows,lang)),budget(v.date,rows,lang));box.append(day);
      const stops=visits.filter(s=>s.date===v.date&&index.has(s.id)).sort((a,b)=>a.time.localeCompare(b.time));
      const km=routeKm(stops,index);
      const pauses=visits.filter(s=>s.date===v.date&&s.id===pauseID);
      const total=stops.reduce((n,s)=>n+(s.duration??60),0);
      summary.append(' · '+total+({ko:'분',ja:'分',en:' min',es:' min'}[lang]));
      day.append(el('small','',time+' · '+total+' min'+(Number.isFinite(km)&&stops.length>1?' · '+km.toFixed(1)+' km ≈ '+Math.ceil(km*15)+' min 🚶':'')));
      if(stops.length>2&&!rows.includes(undefined)){
        const optimize=button({ko:'이동 거리 줄이기',ja:'移動距離を短縮',en:'Shorten route',es:'Acortar ruta'}[lang],()=>{
          const next=shorter(stops,index,pauses,locked,buffer);
          if(!next){alert({ko:'더 짧은 경로 없음',ja:'短縮候補なし',en:'No shorter option',es:'Sin ruta más corta'}[lang]);return;}
          if(confirm(km.toFixed(2)+' → '+routeKm(next,index).toFixed(2)+' km\n'+next.map(s=>s.time+' · '+displayEvent(index.get(s.id)!,translations.get(index.get(s.id)!.id)).title).join('\n'))){
            stops.forEach((s,n)=>{s.id=next[n]!.id;s.note=next[n]!.note;s.duration=next[n]!.duration;});visits.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));update();
          }
        },'shorten');
        day.append(optimize);
      }
    }
    const e=index.get(v.id), row=el('article','visit');
    const d=el('input');d.type='date';d.value=v.date;d.required=true;
    const h=el('input');h.type='time';h.value=v.time;h.required=true;
    d.onchange=()=>{if(dateKey(d.value)&&d.value.length===10){if(!visits.some(a=>a!==v&&sameVisit(a,{...v,date:d.value}))){
      const prefix='hiken:budget:',old=read(prefix+v.date),target=prefix+d.value;
      if(Array.isArray(old)&&!visits.some(a=>a!==v&&a.date===v.date)&&!read(target)&&confirm({ko:'새 날짜로 예산을 복사할까요? 기존 기록은 유지됩니다.',ja:'元の記録を残して予算をコピーしますか？',en:'Copy budget and keep original?',es:'¿Copiar el presupuesto y conservar el original?'}[lang])&&!read(target)&&!write(target,old))alert(messages[lang].storage);
      v.date=d.value;
    }update();}else d.value=v.date;};
    h.onchange=()=>{if(h.value.length===5){if(!visits.some(a=>a!==v&&sameVisit(a,{...v,time:h.value})))v.time=h.value;update();}else h.value=v.time;};
    row.append(el('strong','',e?displayEvent(e,translations.get(e.id)).title:v.id===pauseID?pause:missing),label(messages[lang].date,d),label(time,h));
    if(e&&visits.filter(a=>a.date===v.date&&index.has(a.id)).length>2){
      const lock=el('input');lock.type='checkbox';lock.checked=locked.has(v);
      lock.onchange=()=>{if(lock.checked)locked.add(v);else locked.delete(v);};
      const pin=label({ko:'경로 최적화 시 고정',ja:'経路短縮時に固定',en:'Lock when optimizing',es:'Fijar al optimizar'}[lang],lock);pin.firstElementChild!.className='';row.append(pin);
    }
    row.draggable=true;
    row.ondragstart=()=>{drag=i;};
    row.ondragover=ev=>ev.preventDefault();
    row.ondrop=ev=>{ev.preventDefault();if(drag>=0&&visits[drag]?.date===v.date){reorder(drag,i);}drag=-1;};
    row.ondragend=()=>{drag=-1;};
    const length=el('input');length.type='number';length.min='5';length.max='720';length.value=String(v.duration??60);
    length.onchange=()=>{if(length.validity.valid&&length.value){v.duration=Number(length.value);update();}else length.value=String(v.duration??60);};
    const note=el('input');note.placeholder=memo;note.maxLength=160;note.value=v.note||'';
    note.oninput=()=>{v.note=note.value;stack.save(visits,'note'+i);if(!persistVisits())return;sync();
      if(storageFailed&&!row.querySelector('.save-failed'))row.append(el('p','warning save-failed',messages[lang].storage));};
    note.onblur=()=>stack.end();
    const dl=el('label','',duration);dl.append(length);
    row.append(dl,el('strong','',visitRange(v.time,v.duration)),label(memo,note));
    if(e && !fits(e,v))row.append(el('small','warning',warning));
    if(e && hoursOn(e,v.date).booking)row.append(el('small','warning',hourLabels[lang].book));
    if(e && hoursOn(e,v.date).start===undefined)row.append(el('small','warning',{ko:'임시 시간 · 실제 시간 확인',en:'Tentative · check hours',ja:'仮の時刻・要確認',es:'Hora provisional · confirmar'}[lang]+' · '+(displayEvent(e,translations.get(e.id)).time||messages[lang].unknown)));
    if(e&&!saved.has(e.id))row.append(el('small','',{ko:'일정에만 포함',en:'Itinerary only',ja:'旅程のみ',es:'Solo itinerario'}[lang]));
    if(visits.some(a=>overlaps(v,a)))row.append(el('small','warning',conflict));
    if(e && (v.date<e.start||v.date>e.end))row.append(el('small','warning',invalid));
    for(const dir of [-1,1]){
      const j=i+dir;
      const move=button(dir<0?'↑':'↓',()=>{reorder(i,j);});
      move.setAttribute('aria-label',(dir<0?{ko:'위로',en:'Move up',ja:'上へ',es:'Subir'}:{ko:'아래로',en:'Move down',ja:'下へ',es:'Bajar'})[lang]);
      move.disabled=visits[j]?.date!==v.date;row.append(move);
    }
    if(e&&v.date<=today)row.append(button({ko:'방문 기록',en:'Record visit',ja:'訪問を記録',es:'Anotar visita'}[lang],()=>{
      box.parentElement?.querySelector('.profile')?.dispatchEvent(new CustomEvent('record-visit',{detail:v}));
    },'record-visit'));
    row.append(button(remove,()=>{visits.splice(i,1);update();},'remove-visit'));
    const prev=visits.filter(s=>s.date===v.date&&s.time<v.time&&index.has(s.id)).sort((a,b)=>b.time.localeCompare(a.time))[0];
    const previous=prev&&index.get(prev.id);
    if(e&&prev&&previous&&Number.isFinite(distance(e,previous))){
      const gap=freeGap(prev,v,visits.filter(p=>p.id===pauseID));
      const km=distance(e,previous),walk=Math.ceil(km*15)+buffer;
      if(gap>=walk+30&&visits.length<30&&v.date>=today){
        const start=minutes(prev.time)+(prev.duration??60)+walk;
        const rest={id:pauseID,date:v.date,time:clock(start),duration:30};
        if(start<1440&&(v.date>today||start>=seoulMinute())&&!visits.some(u=>overlaps(u,rest)))row.append(button('+ '+pause+' '+rest.time+' · 30 min',()=>{visits.splice(i,0,rest);update();},'gap-break'));
      }
      row.append(el('small',gap<walk?'warning':'',km.toFixed(1)+' km · '+{ko:'직선 기준 도보 추정',en:'Straight-line walk estimate',ja:'直線距離での徒歩目安',es:'A pie en línea recta'}[lang]+' ≈ '+(walk-buffer)+' + '+buffer+' min / '+gap+' min'+(gap<walk?' ⚠ −'+(walk-gap)+' min':'')));
    }
    const entry=v.id===pauseID?{id:pauseID,title:pause,place:'',start:v.date,end:v.date,category:'festival' as const,free:true,district:'',fee:'',audience:'',url:'',image:''}:e;
    if(entry && (!e||fits(e,v))){
      const links=calendarLinks(displayEvent(entry,translations.get(entry.id)),location.origin+(e?pathFor(e,lang)+(lang==='ko'?'?':'&')+new URLSearchParams({date:v.date,time:v.time,duration:String(v.duration||60)}):'/'),v);
      blocks.push(links.ics.split('BEGIN:VEVENT')[1]!.split('END:VEVENT')[0]!);
      const google=el('a','','Google Calendar ↗');google.href=links.google;google.target='_blank';google.rel='noopener noreferrer';
      row.append(google,button('Apple / ICS',()=>{
        const a=el('a');a.href=URL.createObjectURL(new Blob([links.ics],{type:'text/calendar'}));a.download='hiken.ics';a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),10000);
      }));
    }
    day.append(row);
  });
  if(visits.length){
    const url=()=>location.origin+'/?lang='+lang+'&saved=1#plan='+encodeURIComponent(JSON.stringify(visits.map(v=>({id:v.id,date:v.date,time:v.time,duration:v.duration}))));
    const copy=()=>prompt(share,url());
    box.append(el('small','',{ko:'링크에 메모·지출 제외',en:'Notes and expenses excluded',ja:'メモ・支出は共有されません',es:'Sin notas ni gastos'}[lang]),button('⧉ '+share,copy,'share-plan'));
    if(typeof navigator.share==='function')box.append(button(share,()=>navigator.share({url:url()}).catch(e=>{if(e.name!=='AbortError')copy();})));
    box.append(button(print,()=>window.print()));
  }
  else box.append(el('p','muted',empty));
  if(visits.length!==blocks.length)box.append(el('p','warning',{ko:'시간이나 행사 정보를 확인한 후 전체 일정을 내보낼 수 있습니다.',en:'Resolve invalid visits to export the full plan.',ja:'予定の内容を確認してから全件を書き出してください。',es:'Corrige las visitas antes de exportar el itinerario.'}[lang]));
  if(blocks.length && blocks.length===visits.length)box.append(button(all,()=>{
    const data=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Hiken//Plan//EN',...blocks.map(b=>'BEGIN:VEVENT'+b+'END:VEVENT'),'END:VCALENDAR',''].join('\r\n');
    const a=el('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/calendar'}));a.download='hiken-plan.ics';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  },'all-ics'));
  if(visits.length){
    const cost=costLabel(visits.filter(v=>v.id!==pauseID).map(v=>index.get(v.id)),lang);
    const exportLabel={ko:'이미지 저장',en:'Save image',ja:'画像を保存',es:'Guardar imagen'}[lang];
    box.append(el('p','',cost),button(exportLabel,()=>saveImage(heading,[...visits.map(v=>{
      const event=index.get(v.id);
      return v.date+' '+v.time+' · '+(event?displayEvent(event,translations.get(event.id)).title:v.id===pauseID?pause:missing);
    }),cost]),'save-image'));
    const backup=button({ko:'일정 백업',en:'Back up itinerary',es:'Descargar copia',ja:'旅程のバックアップ'}[lang],()=>{
      const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,visits})],{type:'application/json'}));a.download='hiken-plan.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    });
    box.append(backup);
  }
  const file=el('input');file.type='file';file.accept='.json';file.hidden=true;
  file.onchange=async()=>{
    const item=file.files?.[0];if(!item)return;
    try{
      if(item.size>50000)throw Error();
      const data:unknown=JSON.parse(await item.text());const rows=backupRows(data);
      shared=rows;draw();
    }catch{alert({ko:'백업 파일을 확인해 주세요.',en:'Check your backup file.',ja:'ファイルをご確認ください。',es:'Comprueba el archivo.'}[lang]);}
  };
  box.append(file,button({ko:'백업 불러오기',en:'Open backup',ja:'バックアップを開く',es:'Abrir copia'}[lang],()=>file.click()));

  const select=el('select');select.setAttribute('aria-label',heading);
  for(const e of events){
    if(!saved.has(e.id)||e.end<today)continue;
    const option=el('option','',displayEvent(e,translations.get(e.id)).title);option.value=slug(e);select.append(option);
  }
  if(select.length && visits.length<30)box.append(select,button(add,()=>{
    const e=index.get(select.value)!;
    const v=suggest(e,windowDates.from,visits,undefined,undefined,after,stay,windowDates.until);if(!v || (windowDates.until && v.date>windowDates.until)){alert(again);return;}
    if(v.date>windowDates.from&&e.start<=windowDates.from&&!confirm(add+' · '+v.date+' '+v.time+'?'))return;
    if(visits.some(row=>overlaps(row,v))&&!confirm(conflict))return;
    visits.push(v);update();
  },'add-visit'));
  if(visits.length<30)box.append(button('+ '+pause,()=>{
    const last=visits.at(-1);
    const date=last?.date||windowDates.from;
    let n=last?minutes(last.time)+(last.duration??60):720;
    if(date<today){alert(again);return;}
    if(date===today)n=Math.max(n,Math.ceil(seoulMinute()/15)*15);
    while(n<1440 && visits.some(v=>v.date===date&&v.id===pauseID&&v.time===clock(n)))n+=30;
    if(n>=1440){alert(again);return;}
    visits.push({id:pauseID,date,time:clock(n),duration:30});update();
  },'add-pause'));
  if(visits.length>=30)box.append(el('small','',limit));
 }
 draw();return box;
}

function routeKm(list:Visit[],index:Map<string,CultureEvent>){
 return list.slice(1).reduce((sum,row,i)=>sum+distance(index.get(list[i]!.id)!,index.get(row.id)!),0);
}
export function shorter(rows:Visit[],index:Map<string,CultureEvent>,pauses:Visit[]=[],locked=new Set<Visit>(),buffer=0){
 let best=routeKm(rows,index),choice:Visit[]|undefined;
 for(let i=1;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
   const list=rows.slice(),a=rows[i]!,b=rows[j]!;
   list[i]={...b,time:a.time};list[j]={...a,time:b.time};
   if(locked.has(a)||locked.has(b)||pauses.some(p=>list.some(v=>overlaps(v,p))))continue;
   const km=routeKm(list,index);
   if(hoursOn(index.get(a.id)!,a.date).start===undefined||hoursOn(index.get(b.id)!,b.date).start===undefined)continue;
   if(km>=best||!walkable(list,index,pauses,buffer)||!Number.isFinite(km)||list.some(v=>!fits(index.get(v.id)!,v)||list.some(u=>overlaps(u,v))))continue;
   best=km;choice=list;
 }
 return choice;
}

function freeGap(a:Visit,b:Visit,pauses:Visit[]){
 const start=minutes(a.time)+(a.duration??60),end=minutes(b.time);
 return end-start-pauses.reduce((n,p)=>n+(p.date===a.date?Math.max(0,Math.min(end,minutes(p.time)+(p.duration??60))-Math.max(start,minutes(p.time))):0),0);
}
export function walkable(rows:Visit[],index:Map<string,CultureEvent>,pauses:Visit[],buffer:number){
 return rows.every((b,j)=>{
   if(!j)return true;
   const a=rows[j-1]!;
   return freeGap(a,b,pauses)>=Math.ceil(distance(index.get(a.id)!,index.get(b.id)!)*15)+buffer;
 });
}
