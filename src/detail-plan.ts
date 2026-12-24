import {durationLabel,formatEventDate} from './format.ts';
import {seoulToday} from './events.ts';
import {visitLength,selectVisit,slots,overlaps,parseVisits,suggest as suggestVisit,key as visitKey} from './visits.ts';
import {status,hourLabels,clock,available as isOpenDay,hoursOn,minutes,seoulMinute} from './hours.ts';
import {read,write,storageFailed} from './preferences.ts';
import {el,button} from './dom.ts';
import {messages,type Locale} from './i18n.ts';
import type {CultureEvent} from './events.ts';
export function attachPlan(dialog:HTMLDialogElement,event:CultureEvent,date:string,locale:Locale,onChange:()=>void,after=0,until=event.end,preferredLength=60){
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
    const initial=visitLength(url.searchParams.get('duration')||String(preferredLength));
    for(const n of [...new Set([15,30,45,60,90,120,initial])].sort((a,b)=>a-b))length.append(new Option(durationLabel(n,locale),String(n)));
    length.setAttribute('aria-label',{ko:'관람 예정 시간',ja:'滞在時間',en:'Visit length',es:'Duración'}[locale]);
    length.value=String(initial);
    length.append(new Option({ko:'직접 입력',en:'Custom',ja:'直接入力',es:'Personalizar'}[locale],'custom'));
    const custom=el('input','custom-length');
    custom.type='number';custom.min='5';custom.max='720';custom.hidden=true;custom.value=String(initial);
    custom.setAttribute('aria-label',length.getAttribute('aria-label')+' (min)');
    const duration=()=>Number(custom.hidden?length.value:custom.value);
    day.type='date';day.max=event.end;time.type='time';
    day.setAttribute('aria-label',messages[locale].date);
    for(const control of [time,sessions])control.setAttribute('aria-label',add+' KST');
    const later=()=>({ko:'선택일에 60분 관람이 어려워 다음 가능일을 제안합니다.',en:'Showing the next available 60-minute visit.',ja:'次の60分枠を表示します。',es:'Se propone la siguiente visita de 60 minutos.'}[locale]).replace('60',String(duration()));
    const unavailable=()=>({ko:'관람 가능한 60분 시간을 선택하세요.',en:'Choose an available 60-minute slot.',ja:'60分の空き時間を選んでください。',es:'Elige una franja disponible de 60 minutos.'}[locale]).replace('60',String(duration()));
    const conflict={ko:'기존 일정과 겹칩니다. 추가할까요?',en:'Overlaps another visit. Add anyway?',ja:'他の予定と重なります。追加しますか？',es:'Se solapa con otra visita. ¿Añadir de todos modos?'}[locale];
    const value=()=>minutes(time.value)<after?undefined:selectVisit(event,day.value,time.value,undefined,undefined,duration());
    const alternate=button('',()=>{choose(alternate.dataset.day!);},'next-visit');
    const btn=button('',()=>{
      const v=value();if(!v){refresh();return;}
      const current=parseVisits(read(visitKey));
      if(current.length>=30){btn.textContent=limit;return;}
      if(current.some(row=>overlaps(row,v))&&!confirm(conflict))return;
      if(!current.some(row=>row.date===v.date&&row.id===v.id&&row.time===v.time))write(visitKey,[...current,v]);
      paint();onChange();
    },'plan-detail');
    const [visitText,startText,finishText]=({ko:['방문 계획','시작 시간','예상 종료'],en:['Plan a visit','Start time','Estimated end'],ja:['訪問予定','開始時刻','終了予定'],es:['Planificar visita','Inicio','Fin previsto']} as const)[locale];
    const finish=el('output','visit-end');
    const guide=el('div','visit-guide');
    function explain(){
      const date=day.value;if(!date)return;
      const h=hoursOn(event,date),labels=hourLabels[locale],today=seoulToday();
      const state=date===today?labels[status(event,date)]:!isOpenDay(event,date)?labels.closed:h.start===undefined?labels.check:'';
      const last={ko:'입장 마감',en:'Last entry',ja:'最終入場',es:'Última entrada'}[locale];
      const times=[state,h.start!==undefined?clock(h.start)+(h.end?'–'+clock(h.end):''):'',h.cutoff?last+' '+clock(h.cutoff):'',h.booking?labels.book:'',h.holiday?labels.holiday:''];
      guide.replaceChildren(el('strong','',formatEventDate(date,locale,{month:'short',day:'numeric'})+' · '+times.filter(Boolean).join(' · ')));
      if(h.start===undefined||!isOpenDay(event,date))return;
      if(h.end===undefined&&!h.ends.size)return;
      const base=Math.max(after,date===today?seoulMinute():0);
      const choices=el('div','choices');
      for(const n of [30,60,90,120]){
        const slot=slots(event,date,date,base,n)[0];
        const option=button((slot?'✓ ':'× ')+durationLabel(n,locale),()=>{
          fold.open=true;length.value=String(n);custom.hidden=true;choose(date,slot?.time);time.focus();
        });
        option.disabled=!slot;choices.append(option);
      }
      guide.append(choices);
    }
    function fixedTime(){
      const h=hoursOn(event,day.value);
      return h.start!==undefined&&h.end===undefined&&!slots(event,day.value,undefined,undefined,30).length;
    }
    function paint(note=''){
      explain();
      const v=value(),exists=v&&parseVisits(read(visitKey)).some(row=>row.date===v.date&&row.id===v.id&&row.time===v.time);
      btn.disabled=!v||!!exists;
      btn.textContent=storageFailed?messages[locale].storage:v?(exists?done:add)+' · '+v.date+' '+v.time:check;
      message.textContent=v?[note,hoursOn(event,v.date).start===undefined?check:''].filter(Boolean).join(' · '):unavailable();
      const unknown=isOpenDay(event,day.value)&&hoursOn(event,day.value).start===undefined;
      const none=!v&&!slots(event,day.value,day.value,Math.max(after,day.value===seoulToday()?seoulMinute():0),duration()).length;
      if(none&&!unknown){
        message.textContent={ko:'선택한 날짜에 남은 관람 시간이 없습니다.',en:'No remaining slot on this date.',ja:'この日の空き時間はありません。',es:'No quedan horarios para esta fecha.'}[locale];
      }else if(unknown){
        message.textContent={ko:'공식 일정을 확인하고 시간을 직접 입력하세요. 임시 일정으로 저장됩니다.',en:'Check the official hours. Enter a tentative time manually.',ja:'公式情報を確認し、仮の時刻を入力してください。',es:'Consulta el horario oficial e indica una hora provisional.'}[locale];
      }
      sessions.hidden=!sessions.options.length||time.hidden===false;
      if(!v&&!unknown&&none)time.hidden=true;
      btn.hidden=none&&!unknown;
      length.hidden=none&&!unknown&&fixedTime();
      const later=none&&!unknown&&day.value?suggestVisit(event,day.value,[],undefined,undefined,after,duration()):undefined;
      alternate.hidden=!later||later.date===day.value;
      if(later){alternate.dataset.day=later.date;alternate.textContent={ko:'다음 가능일 보기',en:'Next available date',ja:'次の候補日',es:'Siguiente fecha'}[locale]+' · '+later.date;}
      finish.textContent=v?finishText+' · '+clock(minutes(v.time)+duration())+(minutes(v.time)+duration()>=1440?' (+1)':'')+' KST':'';
      finish.hidden=!v;
      message.hidden=!message.textContent;
      dialog.dispatchEvent(new CustomEvent('visit-change',{detail:v||null}));
      if(!v&&dialog.open){for(const k of ['time','duration'])url.searchParams.delete(k);if(day.value)url.searchParams.set('date',day.value);history.replaceState(history.state,'',url);}
      if(v&&dialog.open){
        url.searchParams.set('duration',String(duration()));url.searchParams.set('date',v.date);url.searchParams.set('time',v.time);
        history.replaceState(history.state,'',url);
      }
    }
    function choose(date:string,preferred='',note=''){
      day.min=event.start>seoulToday()?event.start:seoulToday();day.value=date;
      const available=slots(event,date,after?date:undefined,after?Math.max(after,date===seoulToday()?seoulMinute():0):undefined,duration()),fixed=hoursOn(event,date).start!==undefined&&hoursOn(event,date).end===undefined;
      sessions.replaceChildren(...available.map(v=>new Option(v.time,v.time)));
      sessions.hidden=!fixed;time.hidden=fixed;
      time.value=(preferred?selectVisit(event,date,preferred,undefined,undefined,duration())?.time:undefined)||available[0]?.time||'';
      sessions.value=time.value;paint(note);
    }
    function refresh(){
      const requested=day.value||date;
      if(isOpenDay(event,requested)&&hoursOn(event,requested).start===undefined){choose(requested,time.value||url.searchParams.get('time')||'');return;}
      const next=suggestVisit(event,requested,[],undefined,undefined,after,duration(),until);
      choose(next?.date||requested,next?.date===requested?time.value||url.searchParams.get('time')||next.time:next?.time||'',next&&next.date!==requested?later():'');
    }
    day.onchange=()=>{if(day.value)choose(day.value);else {time.value='';paint();}};
    time.onchange=()=>paint();sessions.onchange=()=>{time.value=sessions.value;paint();};
    message.setAttribute('role','status');
    length.onchange=()=>{custom.hidden=length.value!=='custom';if(!custom.hidden)custom.focus();choose(day.value,time.value);};
    custom.oninput=()=>{if(custom.value&&custom.validity.valid)choose(day.value,time.value);else paint();};
    const fold=el('details','visit-section');fold.open=!!url.searchParams.get('time');
    const dateField=el('label','',messages[locale].date),startField=el('label','',startText+' · KST'),stay=el('label','stay-field',length.getAttribute('aria-label')!);
    dateField.append(day);startField.append(time,sessions);stay.append(length,custom);
    panel.append(dateField,startField,stay,finish,message,alternate,btn);
    fold.append(el('summary','',visitText),panel);dialog.querySelector('.map-panel')!.before(guide,fold);
    refresh();
    let previous=seoulToday();
    function tick(){
      if(!dialog.open||document.hidden)return;
      if(previous!==seoulToday()||day.value===previous&&time.value&&minutes(time.value)<seoulMinute())refresh();
      explain();previous=seoulToday();
    }
    const timer=setInterval(tick,30000);
    document.addEventListener('visibilitychange',tick);
    dialog.addEventListener('close',()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);},{once:true});
  }
}
