import {entries} from './journal.ts';
import {admission} from './pricing.ts';
import {hoursOn} from './hours.ts';
import {suggest} from './visits.ts';
import {addDays,weekend} from './dates.ts';
import type { CultureEvent } from './events.ts';
import { read,write } from './preferences.ts';
import { firstDay,available } from './hours.ts';
import { slug } from './share.ts';
import { el, button } from './dom.ts';
import { districtName } from './districts.ts';
import { messages, type Locale } from './i18n.ts';
import { displayEvent, type TranslationMap } from './translations.ts';
import { formatEventDate } from './format.ts';
import { safeUrl } from './events.ts';

export const discovery = {
  ko: { picks:'추천 행사', recent:'최근 본 행사', clear:'기록 지우기', empty:'행사 상세를 열면 여기에 표시됩니다.', reason:'저장하거나 최근 본 지역과 분야, 행사 일정을 반영합니다.', local:'이 브라우저에 최근 12개까지 저장됩니다.', map:'지도', choose:'서울 전역', hint:'지도에서 숫자를 누르면 해당 구의 행사를 볼 수 있습니다.', noPin:'위치 정보 없음', adapted:'경계 편집', ended:'종료' },
  en: { picks:'Recommended', recent:'Recently viewed', clear:'Clear history', empty:'Open an event to see it here.', reason:'Based on dates and the districts and categories you saved or viewed.', local:'Up to 12 events are kept in this browser.', map:'Map', choose:'All Seoul', hint:'Select a number to see events in that district.', noPin:'Location unavailable', adapted:'Adapted boundaries', ended:'Ended' },
  ja: { picks:'おすすめ', recent:'最近見たイベント', clear:'履歴を消去', empty:'詳細を開いたイベントがここに表示されます。', reason:'日程と、保存・閲覧した地域やジャンルをもとに選んでいます。', local:'このブラウザに最大12件保存します。', map:'地図', choose:'ソウル全域', hint:'地図の数字を選ぶと、その区のイベントが表示されます。', noPin:'位置情報なし', adapted:'境界データを加工', ended:'終了' },
  es: { picks:'Recomendaciones', recent:'Vistos recientemente', clear:'Borrar historial', empty:'Abre un evento para verlo aquí.', reason:'Según las fechas, los distritos y las categorías que has guardado o consultado.', local:'Este navegador guarda los últimos 12 eventos.', map:'Mapa', choose:'Todo Seúl', hint:'Selecciona un número para ver los eventos de ese distrito.', noPin:'Ubicación no disponible', adapted:'Límites adaptados', ended:'Finalizado' }
};
export function recentKeys(value: unknown, latest?: string) {
  const keys = Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && /^[a-f0-9]{16}$/.test(v)) : [];
  return [...new Set(latest ? [latest,...keys] : keys)].slice(0,12);
}
export function prefersFree(rows:CultureEvent[]){
 const unique=[...new Map(rows.map(e=>[e.id,e])).values()];
 return unique.length>=3 && unique.filter(e=>e.free).length/unique.length>=0.75;
}
export function recommend(events: CultureEvent[], saved: Set<string>, recent: CultureEvent[], today: string, hidden:string[]=[],translated?:TranslationMap,weekends=false) {
  const interests = [...events.filter(e => saved.has(e.id)), ...recent];
  const categories=new Map<string,number>(), areas=new Map<string,number>();
  for(const e of interests){
    categories.set(e.category,(categories.get(e.category)||0)+1);
    if(e.district) areas.set(e.district,(areas.get(e.district)||0)+1);
  }
  const free=prefersFree(interests),range=weekend(today);
  const seen = new Set(interests.map(e => e.id));
  const venues=new Set(interests.map(e=>e.place).filter(Boolean));
  const soon=addDays(today,3);
  const pool = events.filter(e => (!!suggest(e,today,[],today)||!!firstDay(e,today)&&hoursOn(e,firstDay(e,today)).start===undefined) && (!hidden.length || !hidden.includes(slug(e)))).map(e => ({
    e, score: (hoursOn(e,firstDay(e,today)).start===undefined?-12:0)+(weekends&&firstDay(e,range.date,range.until)?10:0)+(free&&e.free?4:0)+(seen.has(e.id) ? -20 : 0) + Math.min(8,(areas.get(e.district)||0)*4) + Math.min(7,(categories.get(e.category)||0)*3)
      + (available(e,today) ? 3 : e.start<=today?-8:0) + Number(e.free) + Number(!!e.image)+(venues.has(e.place)?5:0)+(e.start>=today&&e.start<=soon?2:0)
  })).sort((a,b) => b.score-a.score || a.e.end.localeCompare(b.e.end) || a.e.id.localeCompare(b.e.id));
  if(translated)pool.sort((a,b)=>Number(!!translated.get(b.e.id)?.title)-Number(!!translated.get(a.e.id)?.title));
  const picks: CultureEvent[] = [];
  const enough=translated && pool.filter(p=>!seen.has(p.e.id)&&translated.get(p.e.id)?.title).length>=4;
  for (const {e} of pool) {
    if ((!enough||translated?.get(e.id)?.title) && !seen.has(e.id) && !picks.some(p => p.category === e.category || (e.place && p.place===e.place))) picks.push(e);
  }
  for (const {e} of pool) {
    if(picks.length>=4)break;
    if((!enough||translated?.get(e.id)?.title)&&!seen.has(e.id)&&!picks.some(p=>p.place===e.place))picks.push(e);
  }
  for (const {e} of pool) {
    if (picks.length >= 4) break;
    if (!picks.includes(e)) picks.push(e);
  }
  return picks;
}
const topics={
 ko:['전체','가족과 함께','혼자 즐기기','데이트','전통문화','외국어 안내','추천에서 제외'],
 en:['All','Family','Solo','Date night','Tradition','Translated','Exclude from recommendations'],
 ja:['すべて','家族','ひとり','デート','伝統文化','翻訳あり','おすすめから除外'],
 es:['Todos','En familia','En solitario','En pareja','Tradición','Traducidos','Excluir de recomendaciones']
} as const;
export function matchesTopic(e:CultureEvent,id:number,translations:TranslationMap){
 const text=[e.title,e.description,e.place,e.audience].join(' ');
 switch(id){
  case 1:return /어린이|가족|아동|어린이집|유아/.test(text);
  case 2:return e.category==='exhibition'||/미술관|박물관/.test(text);
  case 3:return e.category==='performance'||/야간|저녁|데이트/.test(text);
  case 4:return /국악|전통|한옥|판소리|사물놀이/.test(text);
  case 5:return !!translations.get(e.id)?.title;
  default:return true;
 }
}
export function shelf(events: CultureEvent[], saved: Set<string>, keys: string[], locale: Locale, translations: TranslationMap,
  today: string, open: (e:CultureEvent)=>void, clear:()=>void, historyMode:boolean, switchMode:(recent:boolean)=>void, refresh:()=>void) {
  const c = discovery[locale], section = el('section','shelf');
  section.id='shelf';
  const byKey = new Map(events.map(e=>[slug(e),e]));
  const recent = keys.map(k => byKey.get(k)).filter((e): e is CultureEvent => !!e);
  const bar=el('div','shelf-tabs');
  for (const [name,mode] of [[c.picks,false],[c.recent,true]] as const) {
    const tab=button(name,()=>switchMode(mode)); tab.setAttribute('aria-pressed',String(mode===historyMode)); bar.append(tab);
  }
  section.append(bar,el('p','muted',historyMode ? c.local : c.reason));
  const diary=entries(read('hiken:journal'));
  const visited=new Set(diary.filter(r=>r.date).map(r=>r.id));
  const favorites=diary.filter(r=>r.stars>=4);
  const pref=read('hiken:preferences');
  const [area,cap,stay,turn]=Array.isArray(pref)?pref:[];
  const rawFocus=Number(read('hiken:focus'));
  const focusId=Number.isInteger(rawFocus)&&rawFocus>=0&&rawFocus<=5?rawFocus:0;
  const savedTopic=Number(read('hiken:topic'));
  const topic=Number.isInteger(savedTopic)&&savedTopic>0&&savedTopic<=(locale==='ko'?4:5)?savedTopic:0;
  const omit=read('hiken:omit');
  const excluded=new Set<string>(Array.isArray(omit)?omit:[]);
  const weekends=read('hiken:weekend')===true;
  const weekendLabel={ko:'주말 우선',en:'Prefer weekends',ja:'週末優先',es:'Priorizar fines de semana'}[locale];
  if(!historyMode){
    const prefs=el('details','topics');
    prefs.append(el('summary','',c.picks+' · '+topics[locale][topic]));
    topics[locale].slice(0,locale==='ko'?5:6).forEach((name,i)=>{
      const b=button(name,()=>{write('hiken:topic',i);refresh();});
      b.setAttribute('aria-pressed',String(i===topic));prefs.append(b);
    });
    prefs.append(el('p','',topics[locale][6]));
    for(const key of ['performance','exhibition','festival'] as const){
      const b=button(messages[locale][key],()=>{
        if(excluded.has(key))excluded.delete(key);else excluded.add(key);
        write('hiken:omit',[...excluded]);refresh();
      });
      b.setAttribute('aria-pressed',String(excluded.has(key)));prefs.append(b);
    }
    const toggleWeekend=button(weekendLabel,()=>{write('hiken:weekend',!weekends);refresh();});
    toggleWeekend.setAttribute('aria-pressed',String(weekends));
    prefs.append(toggleWeekend);
    const focus=el('select','pick-focus');
    focus.setAttribute('aria-label',c.picks);
    const options={
      ko:['맞춤 추천','오늘 방문 가능','주말 무료','실내 추천','곧 시작','저장한 행사와 비슷한 행사'],
      en:['For you','Today','Free this weekend','Indoors','Starting soon','Like your saved events'],
      ja:['おすすめ','今日行ける','週末無料','屋内','まもなく開始','保存したイベントに似たもの'],
      es:['Para ti','Hoy','Gratis el fin de semana','Interior','Próximamente','Como tus favoritos']
    }[locale];
    options.forEach((v,i)=>focus.append(new Option(v,String(i))));
    focus.selectedIndex=focusId;
    focus.onchange=()=>{write('hiken:focus',focus.selectedIndex);refresh();};
    prefs.append(focus);
    const select=(name:string,options:string[],value:string,set:(v:string)=>void)=>{
      const s=el('select');s.setAttribute('aria-label',name);s.append(new Option(name,''));
      for(const v of options)s.append(new Option(v.endsWith('구')?districtName(v,locale):v,v));
      s.value=value||'';s.onchange=()=>set(s.value);prefs.append(s);
    };
    function save(a=area,c=cap,s=stay,n=0){write('hiken:preferences',[a||'',c||'',s||'',n]);refresh();}
    select(messages[locale].district,[...new Set(events.map(e=>e.district).filter(Boolean))].sort(),area,v=>save(v));
    select(messages[locale].fee,['0 KRW','10000 KRW','30000 KRW'],cap,v=>save(area,v));
    select('min',['30 min','60 min','90 min','120 min'],stay,v=>save(area,cap,v));
    prefs.append(button('↻ '+c.picks,()=>save(area,cap,stay,(Number(turn)||0)+1)));
    section.append(prefs);
  }
  const list=el('div','shelf-list');
  const stored=read('hiken:hidden');
  const hidden=Array.isArray(stored)?stored.filter(k=>typeof k==='string').slice(0,100):[];
  const interests=[...recent,...events.filter(e=>saved.has(e.id))];
  const free=prefersFree(interests),range=weekend(today);
  const labels={ko:['숨기기','숨김 해제','관심 지역','관심 분야','일정 추천'],en:['Hide','Restore hidden','Your area','Your interest','By date'],ja:['非表示','非表示を解除','注目エリア','関心のある分野','日程順'],es:['Ocultar','Mostrar ocultos','Tu zona','Tu interés','Por fecha']}[locale]!;
  const similar=events.filter(e=>saved.has(e.id));
  function wanted(e:CultureEvent){
    if(visited.has(slug(e))||area&&area!==e.district)return false;
    if(cap){const price=admission(e);if(!price||price.extra||price.max>parseInt(cap))return false;}
    if(stay&&!suggest(e,today,[],today,undefined,0,parseInt(stay)))return false;
    switch(focusId){
      case 1:return !!suggest(e,today,[],today,undefined,0,parseInt(stay)||60,today);
      case 2:return e.free&&!!suggest(e,range.date,[],today,undefined,0,parseInt(stay)||60,range.until);
      case 3:return /미술관|박물관|도서관|극장|공연장|전시실/.test(e.place)&&!/야외|광장/.test(e.place);
      case 4:return e.start>=today&&e.start<=addDays(today,7);
      case 5:return !saved.has(e.id)&&similar.some(a=>a.category===e.category||a.place&&a.place===e.place);
      default:return true;
    }
  }
  const preferred=events.filter(e=>favorites.some(r=>r.category===e.category&&r.district===e.district));
  const candidates=events.filter(e=>wanted(e)&&!excluded.has(e.category)&&matchesTopic(e,topic,translations));
  const skip=candidates.length>8?candidates.filter((_,i)=>turn&&i%3===turn%3).map(slug):[];
  const picks=historyMode?recent:recommend(candidates,saved,recent,today,[...hidden,...skip],locale==='ko'?undefined:translations,weekends);
  if(!historyMode)picks.sort((a,b)=>Number(preferred.includes(b))-Number(preferred.includes(a)));
  for(const e of picks){
    const item=button('',()=>open(e),'pick');item.setAttribute('aria-haspopup','dialog');
    const poster=el('span','pick-art',messages[locale][e.category]);
    if(safeUrl(e.image,true)) {
      const img=el('img'); img.alt=''; img.loading='lazy'; img.referrerPolicy='no-referrer'; img.src=e.image;
      img.onload=()=>img.classList.add('ready');img.onerror=()=>img.remove();poster.append(img);
    }
    const title=el('strong','',displayEvent(e,translations.get(e.id)).title);
    title.lang=translations.get(e.id)?.title ? locale : 'ko';
    const meta=el('small','',[districtName(e.district,locale),e.end<today ? c.ended : formatEventDate(e.start,locale,{month:'short',day:'numeric'}) + (e.start===e.end ? '' : ' – '+formatEventDate(e.end,locale,{month:'short',day:'numeric'}))].filter(Boolean).join(' · '));
    item.append(poster,meta,title);
    if(historyMode){ list.append(item);continue; }
    const reason=preferred.includes(e)?'★ 4+ · '+labels[3]:interests.some(i=>e.place&&i.place===e.place)?({ko:"관심 장소",en:"Venue of interest",ja:"気になる会場",es:"Lugar de interés"}[locale]):weekends && firstDay(e,range.date,range.until)?weekendLabel:
      free&&e.free?{ko:'무료 행사 선호',en:'Free events you like',ja:'無料イベント優先',es:'Preferencia por eventos gratis'}[locale]:
      interests.some(i=>e.district && i.district===e.district)?labels[2]:
      interests.some(i=>i.category===e.category)?labels[3]:labels[4];
    const wrap=el('div','suggestion');
    const hide=button(labels[0]!,()=>{write('hiken:hidden',[slug(e),...hidden].slice(0,100));refresh();});
    hide.setAttribute('aria-label',labels[0]+' '+title.textContent);
    const menu=el('details','pick-more');
    const toggle=el('summary','','•••');toggle.setAttribute('aria-label',labels[0]!);
    menu.append(toggle,hide);
    wrap.append(item,el('small','',reason),menu);list.append(wrap);
  }
  section.append(list);
  if(!historyMode && !list.childElementCount)section.append(el('p','muted',messages[locale].empty));
  if(!historyMode && (area||cap||stay||turn||focusId || weekends || recent.length || hidden.length || topic || excluded.size)){
    const reset={ko:'추천 기록 초기화',en:'Reset recommendations',ja:'おすすめをリセット',es:'Restablecer recomendaciones'}[locale];
    const detail={ko:'최근 본 행사와 숨김 기록을 지웁니다. 저장한 행사는 유지됩니다.',en:'Clear recent views and hidden items? Saved events will stay.',ja:'閲覧履歴と非表示設定を削除します。保存済みは残ります。',es:'Se borrarán las vistas recientes y los ocultos. Los guardados se conservarán.'}[locale];
    section.append(button(reset,()=>{if(confirm(detail)){write('hiken:preferences',[]);write('hiken:focus',0);write('hiken:weekend',false);write('hiken:hidden',[]);write('hiken:topic',0);write('hiken:omit',[]);clear();}},'reset-picks'));
  }
  if(!historyMode && hidden.length) section.append(button(labels[1]!,()=>{write('hiken:hidden',[]);refresh();}));
  if (historyMode && !recent.length) section.append(el('p','muted',c.empty));
  if (historyMode && keys.length) section.append(button(c.clear,clear,'clear-recent'));
  return section;
}
