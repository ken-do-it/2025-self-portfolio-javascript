import {seoulToday} from './events.ts';
import {selectVisit,slots,overlaps,parseVisits,suggest as suggestVisit,key as visitKey} from './visits.ts';
import {available as isOpenDay,hoursOn,minutes,seoulMinute} from './hours.ts';
import {read,write,storageFailed} from './preferences.ts';
import {el,button} from './dom.ts';
import {messages,type Locale} from './i18n.ts';
import type {CultureEvent} from './events.ts';
export function attachPlan(dialog:HTMLDialogElement,event:CultureEvent,date:string,locale:Locale,onChange:()=>void,after=0){
  if(date){
    const [add,done,limit,check]={
      ko:['일정 추가','일정에 추가됨','일정 30개까지 가능','시간 확인'],
      en:['Add to plan','In your plan','Limit of 30 visits','Check time'],
      ja:['予定に追加','追加済み','上限30件','時間要確認'],
      es:['Añadir al plan','En tu plan','Máximo 30 visitas','Ver horario']
    }[locale] as [string,string,string,string];

    const panel=el('div','visit-picker'),day=el('input'),time=el('input'),sessions=el('select'),message=el('small');
    const url=new URL(location.href);
    const length=el('select','stay-length');
    for(const n of [30,60,90,120])length.append(new Option(n+({ko:'분',ja:'分',en:' min',es:' min'}[locale]),String(n)));
    length.setAttribute('aria-label',{ko:'관람 예정 시간',ja:'滞在時間',en:'Visit length',es:'Duración'}[locale]);
    length.value=['30','60','90','120'].includes(url.searchParams.get('duration')||'')?url.searchParams.get('duration')!:'60';
    const duration=()=>Number(length.value);
    day.type='date';day.max=event.end;time.type='time';
    day.setAttribute('aria-label',messages[locale].date);
    for(const control of [time,sessions])control.setAttribute('aria-label',add+' KST');
    const later={ko:'선택일에 60분 관람이 어려워 다음 가능일을 제안합니다.',en:'Showing the next available 60-minute visit.',ja:'次の60分枠を表示します。',es:'Se propone la siguiente visita de 60 minutos.'}[locale];
    const unavailable={ko:'관람 가능한 60분 시간을 선택하세요.',en:'Choose an available 60-minute slot.',ja:'60分の空き時間を選んでください。',es:'Elige una franja disponible de 60 minutos.'}[locale];
    const conflict={ko:'기존 일정과 겹칩니다. 추가할까요?',en:'Overlaps another visit. Add anyway?',ja:'他の予定と重なります。追加しますか？',es:'Se solapa con otra visita. ¿Añadir de todos modos?'}[locale];
    const value=()=>selectVisit(event,day.value,time.value,undefined,undefined,duration());
    const btn=button('',()=>{
      const v=value();if(!v){refresh();return;}
      const current=parseVisits(read(visitKey));
      if(current.length>=30){btn.textContent=limit;return;}
      if(current.some(row=>overlaps(row,v))&&!confirm(conflict))return;
      if(!current.some(row=>row.date===v.date&&row.id===v.id&&row.time===v.time))write(visitKey,[...current,v]);
      paint();onChange();
    },'plan-detail');
    function fixedTime(){
      const h=hoursOn(event,day.value);
      return h.start!==undefined&&h.end===undefined&&!slots(event,day.value,undefined,undefined,30).length;
    }
    function paint(note=''){
      const v=value(),exists=v&&parseVisits(read(visitKey)).some(row=>row.date===v.date&&row.id===v.id&&row.time===v.time);
      btn.disabled=!v||!!exists;
      btn.textContent=storageFailed?messages[locale].storage:v?(exists?done:add)+' · '+v.date+' '+v.time:check;
      message.textContent=v?[note,hoursOn(event,v.date).start===undefined?check:''].filter(Boolean).join(' · '):unavailable;
      const unknown=isOpenDay(event,day.value)&&hoursOn(event,day.value).start===undefined;
      const none=!v&&!slots(event,day.value,undefined,undefined,duration()).length;
      if(none&&!unknown){
        message.textContent={ko:'선택한 날짜에 남은 관람 시간이 없습니다.',en:'No remaining slot on this date.',ja:'この日の空き時間はありません。',es:'No quedan horarios para esta fecha.'}[locale];
      }else if(unknown){
        message.textContent={ko:'공식 일정을 확인하고 시간을 직접 입력하세요. 임시 일정으로 저장됩니다.',en:'Check the official hours. Enter a tentative time manually.',ja:'公式情報を確認し、仮の時刻を入力してください。',es:'Consulta el horario oficial e indica una hora provisional.'}[locale];
      }else message.textContent=message.textContent.replace('60',length.value);
      sessions.hidden=!sessions.options.length||time.hidden===false;
      if(!v&&!unknown&&none)time.hidden=true;
      btn.hidden=none&&!unknown;
      length.hidden=none&&!unknown&&fixedTime();
      message.hidden=!message.textContent;
      dialog.dispatchEvent(new CustomEvent('visit-change',{detail:v||null}));
      if(!v&&dialog.open){for(const k of ['time','duration'])url.searchParams.delete(k);if(day.value)url.searchParams.set('date',day.value);history.replaceState(history.state,'',url);}
      if(v&&dialog.open){
        url.searchParams.set('duration',length.value);url.searchParams.set('date',v.date);url.searchParams.set('time',v.time);
        history.replaceState(history.state,'',url);
      }
    }
    function choose(date:string,preferred='',note=''){
      day.min=event.start>seoulToday()?event.start:seoulToday();day.value=date;
      const available=slots(event,date,undefined,undefined,duration()),fixed=hoursOn(event,date).start!==undefined&&hoursOn(event,date).end===undefined;
      sessions.replaceChildren(...available.map(v=>new Option(v.time,v.time)));
      sessions.hidden=!fixed;time.hidden=fixed;
      time.value=(preferred?selectVisit(event,date,preferred,undefined,undefined,duration())?.time:undefined)||available[0]?.time||'';
      sessions.value=time.value;paint(note);
    }
    function refresh(){
      const requested=day.value||date;
      if(isOpenDay(event,requested)&&hoursOn(event,requested).start===undefined){choose(requested,time.value||url.searchParams.get('time')||'');return;}
      const next=suggestVisit(event,requested,[],undefined,undefined,after,duration());
      choose(next?.date||requested,next?.date===requested?time.value||url.searchParams.get('time')||next.time:next?.time||'',next&&next.date!==requested?later:'');
    }
    day.onchange=()=>{if(day.value)choose(day.value);else {time.value='';paint();}};
    time.onchange=()=>paint();sessions.onchange=()=>{time.value=sessions.value;paint();};
    message.setAttribute('role','status');
    length.onchange=()=>choose(day.value,time.value);panel.append(day,time,sessions,length,message,btn);dialog.querySelector('dl')!.before(panel);
    refresh();
    let previous=seoulToday();
    function tick(){
      if(!dialog.open||document.hidden)return;
      if(previous!==seoulToday()||day.value===previous&&time.value&&minutes(time.value)<seoulMinute())refresh();
      previous=seoulToday();
    }
    const timer=setInterval(tick,30000);
    document.addEventListener('visibilitychange',tick);
    dialog.addEventListener('close',()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);},{once:true});
  }
}
