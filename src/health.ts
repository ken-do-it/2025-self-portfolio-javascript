import {needsHours} from './hours.ts';
import {messages,type Locale} from './i18n.ts';
import {extra} from './enhancements-i18n.ts';
import {el,button} from './dom.ts';
import type {CultureEvent} from './events.ts';
import {translationComplete,displayEvent,translationCopy,type TranslationMap} from './translations.ts';

export function showHealth(footer:HTMLElement,locale:Locale,current:CultureEvent[],translations:TranslationMap,today:string,updated:string,stale:boolean,offline:boolean,partial:boolean,showDetail:(e:CultureEvent)=>void){
  const t=()=>messages[locale],x=()=>extra[locale];
  if(locale!=='ko' && current.length){
    const byField=el('details','field-coverage');
    byField.append(el('summary','', {en:'Translation by field',ja:'項目別の翻訳',es:'Traducción por campo'}[locale]));
    for(const [field,title] of [['title',{en:'Title',ja:'タイトル',es:'Título'}[locale]],['place',t().place],['time',x().time],['description',x().description],['fee',t().fee],['audience',t().audience]] as const){
      const rows=current.filter(e=>e[field]);
      const n=rows.filter(e=>!/[가-힣]/.test(e[field]!)||translations.get(e.id)?.[field]).length;
      const progress=el('progress');progress.max=Math.max(1,rows.length);progress.value=n;
      progress.setAttribute('aria-label',title);
      byField.append(el('p','',title+' · '+n+' / '+rows.length),progress);
    }
    footer.append(byField);
    const ready=current.filter(e=>translationComplete(e,translations.get(e.id))).length;
    footer.append(el('p','muted',{en:'Ready on screen including glossary · Database counts below',ja:'用語集を含む表示可能件数 · 下記は保存済みの件数',es:'Disponibles con glosario · Abajo se muestran los datos guardados'}[locale]+' · '+ready+' / '+current.length));
  }
  if(updated){
    const [name,active,check,partialLabel]={
      ko:['서비스 상태','진행·예정 행사','시간 확인 필요','일부 원본 행 제외'],
      en:['Service status','Current and upcoming','Check hours','Some source rows excluded'],
      ja:['サービス状況','開催中・予定','時間要確認','一部の元データを除外'],
      es:['Estado del servicio','Eventos actuales y próximos','Horario por confirmar','Algunos registros excluidos']
    }[locale] as [string,string,string,string];
    const panel=el('details','health');
    panel.append(el('summary','',name),el('p','',t().updated+' · '+new Date(updated).toLocaleString(locale,{timeZone:'Asia/Seoul'})+' KST'),
      el('p','',active+' · '+current.length),el('p','',check+' · '+current.filter(e=>needsHours(e,today)).length));
    const missing={ko:'지도 좌표 없음',en:'No coordinates',ja:'座標なし',es:'Sin coordenadas'}[locale];
    panel.append(el('p','',missing+' · '+current.filter(e=>e.latitude===undefined||e.longitude===undefined).length));
    if(locale!=='ko'){
      const pending=current.filter(e=>!translationComplete(e,translations.get(e.id)));
      const list=el('details','pending-events');
      list.append(el('summary','',translationCopy[locale].pending+' · '+pending.length));
      let offset=0;
      function append(){
        more.remove();
        for(const row of pending.slice(offset,offset+10)){
          const fields=translations.get(row.id);
          const titles={title:{en:'Title',ja:'タイトル',es:'Título'}[locale as 'en'|'ja'|'es'],place:t().place,fee:t().fee,time:x().time,audience:t().audience,description:x().description};
          const missing=(Object.keys(titles) as (keyof typeof titles)[]).filter(k=>/[가-힣]/.test(row[k]||'')&&!fields?.[k]).map(k=>titles[k]);
          list.append(button(displayEvent(row,fields).title+' · '+missing.join(' · '),()=>showDetail(row)));
        }
        offset+=10;if(offset<pending.length)list.append(more);
      }
      const more=button('＋ 10',append);
      list.ontoggle=()=>{if(list.open&&!offset)append();};
      panel.append(list);
    }
    if(stale||offline)panel.append(el('p','',offline?x().offline:x().stale));
    const absent=current.filter(e=>!e.description).length;
    panel.append(el('p','',{ko:'원문 설명 없음',en:'No source description',ja:'原文の説明なし',es:'Sin descripción original'}[locale]+' · '+absent));
    if(partial)panel.append(el('p','',partialLabel));
    footer.append(panel);
  }
}

export {translationStatusPanel} from './translation-status.ts';
