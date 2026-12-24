import {limitMatch, stays} from './duration.ts';
import {priceRank} from './pricing.ts';
import {entries} from './journal.ts';
import {afterMinute, visitDay, visitWindow} from './query.ts';
import {nearbyQuery, relevance} from './query.ts';
import {discovery} from './discovery.ts';
import {parseState} from './navigation.ts';
import {slug} from './share.ts';
import {read, write, storageFailed} from './preferences.ts';
import {eventCard,clearCardObservers} from './event-card.ts';
import {renderCalendar} from './calendar.ts';
import {conflictingDate, filterEvents, seoulToday} from './events.ts';
import {el, button} from './dom.ts';
import type {CultureEvent, Filters} from './events.ts';
import {translationComplete, translationCopy} from './translations.ts';
import {saved, ui, t, x} from './app-state.ts';
import type {Actions} from './app-state.ts';

export function renderResultsView({renderResults, render, reset, apply, syncUrl, showDetail, load, chooseDate, bookmark, focusResults}:Actions) {
  syncUrl();
  document.querySelectorAll('.dock button').forEach((btn,i)=>{
    if(i===(ui._homeMode?0:ui._filters.saved?3:ui._view==='map'?2:1))btn.setAttribute('aria-current','page');
    else btn.removeAttribute('aria-current');
  });
  document.querySelector('.shortcuts')?.dispatchEvent(new Event('align'));

  document.querySelector('.clear-stay')?.remove();
  if(ui._filters.stay&&ui._view!=='list')document.querySelector('.filter-row>.chips')?.prepend(button(ui._filters.stay+' min ×',()=>{ui._filters.stay=undefined;syncUrl(true);render();},'clear-stay'));
  const activeCount=[ui._filters.stay,ui._filters.query,ui._filters.date,ui._filters.free,ui._filters.paid,ui._filters.open,ui._filters.walk,ui._filters.translated,ui._filters.district,ui._filters.ongoing,ui._filters.category!=='all',...(ui._filters.areas||[])].filter(Boolean).length;
  const resetButton=document.querySelector<HTMLButtonElement>('.filter-row .reset');
  if(resetButton)resetButton.hidden=!activeCount;
  const opener=document.querySelector<HTMLButtonElement>('.open-filter');
  if(opener){
    opener.dataset.title??=opener.textContent||'';
    opener.textContent=opener.dataset.title+(activeCount?' · '+activeCount:'');
  }
  const host = document.querySelector<HTMLElement>('#results')!; clearCardObservers();host.replaceChildren();delete host.dataset.section;
  if (storageFailed) host.append(el('p', 'notice', t().storage));
  if (ui._loading) { host.append(el('div', 'state skeleton', t().loading)); host.setAttribute('aria-busy', 'true'); return; }
  host.setAttribute('aria-busy', 'false');
  if (ui._error) {
    const state = el('div', 'state'); state.append(el('h2', '', t().error), el('p', '', ui._error === 'CONFIG_REQUIRED' ? t().config : ui._error === 'SECURE_TRANSPORT_REQUIRED' ? t().transport : t().retry), button(t().retry, () => void load(), 'primary')); host.append(state); return;
  }
  if(ui._homeMode)return;
  if(conflictingDate(ui._filters,seoulToday()))host.append(button({ko:'검색어와 날짜가 달라요 · 날짜 필터 해제',en:'Dates conflict · Clear date filter',ja:'日付が一致しません。日付を解除',es:'Las fechas no coinciden · Quitar fecha'}[ui._locale],()=>chooseDate(''),'date-chip'));
  if (ui._stale || ui._offline) { const notice = el('div', 'notice', ui._offline ? x().offline : x().stale); notice.append(button(x().refresh, () => void load())); host.append(notice); }
  if (ui._locale !== 'ko'){
    const info=el('details','coverage');
    info.append(el('summary','',ui._translationUnavailable?x().translationError:'ⓘ '+{en:'Translation',ja:'翻訳について',es:'Traducción'}[ui._locale]),el('p','',translationCopy[ui._locale].coverage));const menu=document.querySelector('.tool-menu');
    menu?.querySelector('.coverage')?.remove();
    (ui._translationUnavailable||!menu?host:menu).append(info);
  }
  const available=ui._filters.translated && ui._locale!=='ko'?ui._events.filter(e=>translationComplete(e,ui._translations.get(e.id))):ui._events;
  const now=seoulToday();
  const rank=ui._filters.query?relevance(ui._filters.query,ui._translations):()=>0;
  const order = (a:CultureEvent,b:CultureEvent)=>(ui._sort==='price'?priceRank(a)-priceRank(b):ui._sort==='ending'?a.end.localeCompare(b.end):ui._sort==='newest'?b.start.localeCompare(a.start):a.start.localeCompare(b.start))||rank(a,b);
  let result = filterEvents(available, ui._filters, saved, now, ui._translations).sort(order);
  if(ui._filters.saved){
    if(location.hash.startsWith('#plan='))ui._personal=1;
    const navigation=el('nav','personal-nav');
    const labels=({ko:['저장 행사','내 일정','문화일기'],en:['Saved','My plan','Diary'],ja:['保存','予定','日記'],es:['Favoritos','Mi plan','Diario']} as const)[ui._locale];
    function section(n:number){
      ui._personal=n;host.dataset.section=String(n);
      Array.from(navigation.children).forEach((node,index)=>node.setAttribute('aria-pressed',String(index===n)));
    }
    labels.forEach((label,n)=>navigation.append(button(label+(n===0?' · '+saved.size:''),()=>{
      if(n!==1&&location.hash.startsWith('#plan='))history.replaceState(null,'',location.pathname+location.search);
      section(n);syncUrl(true);navigation.scrollIntoView({block:'nearest'});
      if(n===2){const diary=host.querySelector<HTMLDetailsElement>('details.profile');if(diary)diary.open=true;}
    })));
    section(ui._personal);
    const pendingDiary=el('div','profile',t().loading);
    let waitingVisit:Event|undefined;
    pendingDiary.addEventListener('record-visit',e=>waitingVisit=e);
    host.append(navigation,pendingDiary);
    pendingDiary.addEventListener('record-visit',()=>{section(2);syncUrl(true);});
    void import('./profile.ts').then(({profile})=>{
      if(!pendingDiary.isConnected)return;
      const diary=profile(ui._events,saved,ui._locale,ui._translations,showDetail);
      const open=ui._personal===2;
      diary.addEventListener('record-visit',()=>{section(2);syncUrl(true);});pendingDiary.replaceWith(diary);
      if(waitingVisit)diary.dispatchEvent(waitingVisit);
      else if(open){diary.open=true;diary.querySelector('summary')?.focus();}
    }).catch(()=>pendingDiary.replaceWith(button(t().retry,()=>renderResults())));
    const pendingPlan=el('section','itinerary',t().loading);
    host.append(pendingPlan);
    void import('./itinerary.ts').then(({itinerary})=>{
      if(!pendingPlan.isConnected)return;
      const plan=itinerary(ui._events,saved,ui._locale,ui._translations,visitWindow(ui._filters,now),ui._filters.district,afterMinute(ui._filters.query),ui._filters.stay);
      if(pendingPlan.hasAttribute('data-open-course'))plan.dataset.openCourse='true';
      if(pendingPlan.hasAttribute('data-route'))plan.dataset.route='true';
      pendingPlan.replaceWith(plan);

    }).catch(()=>pendingPlan.replaceChildren(button(t().retry,()=>location.reload())));
    const ended=result.filter(e=>e.end<now);
    const current=result.filter(e=>e.end>=now);
    const endedTab=button(discovery[ui._locale].ended+' · '+ended.length,()=>{ui._showEnded=true;apply();},ui._showEnded?'active':'');
    const tabs=el('div','quick');
    tabs.append(button(x().upcoming+' · '+current.length,()=>{ui._showEnded=false;apply();},ui._showEnded?'':'active'),endedTab);
    if(ui._showEnded && ended.length){
      const clear={ko:'표시된 종료 행사 삭제',en:'Remove listed past events',ja:'表示中の終了イベントを削除',es:'Quitar eventos finalizados visibles'}[ui._locale];
      tabs.append(button(clear,()=>{
        if(!confirm(clear+' ('+ended.length+')?'))return;
        const ids=new Set(ended.map(e=>e.id));
        if(!write('hiken:saved',[...saved].filter(id=>!ids.has(id)))){alert(t().storage);return;}
        for(const id of ids)saved.delete(id); ui._showEnded=false;apply();
      }));
    }
    host.append(tabs); result=ui._showEnded?ended:current;
  }
  if(/실내|비\s*오는|rainy day|indoors?|雨の日|屋内|lluvia|interiores|데이트|date\b|デート|pareja/i.test(ui._filters.query))
    host.append(el('small','muted',{ko:'행사명·장소로 추정한 결과입니다. 방문 전 공식 안내를 확인하세요.',en:'Estimated from venue and title. Check the organizer’s details.',ja:'会場と名称からの推定です。公式情報をご確認ください。',es:'Estimación por lugar y título. Consulta al organizador.'}[ui._locale]));
  if(ui._view==='list'&&!(ui._filters.saved&&ui._showEnded)){
    const label={ko:'운영시간 기준 관람 가능',en:'Fits opening hours',ja:'開館時間内に滞在可能',es:'Según horario de apertura'}[ui._locale];
    const stay=el('select','stay-filter');
    stay.setAttribute('aria-label',label);
    stay.append(new Option(({ko:'관람 시간',en:'Duration',ja:'滞在時間',es:'Duración'}[ui._locale]),''));
    for(const n of stays)stay.append(new Option(n+({ko:'분',en:' min',ja:'分',es:' min'}[ui._locale]),String(n)));
    stay.value=ui._filters.stay?String(ui._filters.stay):'';
    stay.onchange=()=>{ui._filters.autoStay=false;ui._filters.stay=Number(stay.value)||undefined;
      const field=document.querySelector<HTMLInputElement>('input[type=search]');if(field)field.value=ui._filters.query;
      apply();host.querySelector<HTMLElement>('.stay-filter')?.focus();};
    host.append(stay);
  }
  ui._currentList=result;
  const count = el('p', 'result-count', `${result.length.toLocaleString(ui._locale)} ${t().count}`); count.tabIndex=-1; count.setAttribute('role', 'status'); host.append(count);
  if (ui._view === 'calendar') renderCalendar(host, ui._locale, ui._filters.saved?available.filter(e=>(e.end<now)===ui._showEnded):available, ui._filters, saved, ui._translations, ui._month, renderResults, chooseDate);
  if(ui._view==='map'){
    const modes=el('div','choices map-modes');
    const [all,plan]={ko:['전체','일정 지도'],en:['All','Itinerary'],ja:['全体','旅程'],es:['Todos','Itinerario']}[ui._locale] as [string,string];
    const toggle=(save:boolean)=>{
      if(!save)ui._personal=0;
      ui._filters={...parseState('').filters,saved:save};ui._showEnded=false;ui._page=1;syncUrl(true);render();
    };
    modes.append(button(all,()=>toggle(false)),button(t().saved,()=>toggle(true)),button(plan,()=>{
      ui._view='list';ui._personal=1;toggle(true);const el=document.querySelector<HTMLDetailsElement>('.route-map');
      if(el)el.open=true;else document.querySelector(".itinerary")?.setAttribute("data-route","true");
      (el||document.querySelector('.itinerary'))?.scrollIntoView({block:'center'});
    }));
    host.prepend(modes);
  }
  if(!result.length && ui._filters.saved && !saved.size && !document.querySelector('.visit')){
    const empty=el('div','state');
    empty.append(el('p','',{ko:'아직 저장한 행사가 없어요. 마음에 드는 행사의 ♡를 눌러 보세요.',en:'No saved events yet. Tap ♡ to save an event.',ja:'保存したイベントはありません。♡で保存できます。',es:'Aún no hay eventos guardados. Pulsa ♡ para guardar uno.'}[ui._locale]),
    button(t().explore,reset,'primary'));host.append(empty);return;
  }
  if (!result.length && ui._filters.saved && !saved.size && document.querySelector('.visit'))return;
  if (!result.length) { const empty = el('div', 'state'); empty.append(el('h3', '', t().empty), el('p', '', t().emptyHint), button(t().reset, reset, 'primary')); if(!ui._filters.saved){
      const max=limitMatch(ui._filters.query);
      const variants:[string,Filters][]=[
        [t().free,{...ui._filters,free:false,query:ui._filters.query.replace(/무료|free|無料|gratis|gratuitas?/gi,' ').trim()}],
        [t().district,{...ui._filters,district:'',areas:[]}],
        [t().paid,{...ui._filters,paid:false}],
        [t().date,{...ui._filters,date:'',until:''}],
        [(ui._filters.stay||0)+' min',{...ui._filters,stay:undefined}]
      ];
      if(max){
        const query=ui._filters.query.replace(max[0],'').trim(),stay=Number(max[1]||max[2]);
        empty.append(el('p','',{ko:'소요 시간이 명시된 행사만 검색합니다.',en:'Only events with a stated running time.',ja:'所要時間が明記されたイベントのみ対象です。',es:'Solo eventos con duración indicada.'}[ui._locale]));
        variants.unshift([max[0],{...ui._filters,query}]);
        const alternative={...ui._filters,query,stay,autoStay:true};
        const count=filterEvents(available,alternative,saved,now,ui._translations).length;
        if(count&&stays.includes(stay))empty.append(button({ko:'관람 가능',en:'Visit for',ja:'滞在可能',es:'Visita de'}[ui._locale]+' '+stay+' min · '+count,()=>{ui._filters=alternative;ui._page=1;syncUrl(true);render();},'visit-instead'));
      }
      for(const [name,variant] of variants){
        const count=filterEvents(available,variant,saved,now,ui._translations).length;
        if(count&&name!=='0 min')empty.append(button(name+' × · '+count,()=>{ui._filters=variant;ui._page=1;syncUrl(true);render();},'relax'));
      }
    }
    if(ui._filters.query && activeCount>1){
      empty.append(button({ko:'검색어만 유지',en:'Search without filters',ja:'検索語だけで探す',es:'Buscar sin filtros'}[ui._locale],()=>{
        ui._filters={...parseState('').filters,query:ui._filters.query,saved:ui._filters.saved};ui._page=1;syncUrl(true);render();
      }));
    }
    if(ui._filters.query){
      const options=new Set(ui._filters.query.trim().split(/\s+/));
      for(const term of [...options].slice(0,4)){
        if(options.size>1 && filterEvents(available,{...ui._filters,query:term},saved,now,ui._translations).length)
          empty.append(button(term+' ↗',()=>{ui._filters.query=term;ui._page=1;syncUrl(true);render();}));
      }
    }
    host.append(empty); return; }
  if (ui._view === 'map') {
    const today=now;
    const allAreas=ui._filters.district ? filterEvents(available,{...ui._filters,district:''},saved,today,ui._translations)
      .filter(e=>!ui._filters.saved || (e.end<today)===ui._showEnded).sort(order) : result;
    const loadingMap=el('p','muted',t().loading);
    host.append(loadingMap);
    void Promise.all([import('./boundaries.ts'),import('./event-map.ts')]).then(([{boundaries},{eventMap}])=>{
      if(!loadingMap.isConnected)return;
      loadingMap.replaceWith(eventMap(boundaries,allAreas,ui._locale,ui._translations,ui._filters.district,showDetail,key=>{
      ui._filters.district=key;
      ui._page=1;syncUrl(true);render();document.querySelector('#results')?.scrollIntoView();
    },saved,bookmark,area=>{
      ui._filters={...parseState('').filters,saved:true,district:area,date:ui._filters.date,until:ui._filters.until};
      ui._view='list';ui._personal=1;ui._showEnded=false;ui._page=1;syncUrl(true);render();
      document.querySelector('.itinerary')?.setAttribute('data-open-course','true');
    }));
    if(nearbyQuery(ui._filters.query)){
      const near=host.querySelector('.locate');
      near?.classList.add('primary');
      near?.scrollIntoView({block:'center'});
    }
    }).catch(()=>loadingMap.replaceWith(button(t().retry,()=>location.reload())));

    return;
  }
  const grid = el('div', 'event-grid');
  const modes=el('div','formats');
  const choices={ko:['포스터','목록형'],en:['Posters','Compact'],ja:['ポスター','リスト'],es:['Carteles','Compacta']}[ui._locale];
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
  if(stayControl&&!ui._filters.saved){
    const strip=el('div','list-options');count.before(strip);strip.append(count,stayControl,modes);
  }else host.append(modes); const pages = Math.ceil(result.length / 12); ui._page = Math.min(ui._page, pages); syncUrl();
  const visited=new Set(entries(read('hiken:journal')).filter(row=>row.date).map(row=>row.id));
  const after=afterMinute(ui._filters.query),windowDates=visitWindow(ui._filters,now);
  const shown=result.slice((ui._page-1)*12,ui._page*12);
  shown.forEach(e => grid.append(eventCard(e, ui._locale, ui._translations, saved, bookmark, showDetail,visitDay(e,ui._filters,now,windowDates,after),visited.has(slug(e)),after,windowDates.until,ui._filters.stay))); host.append(grid);
  const needle=ui._filters.query.trim().toLowerCase();
  if(needle)for(const link of grid.querySelectorAll('h3 a,.venue')){
    const text=link.textContent||'',at=text.toLowerCase().indexOf(needle);
    if(at>=0)link.replaceChildren(text.slice(0,at),el('mark','',text.slice(at,at+needle.length)),text.slice(at+needle.length));
  }
  void import('./compare.ts').then(({compare})=>{if(grid.isConnected)compare(host,grid,shown,ui._events,ui._locale,ui._translations,showDetail,ids=>{
    const combined=new Set([...saved,...ids]);
    if(combined.size>500){alert(x().saveLimit);return false;}
    write('hiken:saved',[...combined]);
    if(storageFailed){alert(t().storage);return false;}
    ids.forEach(id=>saved.add(id));render();return true;
  },windowDates,after,ui._filters.stay);}).catch(()=>{if(grid.isConnected)host.append(button(t().retry,()=>renderResults()));});
  if (pages > 1) {
    const nav = el('nav', 'pagination'); nav.setAttribute('aria-label', t().page);
    const prev = button(`← ${t().previous}`, () => { ui._page--; syncUrl(true);renderResults(); focusResults(); }); prev.disabled = ui._page === 1;
    const next = button(`${t().next} →`, () => { ui._page++; syncUrl(true);renderResults(); focusResults(); }); next.disabled = ui._page === pages;
    nav.append(prev, el('span', '', `${ui._page} / ${pages}`), next); host.append(nav);
  }
  if (ui._updated) host.append(el('p', 'updated', `${t().updated} · ${new Intl.DateTimeFormat(ui._locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(new Date(ui._updated))} (KST)`));
  if (ui._partial) host.append(el('p', 'quality-note', x().invalidData));
}
