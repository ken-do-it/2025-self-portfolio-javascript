import {overlaps,parseVisits,suggest as suggestVisit,key as visitKey} from './visits.ts';
import {hoursOn} from './hours.ts';
import {read,write,storageFailed} from './preferences.ts';
import {button} from './dom.ts';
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
    const visits=parseVisits(read(visitKey)),v=suggestVisit(event,date,[]);
    if(v){
      const existing=visits.find(row=>row.date===date&&row.id===v.id);
      const exists=!!existing;
      const conflict={ko:'기존 일정과 겹칩니다. 추가할까요?',en:'Overlaps another visit. Add anyway?',ja:'他の予定と重なります。追加しますか？',es:'Se solapa con otra visita. ¿Añadir de todos modos?'}[locale];
      const btn=button('',()=>{
        const current=parseVisits(read(visitKey));
        if(current.length>=30){btn.textContent=limit;return;}
        if(current.some(row=>overlaps(row,v))&&!confirm(conflict))return;
        if(!current.some(row=>row.date===date&&row.id===v.id))write(visitKey,[...current,v]);
        btn.textContent=storageFailed?messages[locale].storage:done+' · '+date;
        btn.disabled=true;
        onChange();
      },'plan-detail');
      btn.disabled=exists;
      btn.textContent=(exists?done:add)+' · '+date+' '+(existing?.time??v.time)+(hoursOn(event,date).start===undefined?' · '+check:'');
      dialog.querySelector('dl')?.before(btn);
    }
  }
}
