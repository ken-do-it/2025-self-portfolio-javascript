import {seoulToday} from './events.ts';
import {selectVisit,slots,overlaps,parseVisits,suggest as suggestVisit,key as visitKey} from './visits.ts';
import {hoursOn,minutes,seoulMinute} from './hours.ts';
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
    day.type='date';day.max=event.end;time.type='time';
    day.setAttribute('aria-label',messages[locale].date);
    for(const control of [time,sessions])control.setAttribute('aria-label',add+' KST');
    const later={ko:'선택일에 60분 관람이 어려워 다음 가능일을 제안합니다.',en:'Showing the next available 60-minute visit.',ja:'次の60分枠を表示します。',es:'Se propone la siguiente visita de 60 minutos.'}[locale];
    const unavailable={ko:'관람 가능한 60분 시간을 선택하세요.',en:'Choose an available 60-minute slot.',ja:'60分の空き時間を選んでください。',es:'Elige una franja disponible de 60 minutos.'}[locale];
    const conflict={ko:'기존 일정과 겹칩니다. 추가할까요?',en:'Overlaps another visit. Add anyway?',ja:'他の予定と重なります。追加しますか？',es:'Se solapa con otra visita. ¿Añadir de todos modos?'}[locale];
    const value=()=>selectVisit(event,day.value,time.value);
    const btn=button('',()=>{
      const v=value();if(!v){refresh();return;}
      const current=parseVisits(read(visitKey));
      if(current.length>=30){btn.textContent=limit;return;}
      if(current.some(row=>overlaps(row,v))&&!confirm(conflict))return;
      if(!current.some(row=>row.date===v.date&&row.id===v.id&&row.time===v.time))write(visitKey,[...current,v]);
      paint();onChange();
    },'plan-detail');
    function paint(note=''){
      const v=value(),exists=v&&parseVisits(read(visitKey)).some(row=>row.date===v.date&&row.id===v.id&&row.time===v.time);
      btn.disabled=!v||!!exists;
      btn.textContent=storageFailed?messages[locale].storage:v?(exists?done:add)+' · '+v.date+' '+v.time:check;
      message.textContent=v?[note,hoursOn(event,v.date).start===undefined?check:''].filter(Boolean).join(' · '):unavailable;
      message.hidden=!message.textContent;
      dialog.dispatchEvent(new CustomEvent('visit-change',{detail:v||null}));
      if(v&&dialog.open){
        url.searchParams.set('date',v.date);url.searchParams.set('time',v.time);
        history.replaceState(history.state,'',url);
      }
    }
    function choose(date:string,preferred='',note=''){
      day.min=event.start>seoulToday()?event.start:seoulToday();day.value=date;
      const available=slots(event,date),fixed=hoursOn(event,date).start!==undefined&&hoursOn(event,date).end===undefined;
      sessions.replaceChildren(...available.map(v=>new Option(v.time,v.time)));
      sessions.hidden=!fixed;time.hidden=fixed;
      time.value=selectVisit(event,date,preferred)?.time||available[0]?.time||'';
      sessions.value=time.value;paint(note);
    }
    function refresh(){
      const requested=day.value||date;
      const next=suggestVisit(event,requested,[],undefined,undefined,after);
      choose(next?.date||requested,next?.date===requested?time.value||url.searchParams.get('time')||next.time:next?.time||'',next&&next.date!==requested?later:'');
    }
    day.onchange=()=>{if(day.value)choose(day.value);else paint();};
    time.onchange=()=>paint();sessions.onchange=()=>{time.value=sessions.value;paint();};
    message.setAttribute('role','status');
    panel.append(day,time,sessions,message,btn);dialog.querySelector('dl')!.before(panel);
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
