import {changeQuery,limitMatch,stays} from './duration.ts';

import {priceRank} from './pricing.ts';
import {autocomplete} from './autocomplete.ts';

import {entries} from './journal.ts';
import {collectionsPanel} from './collections.ts';

import {afterMinute,visitDay,visitWindow} from './query.ts';
import {nearbyQuery,relevance} from './query.ts';
import {filterPanel} from './filter-panel.ts';
import {buildHero} from './hero.ts';

import { modeButton,icon } from './appearance.ts';
import { searchTools } from './search-tools.ts';
import { discovery, recentKeys, shelf } from './discovery.ts';

import { parseState,searchPath } from './navigation.ts';
import { slug, pathFor } from './share.ts';
import { read, write, storageFailed, clearPersonalData } from './preferences.ts';
import { eventCard } from './event-card.ts';
import { renderCalendar } from './calendar.ts';
import { conflictingDate,filterEvents, seoulToday, isCultureEvent } from './events.ts';
import { el, button } from './dom.ts';

import { formatEventDate } from './format.ts';
import { extra } from './enhancements-i18n.ts';
import { offlineData } from './offline.ts';
import type { CultureEvent, Category, Filters } from './events.ts';
import { messages, locales } from './i18n.ts';
import type { Locale } from './i18n.ts';
import { translationComplete,displayEvent, readTranslations, translationCopy } from './translations.ts';
import type { TranslationMap } from './translations.ts';


import { reconcileSaved } from './saved.ts';
import { addDays, weekend } from './dates.ts';
import { districtName } from './districts.ts';
const app = document.querySelector<HTMLDivElement>('#app')!;
const storedLocale = new URLSearchParams(location.search).get('lang') || read('hiken:locale');
let locale: Locale = locales.includes(storedLocale as Locale) ? storedLocale as Locale : 'ko';
const storedSaved = read('hiken:saved');
const saved = new Set<string>(Array.isArray(storedSaved) ? storedSaved.filter((s): s is string => typeof s === 'string').slice(0, 500) : []);
let events: CultureEvent[] = [], loading = true, error = '', updated = '', partial = false, page = 1, view: 'list' | 'calendar' | 'map' = 'list';
let stale = false, offline = false, sort: 'ending' | 'starting' | 'newest' | 'price' = 'ending';
let translations: TranslationMap = new Map(), loadVersion = 0, translationUnavailable = false;
let month = new Date(`${seoulToday().slice(0, 7)}-01T00:00:00Z`);
let filters: Filters = { query: '', category: 'all', district: '', date: '', ongoing: false, free: false, saved: false };
const t = () => messages[locale];
const x = () => extra[locale];
const formatted = (key: string, options?: Intl.DateTimeFormatOptions) => formatEventDate(key, locale, options);
function reset() { exploreMode(); filters = { query: '', category: 'all', district: '', date: '', ongoing: false, free: false, saved: false }; page = 1; render(); }
function apply(push=true) { exploreMode(); page = 1; syncUrl(push);renderResults(); }
let showEnded=false;
let homeMode=!hasSearch();
function hasSearch(){
  const params=new URLSearchParams(location.search);
  return ['stay','areas','paid','open','walk','view','q','free','category','date','district','translated','saved','sort','page','month'].some(k=>params.has(k));
}
function exploreMode(){
  homeMode=false;
  app.classList.remove('home-mode');
}
const sections=['saved','plan','diary'];
let personal=0;
function currentPath(){
  const path=searchPath({filters,view,sort,page,month,showEnded},locale);
  if(filters.saved)return path+"&tab="+sections[personal];
  return !homeMode && !path.includes('&')?path+'&view=list':path;
}
function restore(){
 personal=location.hash.startsWith('#plan=')?1:Math.max(0,sections.indexOf(new URLSearchParams(location.search).get('tab')||''));
 homeMode=!hasSearch(); ({filters,view,sort,page,month,showEnded}=parseState(location.search)); }
restore();
function syncUrl(push=false){
  if(loading || location.pathname.startsWith('/events/'))return;
  const path=currentPath();
  if(location.hash.startsWith('#compare=')){history.replaceState(null,'',path+location.hash);return;}
  if(location.pathname+location.search===path)return;
  if(filters.saved && location.hash.startsWith('#plan=')){history.replaceState(null,'',path+location.hash);return;}
  if(push)history.pushState(null,'',path);
  else history.replaceState(null,'',path);
}
let recent = recentKeys(read('hiken:recent'));
let historyMode = false;
function updateShelf() {
  const host = document.getElementById('shelf');
  if (!homeMode || !host || loading || error) return;
  const next = shelf(events,saved,recent,locale,translations,seoulToday(),showDetail,()=>{
    recent=[]; write('hiken:recent',recent); updateShelf();
  },historyMode,mode=>{
    historyMode=mode; updateShelf();
    document.querySelector<HTMLElement>('#shelf [aria-pressed=true]')?.focus({preventScroll:true});
  },updateShelf);
  host.replaceWith(next);
}
function bookmark(e: CultureEvent, b: HTMLButtonElement) {
  if (saved.has(e.id)) saved.delete(e.id); else if (saved.size < 500) saved.add(e.id); else { b.setAttribute('aria-label', x().saveLimit); return; }
  if(!write('hiken:saved', [...saved])){if(saved.has(e.id))saved.delete(e.id);else saved.add(e.id);alert(t().storage);return;} updateShelf(); b.textContent = saved.has(e.id) ? '♥' : '♡';
  b.setAttribute('aria-label', saved.has(e.id) ? t().unsave : t().save); b.setAttribute('aria-pressed', String(saved.has(e.id)));
  const feedback = document.querySelector('#feedback');
  if (feedback) feedback.replaceChildren(el('span','',saved.has(e.id) ? '♥ ' + t().saved : t().unsave));
  if (filters.saved || storageFailed) renderResults();
}
let currentList:CultureEvent[]=[];
let detailRequest=0;
async function showDetail(event: CultureEvent,preferred=filters.stay) {
  const id=++detailRequest,href=location.href;
  const module=await import('./event-detail.ts').catch(()=>null);
  if(id!==detailRequest||location.href!==href)return;
  if(!module){document.body.append(button(t().retry,()=>location.reload(),'primary update-ready'));return;}
  const {showEventDetail,attachPlan}=module;
  const previousY=window.scrollY;
  const opener=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const fromShelf=opener?.closest('.suggestion,.pick');
  recent=recentKeys(recent,slug(event)); write('hiken:recent',recent);
  const requested=visitDay(event,filters,seoulToday());
  const date=requested&&(filters.date||visitWindow(filters,seoulToday()).until)?requested:'';
  const path=location.pathname===pathFor(event,locale).split('?')[0]?location.pathname+location.search:
    pathFor(event,locale)+(date?(locale==='ko'?'?':'&')+'date='+date:'');
  if(location.pathname.startsWith('/events/')) history.replaceState(history.state,'',path);
  else history.pushState({detail:true},'',path);
  document.title = displayEvent(event,translations.get(event.id)).title + ' · Hiken';
  const day=seoulToday();
  const related=events.filter(e=>e.id!==event.id && e.district===event.district && e.end>=day).sort((a,b)=>Number(b.place===event.place)-Number(a.place===event.place)).slice(0,3)
    .map(e=>({title:displayEvent(e,translations.get(e.id)).title,open:()=>showDetail(e)}));
  const dialog=showEventDetail(event,locale,translations.get(event.id),related);
  if(updated)dialog.querySelector('.program')?.after(el('small','muted',t().updated+' · '+new Date(updated).toLocaleString(locale,{timeZone:'Asia/Seoul'})+' KST'));
  const index=currentList.findIndex(row=>row.id===event.id);
  if(index>=0&&!homeMode&&view==='list'){
    const nav=el('nav','event-pager');
    const labels=({ko:['← 이전 행사','다음 행사 →'],en:['← Previous','Next →'],ja:['← 前へ','次へ →'],es:['← Anterior','Siguiente →']} as const)[locale];
    for(const offset of [-1,1]){
      const other=currentList[index+offset];
      if(other)nav.append(button(labels[offset<0?0:1],()=>{dialog.close();showDetail(other);}));
    }
    dialog.querySelector('.detail-actions')?.before(nav);
  }
  const fav=button('',()=>{
    bookmark(event,fav);
    sync();
    if(!filters.saved){
      for(const node of document.querySelectorAll<HTMLButtonElement>('[data-event]')){
        if(node.dataset.event!==slug(event))continue;
        const on=saved.has(event.id);
        node.textContent=on?'♥':'♡';node.setAttribute('aria-pressed',String(on));
        node.setAttribute('aria-label',on?t().unsave:t().save);
      }
    }
  },'save-detail');
  function sync(){
    const on=saved.has(event.id);
    fav.replaceChildren(icon('saved'));
    fav.setAttribute('aria-label',on?t().unsave:t().save);fav.title=on?t().unsave:t().save;
    fav.setAttribute('aria-pressed',String(on));
  }
  sync();
  dialog.querySelector('.detail-actions')?.prepend(fav);
  attachPlan(dialog,event,requested,locale,()=>{if(filters.saved)renderResults();},afterMinute(filters.query),visitWindow(filters,seoulToday()).until,preferred);
  dialog.addEventListener('close',()=>{
    if (!document.querySelector('dialog[open]')) {
      updateShelf();
      const target=opener?.isConnected&&opener!==document.body?opener:fromShelf?document.querySelector<HTMLElement>('.shelf-tabs [aria-pressed=true]'):document.querySelector<HTMLElement>('.result-count');
      target?.focus({preventScroll:true});
      window.scrollTo({top:previousY,behavior:'instant'});
      if(location.pathname.startsWith('/events/')){
        if(history.state?.detail) history.back();
        else history.replaceState(null,'',currentPath());
      }
      document.title=t().brand+' · Hiken';
    }
  },{once:true});
}
function chooseDate(day: string, until = '') {
  exploreMode(); filters.ongoing = false; filters.until = until;
  filters.date = day;
  if (day) month = new Date(day.slice(0,7) + '-01T00:00:00Z');
  page = 1; syncUrl(true);render();
}
function focusResults() {
  const target = document.querySelector<HTMLElement>('.result-count');
  if (target) { target.tabIndex = -1; target.focus({preventScroll:true}); target.scrollIntoView(); }
}

function renderResults() {
  syncUrl();
  document.querySelectorAll('.dock button').forEach((btn,i)=>{
    if(i===(homeMode?0:filters.saved?3:view==='map'?2:1))btn.setAttribute('aria-current','page');
    else btn.removeAttribute('aria-current');
  });
  document.querySelector('.shortcuts')?.dispatchEvent(new Event('align'));

  document.querySelector('.clear-stay')?.remove();
  if(filters.stay&&view!=='list')document.querySelector('.filter-row>.chips')?.prepend(button(filters.stay+' min ×',()=>{filters.stay=undefined;syncUrl(true);render();},'clear-stay'));
  const activeCount=[filters.stay,filters.query,filters.date,filters.free,filters.paid,filters.open,filters.walk,filters.translated,filters.district,filters.ongoing,filters.category!=='all',...(filters.areas||[])].filter(Boolean).length;
  const resetButton=document.querySelector<HTMLButtonElement>('.filter-row .reset');
  if(resetButton)resetButton.hidden=!activeCount;
  const opener=document.querySelector<HTMLButtonElement>('.open-filter');
  if(opener){
    opener.dataset.title??=opener.textContent||'';
    opener.textContent=opener.dataset.title+(activeCount?' · '+activeCount:'');
  }
  const host = document.querySelector<HTMLElement>('#results')!; host.replaceChildren();delete host.dataset.section;
  if (storageFailed) host.append(el('p', 'notice', t().storage));
  if (loading) { host.append(el('div', 'state skeleton', t().loading)); host.setAttribute('aria-busy', 'true'); return; }
  host.setAttribute('aria-busy', 'false');
  if (error) {
    const state = el('div', 'state'); state.append(el('h2', '', t().error), el('p', '', error === 'CONFIG_REQUIRED' ? t().config : error === 'SECURE_TRANSPORT_REQUIRED' ? t().transport : t().retry), button(t().retry, () => void load(), 'primary')); host.append(state); return;
  }
  if(homeMode)return;
  if(conflictingDate(filters,seoulToday()))host.append(button({ko:'검색어와 날짜가 달라요 · 날짜 필터 해제',en:'Dates conflict · Clear date filter',ja:'日付が一致しません。日付を解除',es:'Las fechas no coinciden · Quitar fecha'}[locale],()=>chooseDate(''),'date-chip'));
  if (stale || offline) { const notice = el('div', 'notice', offline ? x().offline : x().stale); notice.append(button(x().refresh, () => void load())); host.append(notice); }
  if (locale !== 'ko'){
    const info=el('details','coverage');
    info.append(el('summary','',translationUnavailable?x().translationError:'ⓘ '+{en:'Translation',ja:'翻訳について',es:'Traducción'}[locale]),el('p','',translationCopy[locale].coverage));const menu=document.querySelector('.tool-menu');
    menu?.querySelector('.coverage')?.remove();
    (translationUnavailable||!menu?host:menu).append(info);
  }
  const available=filters.translated && locale!=='ko'?events.filter(e=>translationComplete(e,translations.get(e.id))):events;
  const now=seoulToday();
  const rank=filters.query?relevance(filters.query,translations):()=>0;
  const order = (a:CultureEvent,b:CultureEvent)=>(sort==='price'?priceRank(a)-priceRank(b):sort==='ending'?a.end.localeCompare(b.end):sort==='newest'?b.start.localeCompare(a.start):a.start.localeCompare(b.start))||rank(a,b);
  let result = filterEvents(available, filters, saved, now, translations).sort(order);
  if(filters.saved){
    if(location.hash.startsWith('#plan='))personal=1;
    const navigation=el('nav','personal-nav');
    const labels=({ko:['저장 행사','내 일정','문화일기'],en:['Saved','My plan','Diary'],ja:['保存','予定','日記'],es:['Favoritos','Mi plan','Diario']} as const)[locale];
    function section(n:number){
      personal=n;host.dataset.section=String(n);
      Array.from(navigation.children).forEach((node,index)=>node.setAttribute('aria-pressed',String(index===n)));
    }
    labels.forEach((label,n)=>navigation.append(button(label+(n===0?' · '+saved.size:''),()=>{
      if(n!==1&&location.hash.startsWith('#plan='))history.replaceState(null,'',location.pathname+location.search);
      section(n);syncUrl(true);navigation.scrollIntoView({block:'nearest'});
      if(n===2){const diary=host.querySelector<HTMLDetailsElement>('details.profile');if(diary)diary.open=true;}
    })));
    section(personal);
    const pendingDiary=el('div','profile',t().loading);
    let waitingVisit:Event|undefined;
    pendingDiary.addEventListener('record-visit',e=>waitingVisit=e);
    host.append(navigation,pendingDiary);
    pendingDiary.addEventListener('record-visit',()=>{section(2);syncUrl(true);});
    void import('./profile.ts').then(({profile})=>{
      if(!pendingDiary.isConnected)return;
      const diary=profile(events,saved,locale,translations,showDetail);
      const open=personal===2;
      diary.addEventListener('record-visit',()=>{section(2);syncUrl(true);});pendingDiary.replaceWith(diary);
      if(waitingVisit)diary.dispatchEvent(waitingVisit);
      else if(open){diary.open=true;diary.querySelector('summary')?.focus();}
    }).catch(()=>pendingDiary.replaceWith(button(t().retry,()=>renderResults())));
    const pendingPlan=el('section','itinerary',t().loading);
    host.append(pendingPlan);
    void import('./itinerary.ts').then(({itinerary})=>{
      if(!pendingPlan.isConnected)return;
      const plan=itinerary(events,saved,locale,translations,visitWindow(filters,now),filters.district,afterMinute(filters.query),filters.stay);
      if(pendingPlan.hasAttribute('data-open-course'))plan.dataset.openCourse='true';
      if(pendingPlan.hasAttribute('data-route'))plan.dataset.route='true';
      pendingPlan.replaceWith(plan);

    }).catch(()=>pendingPlan.replaceChildren(button(t().retry,()=>location.reload())));
    const ended=result.filter(e=>e.end<now);
    const current=result.filter(e=>e.end>=now);
    const endedTab=button(discovery[locale].ended+' · '+ended.length,()=>{showEnded=true;apply();},showEnded?'active':'');
    const tabs=el('div','quick');
    tabs.append(button(x().upcoming+' · '+current.length,()=>{showEnded=false;apply();},showEnded?'':'active'),endedTab);
    if(showEnded && ended.length){
      const clear={ko:'표시된 종료 행사 삭제',en:'Remove listed past events',ja:'表示中の終了イベントを削除',es:'Quitar eventos finalizados visibles'}[locale];
      tabs.append(button(clear,()=>{
        if(!confirm(clear+' ('+ended.length+')?'))return;
        const ids=new Set(ended.map(e=>e.id));
        if(!write('hiken:saved',[...saved].filter(id=>!ids.has(id)))){alert(t().storage);return;}
        for(const id of ids)saved.delete(id); showEnded=false;apply();
      }));
    }
    host.append(tabs); result=showEnded?ended:current;
  }
  if(/실내|비\s*오는|rainy day|indoors?|雨の日|屋内|lluvia|interiores|데이트|date\b|デート|pareja/i.test(filters.query))
    host.append(el('small','muted',{ko:'행사명·장소로 추정한 결과입니다. 방문 전 공식 안내를 확인하세요.',en:'Estimated from venue and title. Check the organizer’s details.',ja:'会場と名称からの推定です。公式情報をご確認ください。',es:'Estimación por lugar y título. Consulta al organizador.'}[locale]));
  if(view==='list'&&!(filters.saved&&showEnded)){
    const label={ko:'운영시간 기준 관람 가능',en:'Fits opening hours',ja:'開館時間内に滞在可能',es:'Según horario de apertura'}[locale];
    const stay=el('select','stay-filter');
    stay.setAttribute('aria-label',label);
    stay.append(new Option(({ko:'관람 시간',en:'Duration',ja:'滞在時間',es:'Duración'}[locale]),''));
    for(const n of stays)stay.append(new Option(n+({ko:'분',en:' min',ja:'分',es:' min'}[locale]),String(n)));
    stay.value=filters.stay?String(filters.stay):'';
    stay.onchange=()=>{filters.autoStay=false;filters.stay=Number(stay.value)||undefined;
      const field=document.querySelector<HTMLInputElement>('input[type=search]');if(field)field.value=filters.query;
      apply();host.querySelector<HTMLElement>('.stay-filter')?.focus();};
    host.append(stay);
  }
  currentList=result;
  const count = el('p', 'result-count', `${result.length.toLocaleString(locale)} ${t().count}`); count.tabIndex=-1; count.setAttribute('role', 'status'); host.append(count);
  if (view === 'calendar') renderCalendar(host, locale, filters.saved?available.filter(e=>(e.end<now)===showEnded):available, filters, saved, translations, month, renderResults, chooseDate);
  if(view==='map'){
    const modes=el('div','choices map-modes');
    const [all,plan]={ko:['전체','일정 지도'],en:['All','Itinerary'],ja:['全体','旅程'],es:['Todos','Itinerario']}[locale] as [string,string];
    const toggle=(save:boolean)=>{
      if(!save)personal=0;
      filters={...parseState('').filters,saved:save};showEnded=false;page=1;syncUrl(true);render();
    };
    modes.append(button(all,()=>toggle(false)),button(t().saved,()=>toggle(true)),button(plan,()=>{
      view='list';personal=1;toggle(true);const el=document.querySelector<HTMLDetailsElement>('.route-map');
      if(el)el.open=true;else document.querySelector(".itinerary")?.setAttribute("data-route","true");
      (el||document.querySelector('.itinerary'))?.scrollIntoView({block:'center'});
    }));
    host.prepend(modes);
  }
  if(!result.length && filters.saved && !saved.size && !document.querySelector('.visit')){
    const empty=el('div','state');
    empty.append(el('p','',{ko:'아직 저장한 행사가 없어요. 마음에 드는 행사의 ♡를 눌러 보세요.',en:'No saved events yet. Tap ♡ to save an event.',ja:'保存したイベントはありません。♡で保存できます。',es:'Aún no hay eventos guardados. Pulsa ♡ para guardar uno.'}[locale]),
    button(t().explore,reset,'primary'));host.append(empty);return;
  }
  if (!result.length && filters.saved && !saved.size && document.querySelector('.visit'))return;
  if (!result.length) { const empty = el('div', 'state'); empty.append(el('h3', '', t().empty), el('p', '', t().emptyHint), button(t().reset, reset, 'primary')); if(!filters.saved){
      const max=limitMatch(filters.query);
      const variants:[string,Filters][]=[
        [t().free,{...filters,free:false,query:filters.query.replace(/무료|free|無料|gratis|gratuitas?/gi,' ').trim()}],
        [t().district,{...filters,district:'',areas:[]}],
        [t().paid,{...filters,paid:false}],
        [t().date,{...filters,date:'',until:''}],
        [(filters.stay||0)+' min',{...filters,stay:undefined}]
      ];
      if(max){
        const query=filters.query.replace(max[0],'').trim(),stay=Number(max[1]||max[2]);
        empty.append(el('p','',{ko:'소요 시간이 명시된 행사만 검색합니다.',en:'Only events with a stated running time.',ja:'所要時間が明記されたイベントのみ対象です。',es:'Solo eventos con duración indicada.'}[locale]));
        variants.unshift([max[0],{...filters,query}]);
        const alternative={...filters,query,stay,autoStay:true};
        const count=filterEvents(available,alternative,saved,now,translations).length;
        if(count&&stays.includes(stay))empty.append(button({ko:'관람 가능',en:'Visit for',ja:'滞在可能',es:'Visita de'}[locale]+' '+stay+' min · '+count,()=>{filters=alternative;page=1;syncUrl(true);render();},'visit-instead'));
      }
      for(const [name,variant] of variants){
        const count=filterEvents(available,variant,saved,now,translations).length;
        if(count&&name!=='0 min')empty.append(button(name+' × · '+count,()=>{filters=variant;page=1;syncUrl(true);render();},'relax'));
      }
    }
    if(filters.query && activeCount>1){
      empty.append(button({ko:'검색어만 유지',en:'Search without filters',ja:'検索語だけで探す',es:'Buscar sin filtros'}[locale],()=>{
        filters={...parseState('').filters,query:filters.query,saved:filters.saved};page=1;syncUrl(true);render();
      }));
    }
    if(filters.query){
      const options=new Set(filters.query.trim().split(/\s+/));
      for(const term of [...options].slice(0,4)){
        if(options.size>1 && filterEvents(available,{...filters,query:term},saved,now,translations).length)
          empty.append(button(term+' ↗',()=>{filters.query=term;page=1;syncUrl(true);render();}));
      }
    }
    host.append(empty); return; }
  if (view === 'map') {
    const today=now;
    const allAreas=filters.district ? filterEvents(available,{...filters,district:''},saved,today,translations)
      .filter(e=>!filters.saved || (e.end<today)===showEnded).sort(order) : result;
    const loadingMap=el('p','muted',t().loading);
    host.append(loadingMap);
    void Promise.all([import('./boundaries.ts'),import('./event-map.ts')]).then(([{boundaries},{eventMap}])=>{
      if(!loadingMap.isConnected)return;
      loadingMap.replaceWith(eventMap(boundaries,allAreas,locale,translations,filters.district,showDetail,key=>{
      filters.district=key;
      page=1;syncUrl(true);render();document.querySelector('#results')?.scrollIntoView();
    },saved,bookmark,area=>{
      filters={...parseState('').filters,saved:true,district:area,date:filters.date,until:filters.until};
      view='list';personal=1;showEnded=false;page=1;syncUrl(true);render();
      document.querySelector('.itinerary')?.setAttribute('data-open-course','true');
    }));
    if(nearbyQuery(filters.query)){
      const near=host.querySelector('.locate');
      near?.classList.add('primary');
      near?.scrollIntoView({block:'center'});
    }
    }).catch(()=>loadingMap.replaceWith(button(t().retry,()=>location.reload())));

    return;
  }
  const grid = el('div', 'event-grid');
  const modes=el('div','formats');
  const choices={ko:['포스터','목록형'],en:['Posters','Compact'],ja:['ポスター','リスト'],es:['Carteles','Compacta']}[locale];
  let compact=read('hiken:compact')??matchMedia('(max-width:700px)').matches;
  function paint(){
    grid.classList.toggle('compact',!!compact);
    Array.from(modes.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(compact))));
  }
  choices.forEach((name,i)=>{
    const option=button(i?'☰':'▦',()=>{compact=i===1;write('hiken:compact',compact);paint();});
    option.title=name;option.setAttribute('aria-label',name);modes.append(option);
  });
  paint();
  const stayControl=host.querySelector('.stay-filter');
  if(stayControl&&!filters.saved){
    const strip=el('div','list-options');count.before(strip);strip.append(count,stayControl,modes);
  }else host.append(modes); const pages = Math.ceil(result.length / 12); page = Math.min(page, pages); syncUrl();
  const visited=new Set(entries(read('hiken:journal')).filter(row=>row.date).map(row=>row.id));
  const after=afterMinute(filters.query),windowDates=visitWindow(filters,now);
  const shown=result.slice((page-1)*12,page*12);
  shown.forEach(e => grid.append(eventCard(e, locale, translations, saved, bookmark, showDetail,visitDay(e,filters,now,windowDates,after),visited.has(slug(e)),after,windowDates.until,filters.stay))); host.append(grid);
  const needle=filters.query.trim().toLowerCase();
  if(needle)for(const link of grid.querySelectorAll('h3 a,.venue')){
    const text=link.textContent||'',at=text.toLowerCase().indexOf(needle);
    if(at>=0)link.replaceChildren(text.slice(0,at),el('mark','',text.slice(at,at+needle.length)),text.slice(at+needle.length));
  }
  void import('./compare.ts').then(({compare})=>{if(grid.isConnected)compare(host,grid,shown,events,locale,translations,showDetail,ids=>{
    const combined=new Set([...saved,...ids]);
    if(combined.size>500){alert(x().saveLimit);return false;}
    write('hiken:saved',[...combined]);
    if(storageFailed){alert(t().storage);return false;}
    ids.forEach(id=>saved.add(id));render();return true;
  },windowDates,after,filters.stay);}).catch(()=>{if(grid.isConnected)host.append(button(t().retry,()=>renderResults()));});
  if (pages > 1) {
    const nav = el('nav', 'pagination'); nav.setAttribute('aria-label', t().page);
    const prev = button(`← ${t().previous}`, () => { page--; syncUrl(true);renderResults(); focusResults(); }); prev.disabled = page === 1;
    const next = button(`${t().next} →`, () => { page++; syncUrl(true);renderResults(); focusResults(); }); next.disabled = page === pages;
    nav.append(prev, el('span', '', `${page} / ${pages}`), next); host.append(nav);
  }
  if (updated) host.append(el('p', 'updated', `${t().updated} · ${new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(new Date(updated))} (KST)`));
  if (partial) host.append(el('p', 'quality-note', x().invalidData));
}
let layoutObserver:ResizeObserver|undefined;
let healthObserver:IntersectionObserver|undefined;
function render() {
  layoutObserver?.disconnect();
  app.classList.toggle('home-mode',homeMode);
  document.documentElement.lang = locale; document.title = `${t().brand} · Hiken`; app.replaceChildren();
  const skip = el('a', 'skip', t().explore); skip.href = '#discover';skip.onclick=()=>{exploreMode();renderResults();};
  const header = el('header'); const nav = el('nav', 'shell topbar'); nav.setAttribute('aria-label', t().brand);
  const logo = el('a', 'logo'); logo.href = '/?lang='+locale; logo.append(el('span', 'seal', '서\n울'), el('strong', '', t().brand));
  const links = el('div', 'nav-links');
  const navLabels = { ko: ['행사 찾기', '저장한 행사'], en: ['Explore', 'Saved'], ja: ['イベント', '保存済み'], es: ['Explorar', 'Guardados'] } as const;
  const explore = button(navLabels[locale][0], () => { exploreMode(); filters.saved = false;view='list'; page = 1;syncUrl(true); render(); document.querySelector('#discover')?.scrollIntoView(); }, !homeMode&&!filters.saved ? 'nav-active' : ''); explore.setAttribute('aria-label', t().explore);
  const savedButton = button(`♡ ${navLabels[locale][1]}`, () => { exploreMode();view='list';personal=0;const next=!filters.saved;showEnded=false; filters = {query:'',category:'all',district:'',date:'',ongoing:false,free:false,saved:next}; page = 1;syncUrl(true); render(); document.querySelector('#discover')?.scrollIntoView(); }, filters.saved ? 'nav-active' : ''); savedButton.setAttribute('aria-label', t().saved); savedButton.setAttribute('aria-pressed', String(filters.saved));
  const lang = el('select'); lang.id = 'language'; lang.setAttribute('aria-label', t().language);
  const names = { ko: '한국어', en: 'English', ja: '日本語', es: 'Español' };
  locales.forEach(code => { const opt = el('option', '', names[code]); opt.value = code; opt.selected = code === locale; lang.append(opt); });
  lang.addEventListener('change', () => {
    locale = lang.value as Locale;
    if(locale==='ko')filters.translated=false;
    write('hiken:locale', locale);
    history.replaceState(null, '', currentPath()+((filters.saved && location.hash.startsWith('#plan='))||location.hash.startsWith('#compare=')?location.hash:''));
    translations = new Map(); page = 1; render(); void load();
  });
  links.append(explore, savedButton); nav.append(logo, links,modeButton(locale), lang); header.append(nav);
  const main = el('main', 'shell'); const hero = el('section', 'hero'); const copy = el('div', 'hero-copy');
  const today=seoulToday();
  const current=events.filter(e=>e.end>=today);
  main.append(hero);
  const {stats,browse}=buildHero(hero,copy,explore,locale,homeMode?current:[],today,translations,showDetail);
  if(homeMode && !loading && !error){
    stats.querySelectorAll('button').forEach((node,i)=>node.onclick=()=>{
      exploreMode();filters={...parseState('').filters,date:i===0?today:'',stay:i===0?60:undefined,free:i===1};view=i===2?'map':'list';page=1;syncUrl(true);render();focusResults();
    });
    main.append(stats);
    if(stale||offline)main.append(button(offline?x().offline:x().stale,()=>void load(),'notice'));
  }
  if (homeMode && !loading && !error) {
    const placeholder=el('div'); placeholder.id='shelf'; main.append(placeholder);
  }
  main.append(collectionsPanel(locale,(theme,name)=>{
      exploreMode();
      filters={...parseState('').filters,query:theme==='ending'||theme==='starting'?name:''};
      if(theme==='free')filters.free=true;
      if(theme==='today') filters.date=today;
      if(theme==='weekend')Object.assign(filters,weekend(today));
      view='list';sort=theme==='starting'?'starting':'ending';page=1;syncUrl(true);render();scrollTo(0,0);
  },()=>{
    savedButton.click();document.querySelector<HTMLButtonElement>('.personal-nav button:nth-child(2)')?.click();const el=document.querySelector<HTMLDetailsElement>('.course');
    if(el){el.open=true;el.scrollIntoView({block:'center'});}else document.querySelector('.itinerary')?.setAttribute('data-open-course','true');
  }));
  const discover = el('section', 'discover'); discover.id = 'discover'; discover.tabIndex = -1;
  const search = el('form', 'search'); search.setAttribute('role', 'search');
  const input = el('input'); input.type = 'search'; input.value = filters.query; input.placeholder = {ko:'행사·장소 검색',en:'Event or place',ja:'イベント・場所',es:'Evento o lugar'}[locale]; input.maxLength = 120; input.setAttribute('aria-label', t().search);
  const suggestions = el('datalist'); suggestions.id='suggestions'; input.setAttribute('list',suggestions.id);
  const stored = read('hiken:queries');
  let queries = Array.isArray(stored) ? stored.filter((q):q is string=>typeof q==='string').slice(0,6) : [];
  const clearQueries=button({ko:'검색 기록 지우기',en:'Clear searches',ja:'検索履歴を削除',es:'Borrar búsquedas'}[locale],()=>{
    queries=[]; write('hiken:queries',queries); suggest();
  },'query-clear');
  const historyList=el('div','chips');
  function suggest(){
    clearQueries.hidden=!queries.length;
    historyList.replaceChildren(...queries.map(term=>button(term+' ×',()=>{
      queries=queries.filter(q=>q!==term);write('hiken:queries',queries);suggest();
    })));
    const options=[...queries,t().free+' '+t().performance,t().today+' '+t().exhibition,
      ...new Set(events.map(e=>districtName(e.district,locale)))];
    suggestions.replaceChildren(...options.map(v=>{const o=el('option');o.value=v;return o;}));
  }
  suggest();
  const complete=autocomplete(input,suggestions,events,translations,locale,suggest);
  let searchFrame=0;
  input.addEventListener('input', ev => { if((ev as InputEvent).isComposing)return;
    Object.assign(filters,changeQuery(input.value,filters));
    cancelAnimationFrame(searchFrame);
    searchFrame=requestAnimationFrame(()=>{if(input.isConnected){complete();apply(false);}}); });
  const submit = el('button', 'primary', `${t().searchButton} ↗`); submit.type = 'submit'; search.addEventListener('submit', ev => { ev.preventDefault(); cancelAnimationFrame(searchFrame); filters.query = input.value.trim();
    if(filters.query){queries=[...new Set([filters.query,...queries])].slice(0,6);write('hiken:queries',queries);suggest();}
    if(input.value.trim())Object.assign(filters,changeQuery(input.value.trim(),filters));input.value=filters.query;
    if(nearbyQuery(filters.query)){
      view='map';exploreMode();page=1;syncUrl(true);render();document.querySelector('#results')?.scrollIntoView();return;
    }
    apply(); discover.scrollIntoView(); }); search.append(input, submit);
  const tabs = el('div', 'categories');

  (['all', 'exhibition', 'performance', 'festival'] as Category[]).forEach(category => {
    const b = button(category==='festival'?{ko:'축제·체험',en:'Festivals',ja:'祭り・体験',es:'Festivales'}[locale]:t()[category], () => { filters.category = category; for (const node of tabs.children) { node.classList.toggle('active', node === b); node.setAttribute('aria-pressed',String(node === b)); } apply(); }, filters.category === category ? 'active' : ''); b.setAttribute('aria-pressed', String(filters.category === category)); b.prepend(icon(category));tabs.append(b);
  });
  const quick = el('div','quick');
  const labels = {ko:['내일','주말'],en:['Tomorrow','Weekend'],ja:['明日','週末'],es:['Mañana','Finde']} as const;
  const range = weekend(today);
  for (const [text,day,end] of [[t().today,today,''],[labels[locale][0],addDays(today,1),''],[labels[locale][1],range.date,range.until]] as const) {
    const active = filters.date === day && (filters.until || '') === end;
    const b = button(text, () => { chooseDate(active ? '' : day,active ? '' : end); document.querySelector('#discover')?.scrollIntoView(); },active?'active':'');
    b.setAttribute('aria-pressed',String(active)); quick.append(b);
  }
  const free = button(t().free, () => { exploreMode();filters.free = !filters.free;filters.paid=false; page=1; syncUrl(true);render(); document.querySelector('#discover')?.scrollIntoView(); },filters.free?'active':'');
  free.setAttribute('aria-pressed',String(filters.free)); quick.append(free);
  const bar = el('div', 'section-bar'); bar.append(el('h2', '', filters.saved ? t().saved : t().results));
  const sortSelect = el('select','result-sort'); sortSelect.setAttribute('aria-label', x().sort);
  for (const key of ['ending', 'starting', 'newest','price'] as const) { const option = el('option', '', ({ending:['종료순','Ending','終了順','Fin'],starting:['시작순','Starting','開始順','Inicio'],newest:['최신순','Newest','新着順','Nuevos'],price:['최저가순','Price','価格順','Precio']}[key][['ko','en','ja','es'].indexOf(locale)]||x().sort)); option.title=key==='price'?option.text:x()[key];option.value = key; option.selected = sort === key; sortSelect.append(option); }
  sortSelect.addEventListener('change', () => { sort = sortSelect.value as typeof sort; apply(); }); bar.append(sortSelect);
  const views = el('div', 'view-toggle'); (['list', 'calendar', 'map'] as const).forEach(v => { const b = button(v === 'map' ? discovery[locale].map : t()[v], () => { view = v; for (const node of views.children) { node.classList.toggle("active",node === b); node.setAttribute("aria-pressed",String(node === b)); } apply(); }, view === v ? 'active' : ''); b.setAttribute('aria-pressed', String(view === v)); views.append(b); }); bar.append(views);
  const tools=searchTools(locale,currentPath,path=>{
    ({filters,view,sort,page,month,showEnded}=parseState(path.slice(1)));syncUrl(true);render();
  });
  const controls=filterPanel(locale,filters,tools,draft=>filterEvents(events,draft,saved,today,translations)
    .filter(e=>(!draft.translated||translationComplete(e,translations.get(e.id)))&&(!draft.saved||(e.end<today)===showEnded)).length,next=>{
      filters=next;page=1;if(next.date)month=new Date(next.date.slice(0,7)+'-01T00:00:00Z');syncUrl(true);render();
    },reset);
  const results = el('div'); results.id = 'results'; copy.append(search,suggestions,quick,browse);tools.append(clearQueries,historyList);
  controls.querySelector('.open-filter')?.after(sortSelect);
  if(filters.saved){
    const group=el('details','saved-tools');
    group.append(el('summary','',controls.querySelector('.open-filter')!.textContent||t().search),tabs,controls,bar);discover.append(group);
  }else{
    const shortcuts=el('div','shortcuts');
    shortcuts.append(tabs);discover.append(shortcuts,controls);
    const trigger=controls.querySelector('.open-filter')!;
    const align=()=>{
      if(matchMedia('(max-width:760px)').matches&&!homeMode){
        if(quick.parentElement!==shortcuts){shortcuts.prepend(quick);shortcuts.append(trigger);}
      }else if(quick.parentElement!==copy){browse.before(quick);controls.prepend(trigger);}
    };
    align();
    shortcuts.addEventListener('align',align);
    const sizes=new ResizeObserver(align);sizes.observe(shortcuts);
    layoutObserver?.disconnect();layoutObserver=sizes;
  }
  if (filters.date) discover.append(button(formatted(filters.date) + (filters.until && filters.until !== filters.date ? ' – ' + formatted(filters.until) : '') + ' ×', () => chooseDate(''), 'date-chip'));
  if(!filters.saved)discover.append(bar);discover.append(results); main.append(discover);
  const footer = el('footer', 'shell footer'); const source = el('a', '', `${t().source} ↗`); source.href = 'https://data.seoul.go.kr/dataList/OA-23041/S/1/datasetView.do'; source.target = '_blank'; source.rel = 'noopener noreferrer';
  const statusPanel=el('div','service-info');
  const observer=new IntersectionObserver(([entry])=>{
    if(!entry?.isIntersecting)return;
    observer.disconnect();
    void import('./health.ts').then(({showHealth,translationStatusPanel})=>{
      if(!statusPanel.isConnected)return;
      showHealth(statusPanel,locale,current,translations,today,error?'':updated,stale,offline,partial,showDetail);
      statusPanel.append(translationStatusPanel(locale));
    }).catch(()=>statusPanel.append(button(t().retry,()=>location.reload())));
  },{rootMargin:'200px'});
  healthObserver?.disconnect();healthObserver=observer;observer.observe(statusPanel);
  const clearCache=button({ko:'오프라인 행사만 삭제',en:'Clear offline events only',ja:'オフラインイベントのみ削除',es:'Borrar solo eventos sin conexión'}[locale],async()=>{
    if(!confirm(clearCache.textContent+'?'))return;
    const ok=await offlineData(null).catch(()=>false);
    clearCache.textContent=ok?{ko:'삭제 완료',ja:'削除済み',en:'Cleared',es:'Borrados'}[locale]:t().retry;
  },'clear-offline');
  footer.append(statusPanel,clearCache, el('strong', '', t().footer), source, el('p', '', translationCopy[locale].note), el('p', '', translationCopy[locale].privacy), el('small', '', `© ${new Date().getFullYear()} Hiken · Seoul · ${x().sourceNote}`));
  const feedback = el('div','feedback'); feedback.id='feedback'; feedback.setAttribute('role','status');
  const dock = el('nav','dock');
  const [home,top] = {ko:['홈','맨 위로'],en:['Home','Back to top'],ja:['ホーム','先頭へ'],es:['Inicio','Subir']}[locale] as [string,string];
  const go = (next:'list'|'map') => {
    exploreMode();filters.saved=false; view=next; page=1; syncUrl(true);render();
    document.querySelector('#discover')?.scrollIntoView();
  };
  dock.append(button(home,()=>{ homeMode=true;({filters,view,sort,page,month,showEnded}=parseState(''));historyMode=false;syncUrl(true);render();scrollTo(0,0); }),
    button(navLabels[locale][0],()=>go('list')), button(discovery[locale].map,()=>go('map')),
    button(navLabels[locale][1],()=>{view='list'; if(!filters.saved)savedButton.click();else{render();document.querySelector('#discover')?.scrollIntoView();}}));

  (['home','search','map','saved'] as const).forEach((key,i)=>dock.children[i]?.prepend(icon(key)));
  const help=el('details','install');
  const [install,instructions]={
    ko:['홈 화면에 추가','브라우저의 설치 또는 공유 메뉴에서 홈 화면에 추가를 선택하세요. 오프라인에서는 최근 불러온 행사와 이 기기의 일정을 볼 수 있습니다.'],
    en:['Add to home screen','Use Install or Add to Home Screen in the browser menu or Share sheet. Offline access uses the last loaded events and local itinerary.'],
    ja:['ホーム画面に追加','ブラウザのインストールまたは共有メニューから追加できます。オフラインでは前回のデータと旅程を表示します。'],
    es:['Añadir a inicio','Usa Instalar o Añadir a inicio en el menú del navegador o en Compartir. Sin conexión se muestran los últimos eventos y tu itinerario.']
  }[locale] as [string,string];
  help.append(el('summary','',install),el('p','',instructions));
  footer.append(help);

  const clearLabel={ko:'이 브라우저의 저장 행사·일정·문화생활·검색 기록·설정 모두 삭제',en:'Delete saved events, visits, diary, searches and settings on this browser',ja:'このブラウザの保存・旅程・文化日記・検索履歴・設定を削除',es:'Borrar eventos guardados, itinerario, diario, búsquedas y ajustes del navegador'}[locale];
  footer.append(button(clearLabel,()=>{
    if(confirm(clearLabel+'?')){
      if(clearPersonalData())location.replace('/');
      else alert(t().storage);
    }
  },'clear-data'));
  footer.append(button('↑ '+top,()=>scrollTo(0,0)));
  if(error || loading)app.classList.remove('home-mode');
  app.append(skip, header, main, footer, feedback,dock); updateShelf(); renderResults();
}
function usePayload(value: unknown, fromOffline = false): boolean {
  if (!value || typeof value !== 'object') return false;
  const p = value as Record<string, unknown>;
  if (!Array.isArray(p.events) || !p.events.length || p.events.length>30000 || !p.events.every(isCultureEvent) || typeof p.updatedAt !== 'string' || !Number.isFinite(Date.parse(p.updatedAt))) return false;
  const age = Date.now() - Date.parse(p.updatedAt);
  if (age < -60_000 || age > 7 * 86400000) return false;
  events = p.events;
  if (!fromOffline && !p.stale && reconcileSaved(saved, events)) write('hiken:saved', [...saved]);
  translations = p.locale === locale && locale !== 'ko' ? readTranslations(p.translations) : new Map(); translationUnavailable = p.translationStatus === 'unavailable'; updated = p.updatedAt; partial = p.partial === true; stale = p.stale === true; offline = fromOffline; return true;
}
let request:AbortController|undefined;
async function load() {
  request?.abort();request=new AbortController();
  const version = ++loadVersion, requestedLocale = locale;
  loading = true; error = ''; renderResults();
  try {
    const response = await fetch(`/api/getEvents?lang=${requestedLocale}`, { cache: 'no-cache', signal: AbortSignal.any([request.signal,AbortSignal.timeout(55_000)]), headers: { Accept: 'application/json' } });
    const data: unknown = await response.json();
    if (version !== loadVersion) return;
    if (!data || typeof data !== 'object') throw new Error('INVALID_DATA');
    const payload = data as Record<string, unknown>;
    if (!response.ok) throw new Error(typeof payload.error === 'string' ? payload.error : 'UPSTREAM_ERROR');
    if (!usePayload(payload)) throw new Error('INVALID_DATA');
    await offlineData(payload, requestedLocale).catch(() => undefined);
  } catch (e) {
    if(version!==loadVersion)return;
    const cached = await offlineData(undefined, requestedLocale).catch(() => undefined);
    if (version !== loadVersion) return;
    if (!usePayload(cached, true)) error = e instanceof Error ? e.message : 'UPSTREAM_ERROR';
  }
  finally { if (version === loadVersion) { loading = false; render(); } }
}
window.addEventListener('storage',event=>{
 if(event.key!=='hiken:saved'&&event.key!==null)return;
 const ids=read('hiken:saved');
 saved.clear();
 if(Array.isArray(ids))for(const id of ids.slice(0,500))if(typeof id==='string')saved.add(id);
 if(document.querySelector('dialog[open],.journal-edit,.visit :focus,.course :focus')){
   const note=document.querySelector('#feedback');
   if(note)note.textContent={ko:'다른 탭에서 저장 목록 변경 · 새로고침해 주세요.',en:'Saved events changed. Reload to update.',ja:'保存リストが変更されました。再読み込みしてください。',es:'Favoritos modificados. Vuelve a cargar.'}[locale];
   return;
 }
 updateShelf();renderResults();
});
window.addEventListener('popstate',()=>{
  const id=location.pathname.split('/events/')[1];
  if(id){
    const e=events.find(e=>slug(e)===id);
    if(e)showDetail(e);
    return;
  }
  const dialog=document.querySelector('dialog[open]');
  if(dialog instanceof HTMLDialogElement)dialog.close();
  const previous=currentPath();
  restore();
  const lang=new URLSearchParams(location.search).get('lang') as Locale;
  if(locales.includes(lang) && lang!==locale){
    locale=lang; translations=new Map(); render(); void load();
  }else if(previous!==currentPath() || location.hash.startsWith('#plan='))render();
});
render();
void load().then(()=>{
  const id=location.pathname.match(/^\/events\/([a-f0-9]{16})$/)?.[1];
  if(!id && (view==='map'||location.hash.startsWith('#plan=')))document.querySelector('#results')?.scrollIntoView();
  if(id){ const event=events.find(e=>slug(e)===id); if(event) showDetail(event); }
});
if('serviceWorker' in navigator){
 const initial=navigator.serviceWorker.controller;
 if(initial)navigator.serviceWorker.addEventListener('controllerchange',()=>{
   const refresh=button({ko:'새 버전 사용 · 새로고침',en:'Update available · Reload',ja:'新しいバージョン・再読み込み',es:'Nueva versión · Actualizar'}[locale],()=>location.reload(),'primary update-ready');
   document.body.append(refresh);
 },{once:true});
 void navigator.serviceWorker.register('/service-worker.js').catch(()=>undefined);
}

let tick=Math.floor(Date.now()/60000), renderedDay=seoulToday();
function refreshTime(){
 const next=Math.floor(Date.now()/60000);
 if(document.hidden||next===tick||loading||document.querySelector('dialog[open],.visit :focus,.course :focus'))return;
 const day=seoulToday();
 if(day!==renderedDay){
   renderedDay=day;
   void load();
 }else if(homeMode&&!document.querySelector('.shelf :focus,.shelf details[open]')){
   updateShelf();
 }else if(!homeMode&&!filters.saved&&view==='list'&&!document.querySelector('#results :focus')){
   if(filters.stay||filters.open||/지금|open now|営業中|abierto ahora/i.test(filters.query))renderResults();
   else document.querySelectorAll('.time-status,.card-plan').forEach(node=>node.dispatchEvent(new Event('refresh-time')));
 }
 tick=next;
}
document.addEventListener('visibilitychange',refreshTime);
window.setInterval(refreshTime,30000);
let scrollFrame=false;
window.addEventListener('scroll',()=>{
 if(scrollFrame)return;
 scrollFrame=true;
 requestAnimationFrame(()=>{
  document.querySelector('.hero')?.classList.toggle('folded',scrollY>180);
  scrollFrame=false;
 });
},{passive:true});

window.addEventListener('online',()=>{
 if(loading||!(offline||error||stale))return;
 if(document.querySelector('dialog[open],.journal-edit,.visit :focus,.course :focus,.daily :focus')){
   document.body.append(button(x().refresh,()=>location.reload(),'primary update-ready'));
 }else void load();
});
