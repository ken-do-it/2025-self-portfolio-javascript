import {setting} from './intent.ts';
import {costLabel} from './plan-export.ts';
import {hourLabels} from './hours.ts';
import {hoursOn,minutes,seoulMinute} from './hours.ts';
import {seoulToday,type CultureEvent} from './events.ts';
import {pauseID,type Visit} from './visits.ts';
import {slug} from './share.ts';
import {el,button} from './dom.ts';
import {messages,type Locale} from './i18n.ts';
import {displayEvent,type TranslationMap} from './translations.ts';
import {districtName,districts} from './districts.ts';
import {matchesTopic} from './discovery.ts';

import {entries} from './journal.ts';
import {read} from './preferences.ts';
import {distance} from './distance.ts';
import {fits} from './visits.ts';
import {clock} from './hours.ts';
import {affordable,alternatives,onlineOnly,venueKey} from './planner.ts';
export {alternatives,plan} from './planner.ts';
const labels={
 ko:['문화 코스 만들기','전체','가족','혼자','데이트','전통문화','번역 완료','실내 추정','코스 제안','일정에 추가','시간','조건에 맞는 시간 정보가 부족합니다.'],
 en:['Plan a route','All','Family','Solo','Date','Tradition','Translated','Indoor','Suggest route','Add to itinerary','hours','No matching time slots.'],
 ja:['コース作成','すべて','家族','ひとり','デート','伝統','翻訳済み','屋内','コース提案','旅程に追加','時間','該当する時間枠がありません。'],
 es:['Crear ruta','Todos','Familia','En solitario','En pareja','Tradición','Traducidos','Interior','Sugerir ruta','Añadir al itinerario','horas','Sin horarios compatibles.']
} as const;
export function course(events:CultureEvent[],lang:Locale,tr:TranslationMap,existing:Visit[],accept:(rows:Visit[])=>void,saved=new Set<string>(),origin='',from=seoulToday()){
 const c=labels[lang],box=el('details','course'),form=el('div','choices'),out=el('div','course-out');
 const day=el('input'),time=el('input'),area=el('select'),topic=el('select'),budget=el('select');
 day.type='date';day.min=seoulToday();day.value=from<day.min?day.min:from;time.type='time';time.value='10:00';
 function option(s:HTMLSelectElement,value:string,name:string){const o=el('option','',name);o.value=value;s.append(o);}
 const [stay,gap,only,advice]={
   ko:['관람(분)','이동·휴식(분)','저장한 행사만','이동·휴식은 예상 시간입니다. 예약 및 휴관 여부를 확인하세요.'],
   en:['Visit (min)','Travel & rest (min)','Saved only','Allow time for travel and rest. Check bookings and closures.'],
   ja:['滞在（分）','移動・休憩（分）','保存済みのみ','移動・休憩は目安です。予約や休館日をご確認ください。'],
   es:['Visita (min)','Viaje y pausa (min)','Solo guardados','Los tiempos son estimados. Comprueba reservas y cierres.']
 }[lang] as [string,string,string,string];
 const duration=el('select'),buffer=el('select'),onlySaved=el('input');
 onlySaved.type='checkbox';
 for(const n of [15,30,45,60,90,120])option(duration,String(n),String(n));
 for(const n of [10,20,30,45,60,90])option(buffer,String(n),String(n));
 duration.value='60';buffer.value='30';
 const departure={ko:'출발 지역',en:'Starting district',ja:'出発エリア',es:'Zona de salida'}[lang];
 option(area,'',departure);
 for(const k of districts.keys())option(area,k,districtName(k,lang));
 area.value=origin;
 for(let i=1;i<=7;i++)if(i!==6||lang!=='ko')option(topic,String(i-1),c[i]!);
 option(topic,'7',messages[lang].free);
 for(const n of [2,3,4,5,8])option(budget,String(n),n+' '+c[10]);
 budget.value='3';
 const [advanced,omit,meal,rest]={
  ko:['세부 조건','예약 필수 제외','첫 관람 후 45분 휴식','식사·휴식'],
  en:['More options','Exclude booking required','45 min break after first visit','Meal or break'],
  ja:['詳細条件','要予約を除く','最初の見学後に45分休憩','食事・休憩'],
  es:['Más opciones','Excluir reservas obligatorias','Pausa de 45 min tras la primera visita','Comida o descanso']
 }[lang] as [string,string,string,string];
 const more=el('details','fine-tune'),advancedForm=el('div','choices');
 more.append(el('summary','',advanced),advancedForm);
 const skip=el('input'),pause=el('input');skip.type=pause.type='checkbox';
 for(const [node,title] of [[day,messages[lang].date],[time,'KST'],[area,departure],[topic,{ko:'관심사',en:'Interest',ja:'関心',es:'Interés'}[lang]],[budget,c[10]]] as const){
  node.setAttribute('aria-label',title);node.oninput=()=>out.replaceChildren();(node===area?advancedForm:form).append(node);
 }
 const index=new Map(events.map(e=>[slug(e),e]));
 for(const [title,control] of [[stay,duration],[gap,buffer],[only,onlySaved],[omit,skip],[meal,pause]] as const){
   const field=el('label','course-option',title);
   control.oninput=()=>out.replaceChildren();field.append(control);advancedForm.append(field);
 }
 const [near,cheap,mix,slow,mine,exclude,swap,travel]=({
  ko:['가까운 곳','무료 우선','다양한 장르','여유롭게','저장 우선','방문한 행사 제외','교체','이동·대기'],
  en:['Nearby','Free first','Variety','Relaxed','Saved first','Skip visited','Swap','Travel & wait'],
  ja:['近距離','無料優先','多ジャンル','ゆったり','保存優先','訪問済みを除外','入替','移動・待機'],
  es:['Cerca','Gratis primero','Variedad','Sin prisa','Favoritos','Excluir visitados','Cambiar','Traslado y espera']} as const)[lang];
 const style=el('select','route-style'),excludePast=el('input'),toggle=el('label');
 for(const [i,label] of [near,cheap,mix,slow,mine].entries())option(style,['near','free','mix','slow','saved'][i]!,label);
 const [taste,fresh,places,genres,fallback]=({
 ko:['취향 맞춤','새로운 발견','장소','장르','저장된 행사가 없어 가까운 곳을 제안합니다.'],
 en:['For you','New to you','Venues','Genres','No saved events. Showing nearby ideas.'],
 ja:['好みに合わせる','新しい発見','会場','ジャンル','保存がないため近い場所を表示します。'],
 es:['Para ti','Descubrir','Lugares','Géneros','Sin favoritos. Se muestran opciones cercanas.']} as const)[lang];
 option(style,'taste',taste);option(style,'new',fresh);
 style.setAttribute('aria-label',c[0]);excludePast.type='checkbox';toggle.append(excludePast,exclude);
 style.onchange=excludePast.onchange=()=>out.replaceChildren();
 const [money,foot,lock,renew,warning]=({ko:['최대 예산','도보 중심','고정','나머지 교체','이동 시간 확인'],en:['Budget','Walking','Keep','Replace others','Check travel time'],ja:['予算上限','徒歩中心','固定','他を変更','移動時間を確認'],es:['Presupuesto','A pie','Fijar','Cambiar resto','Revisa el traslado']} as const)[lang];
 const amount=el('input'),walk=el('input'),footLabel=el('label');
 amount.type='number';amount.min='0';amount.placeholder=money+' (KRW)';amount.setAttribute('aria-label',amount.placeholder);
 walk.type='checkbox';footLabel.append(walk,foot);
 amount.oninput=walk.onchange=()=>out.replaceChildren();
 const period=el('select','course-period'),party=el('select','course-party');
 const [when,people,move,share]=({
   ko:['시간대|오전|오후|저녁','동행|가족|데이트|혼자|친구','앞으로 이동','코스 공유'],
   en:['Time|Morning|Afternoon|Evening','Group|Family|Couple|Solo|Friends','Move earlier','Share route'],
   ja:['時間帯|午前|午後|夜','同行者|家族|デート|一人|友人','前に移動','コースを共有'],
   es:['Horario|Mañana|Tarde|Noche','Grupo|Familia|Pareja|Solo|Amigos','Adelantar','Compartir ruta']
 } as const)[lang];
 for(const [control,text] of [[period,when],[party,people]] as const){
   const names=text.split('|');control.setAttribute('aria-label',names[0]!);
   names.forEach((name,i)=>option(control,String(i),name));
 }
 period.onchange=()=>{time.value=['10:00','09:00','13:00','18:00'][period.selectedIndex]!;out.replaceChildren();};
 time.addEventListener('input',()=>period.selectedIndex=0);
 party.onchange=()=>out.replaceChildren();
 form.append(style,toggle,amount,footLabel,period,party);
 const [endLabel,undo,modeLabel]=({ko:['종료 시각','변경 취소','추천 기준'],en:['Finish by','Undo edit','Sort routes'],ja:['終了時刻','元に戻す','おすすめ条件'],es:['Finalizar antes de','Deshacer','Prioridad']} as const)[lang];
 const finish=el('input','finish-by');finish.type='time';finish.oninput=()=>out.replaceChildren();
 const restLength=el('select','rest-length');
 for(const n of [15,30,45,60,90])option(restLength,String(n),n+' min');
 restLength.value='45';restLength.onchange=()=>out.replaceChildren();
 pause.parentElement!.firstChild!.textContent=rest;
 pause.parentElement!.after(restLength);
 advancedForm.append(finish);
 for(const [node,text] of [[day,messages[lang].date],[time,'KST'],[area,departure],[topic,{ko:'관심사',en:'Interest',ja:'関心',es:'Interés'}[lang]],[budget,c[10]],[style,modeLabel],[period,when.split('|')[0]!],[party,people.split('|')[0]!],[amount,money+' (KRW)'],[finish,endLabel],[restLength,rest]] as const){
   const wrapper=el('label','course-field',text);
   node.before(wrapper);wrapper.append(node);
 }
 box.append(el('summary','',c[0]),form,more,el('p','muted',advice),button(c[8],()=>{
   out.replaceChildren();
   if(!day.value||!day.validity.valid||!time.value)return;
   const id=Number(topic.value),start=Math.max(minutes(time.value),day.value===seoulToday()?Math.ceil(seoulMinute()/15)*15:0);
   const journal=entries(read('hiken:journal'));
   const visited=new Set(journal.filter(r=>r.date).map(r=>r.id));
   const candidates=events.filter(e=>(!excludePast.checked||!visited.has(slug(e)))&&(!onlySaved.checked||saved.has(e.id))&&(!skip.checked||!hoursOn(e,day.value).booking)&&
     (id===7?e.free:id===6?setting(e)==='inside':matchesTopic(e,id,tr)));
   const mode=style.value==='saved'&&!saved.size?'near':style.value;
   const ratings=new Map(journal.slice().reverse().filter(r=>r.stars).map(r=>[r.id,r.stars]));
   if(style.value!==mode)out.append(el('p','muted',fallback));
   const affinity=new Map<string,number>();
   const themes=[[],['exhibition','festival'],['performance','exhibition'],['exhibition'],['performance','festival']][party.selectedIndex]!;

   for(const row of journal)if(row.stars)for(const k of [row.category,row.district]){
      if(k)affinity.set(k,Math.max(-60,Math.min(60,(affinity.get(k)||0)+12*(row.stars-3))));
   }
   if(!amount.validity.valid){amount.reportValidity();return;}
   const cap=amount.value===''?undefined:Number(amount.value);
   const span=Math.min(Number(budget.value)*60,(finish.value?minutes(finish.value):1440)-start);
   if(span<Number(duration.value)){out.textContent=endLabel+' · '+c[11];return;}
   const plans=alternatives(candidates,day.value,start,span,existing,Number(duration.value),Math.max(Number(buffer.value),style.value==='slow'?60:0),area.value,pause.checked?Number(restLength.value):0,{mode,saved,ratings,visited,cap,affinity,themes,walk:walk.checked});
   if(!plans.length){out.textContent=c[11];return;}
   for(const [i,{rows}] of plans.entries()){
     const panel=el('section','course-card');
     const fixed=new Set<Visit>();
     const history:string[][]=[];
     function remember(){history.push(rows.map(row=>row.id));if(history.length>10)history.shift();}
     function paint(){
     panel.replaceChildren();
     const stops=rows.filter(v=>v.id!==pauseID);
     const chosen=stops.map(v=>index.get(v.id)!);
     panel.append(el('small','route-reason',[places+' '+new Set(chosen.map(venueKey)).size,genres+' '+new Set(chosen.map(e=>e.category)).size,messages[lang].free+' '+chosen.filter(e=>e.free).length,messages[lang].saved+' '+chosen.filter(e=>saved.has(e.id)).length].join(' · ')));
     const km=stops.slice(1).reduce((sum,v,k)=>sum+distance(index.get(stops[k]!.id)!,index.get(v.id)!),0);
     const first=rows[0]!,last=rows.at(-1)!,end=minutes(last.time)+last.duration!;
     const waiting=end-minutes(first.time)-rows.reduce((sum,v)=>sum+v.duration!,0);
     panel.append(el('strong','',(mode===style.value?style.selectedOptions[0]!.text:near)+' · '+first.time+'–'+clock(end)+' · '+(end-minutes(first.time))+' min'));
     panel.append(el('p','',travel+' '+waiting+' min · '+rest+' '+(rows.length-stops.length)*Number(restLength.value)+' min'));
     if(chosen.some((e,i)=>i>0&&distance(chosen[i-1]!,e)*15>Number(buffer.value)))panel.append(el('p','warning',warning));
     panel.append(el('h3','',String.fromCharCode(65+i)+' · '+km.toFixed(1)+' km'));
     for(const v of rows){
       const e=index.get(v.id);
       panel.append(el('p','',v.time+' · '+(e?displayEvent(e,tr.get(v.id)).title+' · '+districtName(e.district,lang)+(hoursOn(e,v.date).booking?' · '+hourLabels[lang].book:''):rest)));
     }
     panel.append(el('strong','',costLabel(rows.filter(v=>v.id!==pauseID).map(v=>index.get(v.id)),lang)),button(c[9],()=>{
       if(rows.some(v=>v.date<seoulToday()||v.date===seoulToday()&&minutes(v.time)<seoulMinute())){out.textContent=c[11];return;}
       accept(rows);
     },'primary'));
     if(history.length)panel.append(button(undo,()=>{
       const ids=history.pop()!;rows.forEach((v,j)=>v.id=ids[j]!);fixed.clear();paint();
     },'undo-route'));
     const replace:(()=>void)[]=[];
     for(const [k,v] of stops.entries()){
       const keep=button(v.time+' · '+lock,()=>{if(fixed.has(v))fixed.delete(v);else fixed.add(v);paint();},'lock-stop');
       keep.setAttribute('aria-pressed',String(fixed.has(v)));panel.append(keep);
       if(fixed.has(v))continue;
       const prev=stops[k-1];
       if(prev&&!fixed.has(prev)){
         const order=chosen.slice();
         [order[k-1],order[k]]=[order[k]!,order[k-1]!];
         const ok=(!area.value||order[0]!.district===area.value)&&order.every((event,n)=>
           fits(event,stops[n]!)&&(!n||distance(event,order[n-1]!)<=Math.min(5,walk.checked?Number(buffer.value)/15:5)));
         if(ok)panel.append(button(v.time+' ↑ '+move,()=>{remember();[prev.id,v.id]=[v.id,prev.id];paint();},'move-stop'));
       }
       const swapWith=()=>{
       const swaps=candidates.filter(e=>e.latitude!==undefined&&e.longitude!==undefined&&!onlineOnly(e)&&
        (!area.value||k>0||e.district===area.value)&&!stops.some(s=>s.id===slug(e))&&!existing.some(s=>s.date===v.date&&s.id===slug(e))&&
        hoursOn(e,v.date).start!==undefined&&fits(e,v)&&[stops[k-1],stops[k+1]].every(n=>!n||distance(e,index.get(n.id)!)<=Math.min(5,walk.checked?Number(buffer.value)/15:5))&&affordable(stops.map(s=>s===v?e:index.get(s.id)!),cap));
       return swaps[0];
       };
       if(swapWith()){
         const run=()=>{const item=swapWith();if(item)v.id=slug(item);};
         replace.push(run);
         panel.append(button(v.time+' · '+swap,()=>{remember();run();paint();},'swap-stop'));
       }
     }
     panel.append(button(share,()=>prompt(share,location.origin+'/?lang='+lang+'&saved=1#plan='+encodeURIComponent(JSON.stringify(rows.map(({id,date,time,duration})=>({id,date,time,duration}))))),'share-course'));
     if(replace.length)panel.append(button(renew,()=>{remember();replace.forEach(run=>run());paint();},'renew-course'));
     }
     paint();out.append(panel);
   }
 },'generate'),out);
 return box;
}
