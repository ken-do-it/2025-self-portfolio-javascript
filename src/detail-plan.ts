import {seoulToday} from './events.ts';
import {slots,overlaps,parseVisits,suggest as suggestVisit,key as visitKey} from './visits.ts';
import {hoursOn,minutes,seoulMinute} from './hours.ts';
import {read,write,storageFailed} from './preferences.ts';
import {el,button} from './dom.ts';
import {messages,type Locale} from './i18n.ts';
import type {CultureEvent} from './events.ts';
export function attachPlan(dialog:HTMLDialogElement,event:CultureEvent,date:string,locale:Locale,onChange:()=>void){
  if(date){
    const [add,done,limit,check]={
      ko:['일정 추가','일정에 추가됨','일정 30개까지 가능','시간 확인'],
      en:['Add to plan','In your plan','Limit of 30 visits','Check time'],
      ja:['予定に追加','追加済み','上限30件','時間要確認'],
      es:['Añadir al plan','En tu plan','Máximo 30 visitas','Ver horario']
    }[locale] as [string,string,string,string];

    const target=dialog.querySelector('dl')!;
    const first=suggestVisit(event,date,[]);
    const later={ko:'선택일에 남은 60분 일정이 없습니다.',en:'No remaining 60-minute slot on the selected date.',ja:'選択日に60分の空きがありません。',es:'No quedan 60 minutos disponibles para la fecha elegida.'}[locale];
    if(!first||first.date!==date)target.before(el('p','visit-note',later));
    if(!first){const unavailable=button(check,()=>{},'plan-detail');unavailable.disabled=true;target.before(unavailable);return;}
    const options=slots(event,first.date);
    let v=first;
    date=v.date;
      const conflict={ko:'기존 일정과 겹칩니다. 추가할까요?',en:'Overlaps another visit. Add anyway?',ja:'他の予定と重なります。追加しますか？',es:'Se solapa con otra visita. ¿Añadir de todos modos?'}[locale];
      const btn=button('',()=>{
        if(date<seoulToday()||date===seoulToday()&&minutes(v.time)<seoulMinute()){btn.textContent=check;btn.disabled=true;return;}
        const current=parseVisits(read(visitKey));
        if(current.length>=30){btn.textContent=limit;return;}
        if(current.some(row=>overlaps(row,v))&&!confirm(conflict))return;
        if(!current.some(row=>row.date===date&&row.id===v.id&&row.time===v.time))write(visitKey,[...current,v]);
        btn.textContent=storageFailed?messages[locale].storage:done+' · '+date;
        btn.disabled=true;
        onChange();
      },'plan-detail');
      function paint(){
        const exists=parseVisits(read(visitKey)).some(row=>row.date===date&&row.id===v.id&&row.time===v.time);
        btn.disabled=exists;
        btn.textContent=(exists?done:add)+' · '+date+' '+v.time+(hoursOn(event,date).start===undefined?' · '+check:'');
      }
      if(options.length>1){
        const select=el('select');select.setAttribute('aria-label',add);
        for(const row of options)select.append(new Option(row.time,row.time));
        select.onchange=()=>{v=options[select.selectedIndex]!;paint();};
        target.before(select);
      }
      paint();target.before(btn);
  }
}
