import {icon} from './appearance.ts';
import {el,button} from './dom.ts';
import {messages,type Locale} from './i18n.ts';
import {districts,districtName} from './districts.ts';
import type {Filters} from './events.ts';
const copy={
 ko:['필터','시작일','종료일','유료','현재 운영 중','예약 없이 방문','번역 완료','검색 도구','결과 보기'],
 en:['Filters','From','Until','Paid','Open now','Walk-in','Fully translated','Search tools','Show results'],
 ja:['絞り込み','開始日','終了日','有料','営業中','予約不要','翻訳済み','検索ツール','結果を見る'],
 es:['Filtros','Desde','Hasta','De pago','Abierto ahora','Sin reserva','Traducido','Herramientas','Ver resultados']
} as const;
export function filterPanel(lang:Locale,filters:Filters,tools:HTMLElement,count:(f:Filters)=>number,apply:(f:Filters)=>void,reset:()=>void){
 const [name,from,to,paid,open,walk,translated,extras,show]=copy[lang],t=messages[lang];
 const box=el('div','filter-row'),dialog=el('dialog','filter-sheet'),chips=el('div','chips');
 dialog.setAttribute('aria-label',name);dialog.lang=lang;
 const edit=button(name,()=>{draw();dialog.showModal();},'open-filter');
 const menu=el('details','tool-menu');menu.append(el('summary','',extras),tools);menu.querySelector('summary')!.setAttribute('aria-label',extras);
 const clear=button('↺',reset,'reset');clear.title=t.reset;clear.setAttribute('aria-label',t.reset);
 menu.querySelector('summary')!.prepend(icon('tools'));
 clear.replaceChildren(icon('reset'));
 box.append(edit,menu,clear,chips,dialog);
 function draw(){
  const draft={...filters,areas:[...new Set([...(filters.areas||[]),filters.district].filter(Boolean))],district:''};
  const dates=el('div','period'),opts=el('div','choices'),regions=el('div','choices');
  const start=el('input'),end=el('input');
  const submit=button(show,()=>{
    if(submit.disabled)return;
    if(draft.areas.length===1)draft.district=draft.areas.pop()!;
    dialog.close();apply(draft);
  },'primary apply-filter');
  function sync(){
   submit.disabled=!!draft.until && (!draft.date||draft.until<draft.date);
   submit.textContent=submit.disabled?from+' ≤ '+to:show+' · '+count(draft);
  }
  for(const [node,key,caption] of [[start,'date',from],[end,'until',to]] as const){
    const label=el('label','',caption);node.type='date';node.lang=lang;node.value=draft[key]||'';
    node.onchange=()=>{draft[key]=node.value;sync();};label.append(node);dates.append(label);
  }
  for(const [key,text] of [['free',t.free],['paid',paid],['open',open],['walk',walk],['translated',translated]] as const){
    if(key==='translated'&&lang==='ko')continue;
    const b=button(text,()=>{
      draft[key]=!draft[key];
      if(draft[key]&&(key==='paid'||key==='free')){
        const other=key==='paid'?'free':'paid';draft[other]=false;
        opts.querySelector('.'+other)?.setAttribute('aria-pressed','false');
      }
      b.setAttribute('aria-pressed',String(draft[key]));sync();
    },key);
    b.setAttribute('aria-pressed',String(!!draft[key]));opts.append(b);
  }
  for(const key of districts.keys()){
    const b=button(districtName(key,lang),()=>{
      draft.areas=draft.areas.includes(key)?draft.areas.filter(k=>k!==key):[...draft.areas,key];
      b.setAttribute('aria-pressed',String(draft.areas.includes(key)));sync();
    });
    b.dataset.area=key;b.setAttribute('aria-pressed',String(draft.areas.includes(key)));regions.append(b);
  }
  const genres=el('div','choices genres');
  for(const category of ['all','exhibition','performance','festival'] as const){
    const choice=button(t[category],()=>{
      draft.category=category;
      for(const other of genres.children)other.setAttribute('aria-pressed',String(other===choice));
      sync();
    });
    choice.setAttribute('aria-pressed',String(draft.category===category));genres.append(choice);
  }
  const find=el('input');
  find.type='search';find.placeholder=t.district;find.setAttribute('aria-label',t.district);
  find.oninput=()=>{
    const q=find.value.trim().toLowerCase();
    for(const b of regions.querySelectorAll('button'))b.hidden=![b.dataset.area,b.textContent].some(v=>v?.toLowerCase().includes(q));
  };
  const body=el('div','filter-body');
  body.append(genres,dates,opts,el('h3','',t.district),find,regions);
  dialog.replaceChildren(button(t.close+' ×',()=>dialog.close(),'close'),el('h2','',name),body,submit);sync();
 }
 for(const key of [...(filters.areas||[]),filters.district].filter(Boolean)){
   chips.append(button(districtName(key,lang)+' ×',()=>apply({...filters,district:filters.district===key?'':filters.district,areas:filters.areas?.filter(a=>a!==key)})));
 }
 for(const [key,text] of [['free',t.free],['paid',paid],['open',open],['walk',walk],['translated',translated]] as const){
   if(filters[key])chips.append(button(text+' ×',()=>apply({...filters,[key]:false})));
 }
 if(filters.category!=='all')chips.append(button(t[filters.category]+' ×',()=>apply({...filters,category:'all'})));
 return box;
}
