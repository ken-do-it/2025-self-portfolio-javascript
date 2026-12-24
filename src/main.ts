import {applyState} from './app-state.ts';
import {afterMinute, visitDay, visitWindow} from './query.ts';
import {icon} from './appearance.ts';
import {recentKeys, shelf} from './discovery.ts';
import {parseState, searchPath} from './navigation.ts';
import {slug, pathFor} from './share.ts';
import {read, write, storageFailed} from './preferences.ts';
import {seoulToday, isCultureEvent} from './events.ts';
import {el, button} from './dom.ts';
import {offlineData} from './offline.ts';
import type {CultureEvent} from './events.ts';
import {locales} from './i18n.ts';
import type {Locale} from './i18n.ts';
import {displayEvent, readTranslations} from './translations.ts';
import {reconcileSaved} from './saved.ts';
import {app, saved, ui, t, x} from './app-state.ts';
import type {Actions} from './app-state.ts';

import {listChanged,renderResultsView} from './results.ts';
import {renderView} from './layout.ts';
let loadVersion=0;
const actions:Actions={render, renderResults, reset, apply, syncUrl, currentPath, showDetail, load, chooseDate, bookmark, focusResults, exploreMode, updateShelf};
function render(){renderView(actions);}
function renderResults(){renderResultsView(actions);}
function reset() { exploreMode(); ui._filters=parseState('').filters; ui._page = 1; render(); }
function apply(push=true) { exploreMode(); ui._page = 1; syncUrl(push);renderResults(); }


function hasSearch(){
  const params=new URLSearchParams(location.search);
  return ['stay','areas','paid','open','walk','view','q','free','category','date','district','translated','saved','sort','page','month'].some(k=>params.has(k));
}
function exploreMode(){
  ui._homeMode=false;
  app.classList.remove('home-mode');
}
const sections=['saved','plan','diary'];

function currentPath(){
  const path=searchPath({filters:ui._filters,view:ui._view,sort:ui._sort,month:ui._month,page:ui._page,showEnded:ui._showEnded},ui._locale);
  if(ui._filters.saved)return path+"&tab="+sections[ui._personal];
  return !ui._homeMode && !path.includes('&')?path+'&view=list':path;
}
function restore(){
 ui._personal=location.hash.startsWith('#plan=')?1:Math.max(0,sections.indexOf(new URLSearchParams(location.search).get('tab')||''));
 ui._homeMode=!hasSearch(); applyState(parseState(location.search)); }
restore();
function syncUrl(push=false){
  if(ui._loading || location.pathname.startsWith('/events/'))return;
  const path=currentPath();
  if(location.hash.startsWith('#compare=')){history.replaceState(null,'',path+location.hash);return;}
  if(location.pathname+location.search===path)return;
  if(ui._filters.saved && location.hash.startsWith('#plan=')){history.replaceState(null,'',path+location.hash);return;}
  if(push)history.pushState(null,'',path);
  else history.replaceState(null,'',path);
}


function updateShelf() {
  const host = document.getElementById('shelf');
  if (!ui._homeMode || !host || ui._loading || ui._error) return;
  const next = shelf(ui._events,saved,ui._recent,ui._locale,ui._translations,seoulToday(),showDetail,id=>{
    ui._recent=id?ui._recent.filter(key=>key!==id):[]; write('hiken:recent',ui._recent); updateShelf();
  },ui._historyMode,mode=>{
    ui._historyMode=mode; updateShelf();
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
  if (ui._filters.saved || storageFailed) renderResults();
}

let detailRequest=0;
async function showDetail(event: CultureEvent,preferred=ui._filters.stay,plan=false) {
  const id=++detailRequest,href=location.href;
  const module=await import('./event-detail.ts').catch(()=>null);
  if(id!==detailRequest||location.href!==href)return;
  if(!module){document.body.append(button(t().retry,()=>location.reload(),'primary update-ready'));return;}
  const {showEventDetail,attachPlan}=module;
  const previousY=window.scrollY;
  const opener=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const fromShelf=opener?.closest('.suggestion,.pick');
  ui._recent=recentKeys(ui._recent,slug(event)); write('hiken:recent',ui._recent);
  const requested=visitDay(event,ui._filters,seoulToday());
  const date=requested&&(ui._filters.date||visitWindow(ui._filters,seoulToday()).until)?requested:'';
  const path=location.pathname===pathFor(event,ui._locale).split('?')[0]?location.pathname+location.search:
    pathFor(event,ui._locale)+(date?(ui._locale==='ko'?'?':'&')+'date='+date:'');
  if(location.pathname.startsWith('/events/')) history.replaceState(history.state,'',path);
  else history.pushState({detail:true},'',path);
  document.title = displayEvent(event,ui._translations.get(event.id)).title + ' · Hiken';
  const day=seoulToday();
  const related=ui._events.filter(e=>e.id!==event.id && e.district===event.district && e.end>=day).sort((a,b)=>Number(b.place===event.place)-Number(a.place===event.place)).slice(0,3)
    .map(e=>({title:displayEvent(e,ui._translations.get(e.id)).title,open:()=>showDetail(e)}));
  const dialog=showEventDetail(event,ui._locale,ui._translations.get(event.id),related);
  if(ui._updated)dialog.querySelector('.program')?.after(el('small','muted',t().updated+' · '+new Date(ui._updated).toLocaleString(ui._locale,{timeZone:'Asia/Seoul'})+' KST'));
  const index=ui._currentList.findIndex(row=>row.id===event.id);
  if(index>=0&&!ui._homeMode&&ui._view==='list'){
    const nav=el('nav','event-pager');
    const labels=({ko:['← 이전 행사','다음 행사 →'],en:['← Previous','Next →'],ja:['← 前へ','次へ →'],es:['← Anterior','Siguiente →']} as const)[ui._locale];
    for(const offset of [-1,1]){
      const other=ui._currentList[index+offset];
      if(other)nav.append(button(labels[offset<0?0:1],()=>{dialog.close();showDetail(other);}));
    }
    dialog.append(nav);
  }
  const fav=button('',()=>{
    bookmark(event,fav);
    sync();
    if(!ui._filters.saved){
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
  attachPlan(dialog,event,requested,ui._locale,()=>{if(ui._filters.saved)renderResults();},afterMinute(ui._filters.query),visitWindow(ui._filters,seoulToday()).until,preferred);
  if(plan){
    const fold=dialog.querySelector<HTMLDetailsElement>('.visit-section');
    if(fold){fold.open=true;fold.querySelector('input')?.focus();fold.scrollIntoView({block:'center'});}
  }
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
  exploreMode(); ui._filters.ongoing = false; ui._filters.until = until;
  ui._filters.date = day;
  if (day) ui._month = new Date(day.slice(0,7) + '-01T00:00:00Z');
  ui._page = 1; syncUrl(true);render();
}
function focusResults() {
  const target = document.querySelector<HTMLElement>('.result-count');
  if (target) { target.tabIndex = -1; target.focus({preventScroll:true}); target.scrollIntoView(); }
}

function usePayload(value: unknown, fromOffline = false): boolean {
  if (!value || typeof value !== 'object') return false;
  const p = value as Record<string, unknown>;
  if (!Array.isArray(p.events) || !p.events.length || p.events.length>30000 || !p.events.every(isCultureEvent) || typeof p.updatedAt !== 'string' || !Number.isFinite(Date.parse(p.updatedAt))) return false;
  const age = Date.now() - Date.parse(p.updatedAt);
  if (age < -60_000 || age > 7 * 86400000) return false;
  ui._events = p.events;
  if (!fromOffline && !p.stale && reconcileSaved(saved, ui._events)) write('hiken:saved', [...saved]);
  ui._translations = p.locale === ui._locale && ui._locale !== 'ko' ? readTranslations(p.translations) : new Map(); ui._translationUnavailable = p.translationStatus === 'unavailable'; ui._updated = p.updatedAt; ui._partial = p.partial === true; ui._stale = p.stale === true; ui._offline = fromOffline; return true;
}
let request:AbortController|undefined;
async function load() {
  request?.abort();request=new AbortController();
  const version = ++loadVersion, requestedLocale = ui._locale;
  const retry = ui._offline || ui._error || ui._stale || ui._translationUnavailable;
  ui._loading = true; ui._error = ''; renderResults();
  try {
    const response = await fetch(`/api/getEvents?lang=${requestedLocale}`, { cache: retry ? 'reload' : 'default', signal: AbortSignal.any([request.signal,AbortSignal.timeout(55_000)]), headers: { Accept: 'application/json' } });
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
    if (!usePayload(cached, true)) ui._error = e instanceof Error ? e.message : 'UPSTREAM_ERROR';
  }
  finally { if (version === loadVersion) { ui._loading = false; render(); } }
}
window.addEventListener('storage',event=>{
 if(event.key!=='hiken:saved'&&event.key!==null)return;
 const ids=read('hiken:saved');
 saved.clear();
 if(Array.isArray(ids))for(const id of ids.slice(0,500))if(typeof id==='string')saved.add(id);
 if(document.querySelector('dialog[open],.journal-edit,.visit :focus,.course :focus')){
   const note=document.querySelector('#feedback');
   if(note)note.textContent={ko:'다른 탭에서 저장 목록 변경 · 새로고침해 주세요.',en:'Saved events changed. Reload to update.',ja:'保存リストが変更されました。再読み込みしてください。',es:'Favoritos modificados. Vuelve a cargar.'}[ui._locale];
   return;
 }
 updateShelf();renderResults();
});
window.addEventListener('popstate',()=>{
  const id=location.pathname.split('/events/')[1];
  if(id){
    const e=ui._events.find(e=>slug(e)===id);
    if(e)showDetail(e);
    return;
  }
  const dialog=document.querySelector('dialog[open]');
  if(dialog instanceof HTMLDialogElement)dialog.close();
  const previous=currentPath();
  restore();
  const lang=new URLSearchParams(location.search).get('lang') as Locale;
  if(locales.includes(lang) && lang!==ui._locale){
    ui._locale=lang; ui._translations=new Map();ui._loading=true;render();void load();
  }else if(previous!==currentPath() || location.hash.startsWith('#plan='))render();
});
render();
void load().then(()=>{
  const id=location.pathname.match(/^\/events\/([a-f0-9]{16})$/)?.[1];
  if(!id && (ui._view==='map'||location.hash.startsWith('#plan=')))document.querySelector('#results')?.scrollIntoView();
  if(id){ const event=ui._events.find(e=>slug(e)===id); if(event) showDetail(event); }
});
if('serviceWorker' in navigator){
 const initial=navigator.serviceWorker.controller;
 if(initial)navigator.serviceWorker.addEventListener('controllerchange',()=>{
   const refresh=button({ko:'새 버전 사용 · 새로고침',en:'Update available · Reload',ja:'新しいバージョン・再読み込み',es:'Nueva versión · Actualizar'}[ui._locale],()=>location.reload(),'primary update-ready');
   document.body.append(refresh);
 },{once:true});
 void navigator.serviceWorker.register('/service-worker.js').catch(()=>undefined);
}

let tick=Math.floor(Date.now()/60000), renderedDay=seoulToday();
function refreshTime(){
 const next=Math.floor(Date.now()/60000);
 if(document.hidden||next===tick||ui._loading||document.querySelector('dialog[open],.visit :focus,.course :focus'))return;
 const day=seoulToday();
 if(day!==renderedDay){
   renderedDay=day;
   void load();
 }else if(ui._homeMode&&!document.querySelector('.shelf :focus,.shelf details[open]')){
   document.querySelectorAll('.feature-time,.culture-stats').forEach(node=>node.dispatchEvent(new Event('refresh-time')));
   updateShelf();
 }else if(!ui._homeMode&&!ui._filters.saved&&ui._view==='list'){
   const timed=ui._filters.stay||ui._filters.open||/지금|open now|営業中|abierto ahora/i.test(ui._filters.query);
   if(timed&&!document.querySelector('#results :focus,#results details[open]')&&listChanged())renderResults();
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
 if(ui._loading||!(ui._offline||ui._error||ui._stale))return;
 if(document.querySelector('dialog[open],.journal-edit,.visit :focus,.course :focus,.daily :focus')){
   document.body.append(button(x().refresh,()=>location.reload(),'primary update-ready'));
 }else void load();
});
