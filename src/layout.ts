import {applyState} from './app-state.ts';
import {changeQuery} from './duration.ts';
import {autocomplete} from './autocomplete.ts';
import {collectionsPanel} from './collections.ts';
import {nearbyQuery} from './query.ts';
import {filterPanel} from './filter-panel.ts';
import {buildHero} from './hero.ts';
import {modeButton, icon} from './appearance.ts';
import {searchTools} from './search-tools.ts';
import {discovery} from './discovery.ts';
import {parseState} from './navigation.ts';
import {read, write, clearPersonalData} from './preferences.ts';
import {filterEvents, seoulToday} from './events.ts';
import {el, button} from './dom.ts';
import {offlineData} from './offline.ts';
import type {Category} from './events.ts';
import {locales} from './i18n.ts';
import type {Locale} from './i18n.ts';
import {translationComplete, translationCopy} from './translations.ts';
import {addDays, weekend} from './dates.ts';
import {districtName} from './districts.ts';
import {app, saved, ui, t, x, formatted} from './app-state.ts';
import type {Actions} from './app-state.ts';

let layoutObserver:ResizeObserver|undefined;
let healthObserver:IntersectionObserver|undefined;
export function renderView({render, renderResults, reset, apply, syncUrl, currentPath, showDetail, load, chooseDate, focusResults, exploreMode, updateShelf}:Actions) {
  layoutObserver?.disconnect();
  app.classList.toggle('home-mode',ui._homeMode);
  document.documentElement.lang = ui._locale; document.title = `${t().brand} · Hiken`; app.replaceChildren();
  const skip = el('a', 'skip', t().explore); skip.href = '#discover';skip.onclick=()=>{exploreMode();renderResults();};
  const header = el('header'); const nav = el('nav', 'shell topbar'); nav.setAttribute('aria-label', t().brand);
  const logo = el('a', 'logo'); logo.href = '/?lang='+ui._locale; logo.append(el('span', 'seal', '서\n울'), el('strong', '', t().brand));
  const links = el('div', 'nav-links');
  const navLabels = { ko: ['행사 찾기', '저장한 행사'], en: ['Explore', 'Saved'], ja: ['イベント', '保存済み'], es: ['Explorar', 'Guardados'] } as const;
  const explore = button(navLabels[ui._locale][0], () => { exploreMode(); ui._filters.saved = false;ui._view='list'; ui._page = 1;syncUrl(true); render(); document.querySelector('#discover')?.scrollIntoView(); }, !ui._homeMode&&!ui._filters.saved ? 'nav-active' : ''); explore.setAttribute('aria-label', t().explore);
  const savedButton = button(`♡ ${navLabels[ui._locale][1]}`, () => { exploreMode();ui._view='list';ui._personal=0;const next=!ui._filters.saved;ui._showEnded=false; ui._filters = {query:'',category:'all',district:'',date:'',ongoing:false,free:false,saved:next}; ui._page = 1;syncUrl(true); render(); document.querySelector('#discover')?.scrollIntoView(); }, ui._filters.saved ? 'nav-active' : ''); savedButton.setAttribute('aria-label', t().saved); savedButton.setAttribute('aria-pressed', String(ui._filters.saved));
  const lang = el('select'); lang.id = 'language'; lang.setAttribute('aria-label', t().language);
  const names = { ko: '한국어', en: 'English', ja: '日本語', es: 'Español' };
  locales.forEach(code => { const opt = el('option', '', names[code]); opt.value = code; opt.selected = code === ui._locale; lang.append(opt); });
  lang.addEventListener('change', () => {
    ui._locale = lang.value as Locale;
    if(ui._locale==='ko')ui._filters.translated=false;
    write('hiken:locale', ui._locale);
    history.replaceState(null, '', currentPath()+((ui._filters.saved && location.hash.startsWith('#plan='))||location.hash.startsWith('#compare=')?location.hash:''));
    ui._translations = new Map(); ui._page = 1; ui._loading=true;render(); void load();
  });
  links.append(explore, savedButton); nav.append(logo, links,modeButton(ui._locale), lang); header.append(nav);
  const main = el('main', 'shell'); const hero = el('section', 'hero'); const copy = el('div', 'hero-copy');
  const today=seoulToday();
  const current=ui._events.filter(e=>e.end>=today);
  main.append(hero);
  const {stats,browse}=buildHero(hero,copy,explore,ui._locale,ui._homeMode?current:[],today,ui._translations,showDetail);
  if(ui._homeMode && !ui._loading && !ui._error){
    stats.querySelectorAll('button').forEach((node,i)=>node.onclick=()=>{
      exploreMode();ui._filters={...parseState('').filters,date:i===0?today:'',stay:i===0?60:undefined,free:i===1};ui._view=i===2?'map':'list';ui._page=1;syncUrl(true);render();focusResults();
    });

    if(ui._stale||ui._offline)main.append(button(ui._offline?x().offline:x().stale,()=>void load(),'notice'));
  }
  if (ui._homeMode && !ui._loading && !ui._error) {
    const placeholder=el('div'); placeholder.id='shelf'; main.append(placeholder,stats);
  }
  main.append(collectionsPanel(ui._locale,(theme,name)=>{
      exploreMode();
      ui._filters={...parseState('').filters,query:theme==='ending'||theme==='starting'?name:''};
      if(theme==='free')ui._filters.free=true;
      if(theme==='today') ui._filters.date=today;
      if(theme==='weekend')Object.assign(ui._filters,weekend(today));
      ui._view='list';ui._sort=theme==='starting'?'starting':'ending';ui._page=1;syncUrl(true);render();scrollTo(0,0);
  },()=>{
    savedButton.click();document.querySelector<HTMLButtonElement>('.personal-nav button:nth-child(2)')?.click();const el=document.querySelector<HTMLDetailsElement>('.course');
    if(el){el.open=true;el.scrollIntoView({block:'center'});}else document.querySelector('.itinerary')?.setAttribute('data-open-course','true');
  }));
  const discover = el('section', 'discover'); discover.id = 'discover'; discover.tabIndex = -1;
  const search = el('form', 'search'); search.setAttribute('role', 'search');
  const input = el('input'); input.type = 'search'; input.value = ui._filters.query; input.placeholder = {ko:'행사·장소 검색',en:'Event or place',ja:'イベント・場所',es:'Evento o lugar'}[ui._locale]; input.maxLength = 120; input.setAttribute('aria-label', t().search);
  const suggestions = el('datalist'); suggestions.id='suggestions'; input.setAttribute('list',suggestions.id);
  const stored = read('hiken:queries');
  let queries = Array.isArray(stored) ? stored.filter((q):q is string=>typeof q==='string').slice(0,6) : [];
  const clearQueries=button({ko:'검색 기록 지우기',en:'Clear searches',ja:'検索履歴を削除',es:'Borrar búsquedas'}[ui._locale],()=>{
    queries=[]; write('hiken:queries',queries); suggest();
  },'query-clear');
  const historyList=el('div','chips');
  function suggest(){
    clearQueries.hidden=!queries.length;
    historyList.replaceChildren(...queries.map(term=>button(term+' ×',()=>{
      queries=queries.filter(q=>q!==term);write('hiken:queries',queries);suggest();
    })));
    const options=[...queries,t().free+' '+t().performance,t().today+' '+t().exhibition,
      ...new Set(ui._events.map(e=>districtName(e.district,ui._locale)))];
    suggestions.replaceChildren(...options.map(v=>{const o=el('option');o.value=v;return o;}));
  }
  suggest();
  const complete=autocomplete(input,suggestions,ui._events,ui._translations,ui._locale,suggest);
  let searchFrame=0;
  input.addEventListener('input', ev => { if((ev as InputEvent).isComposing)return;
    Object.assign(ui._filters,changeQuery(input.value,ui._filters));
    cancelAnimationFrame(searchFrame);
    searchFrame=requestAnimationFrame(()=>{if(input.isConnected){complete();apply(false);}}); });
  const submit = el('button', 'primary', `${t().searchButton} ↗`); submit.append(icon('search'));submit.type = 'submit';submit.setAttribute('aria-label',t().searchButton); search.addEventListener('submit', ev => { ev.preventDefault(); cancelAnimationFrame(searchFrame); ui._filters.query = input.value.trim();
    if(ui._filters.query){queries=[...new Set([ui._filters.query,...queries])].slice(0,6);write('hiken:queries',queries);suggest();}
    if(input.value.trim())Object.assign(ui._filters,changeQuery(input.value.trim(),ui._filters));input.value=ui._filters.query;
    if(nearbyQuery(ui._filters.query)){
      ui._view='map';exploreMode();ui._page=1;syncUrl(true);render();document.querySelector('#results')?.scrollIntoView();return;
    }
    apply(); discover.scrollIntoView(); }); search.append(input, submit);
  const tabs = el('div', 'categories');

  (['all', 'exhibition', 'performance', 'festival'] as Category[]).forEach(category => {
    const b = button(category==='festival'?{ko:'축제·체험',en:'Festivals',ja:'祭り・体験',es:'Festivales'}[ui._locale]:t()[category], () => { ui._filters.category = category; for (const node of tabs.children) { node.classList.toggle('active', node === b); node.setAttribute('aria-pressed',String(node === b)); } apply(); }, ui._filters.category === category ? 'active' : ''); b.setAttribute('aria-pressed', String(ui._filters.category === category)); b.prepend(icon(category));tabs.append(b);
  });
  const quick = el('div','quick');
  const labels = {ko:['내일','주말'],en:['Tomorrow','Weekend'],ja:['明日','週末'],es:['Mañana','Finde']} as const;
  const range = weekend(today);
  for (const [text,day,end] of [[t().today,today,''],[labels[ui._locale][0],addDays(today,1),''],[labels[ui._locale][1],range.date,range.until]] as const) {
    const active = ui._filters.date === day && (ui._filters.until || '') === end;
    const b = button(text, () => { chooseDate(active ? '' : day,active ? '' : end); document.querySelector('#discover')?.scrollIntoView(); },active?'active':'');
    b.setAttribute('aria-pressed',String(active)); quick.append(b);
  }
  const free = button(t().free, () => { exploreMode();ui._filters.free = !ui._filters.free;ui._filters.paid=false; ui._page=1; syncUrl(true);render(); document.querySelector('#discover')?.scrollIntoView(); },ui._filters.free?'active':'');
  free.setAttribute('aria-pressed',String(ui._filters.free)); quick.append(free);
  const bar = el('div', 'section-bar'); bar.append(el('h2', '', ui._filters.saved ? t().saved : t().results));
  const sortSelect = el('select','result-sort'); sortSelect.setAttribute('aria-label', x().sort);
  for (const key of ['ending', 'starting', 'newest','price'] as const) { const option = el('option', '', ({ending:['종료순','Ending','終了順','Fin'],starting:['시작순','Starting','開始順','Inicio'],newest:['최신순','Newest','新着順','Nuevos'],price:['최저가순','Price','価格順','Precio']}[key][['ko','en','ja','es'].indexOf(ui._locale)]||x().sort)); option.title=key==='price'?option.text:x()[key];option.value = key; option.selected = ui._sort === key; sortSelect.append(option); }
  sortSelect.addEventListener('change', () => { ui._sort = sortSelect.value as typeof ui._sort; apply(); }); bar.append(sortSelect);
  const views=el('select','display-mode');
  views.setAttribute('aria-label',t().results);
  const posters={ko:'포스터',ja:'ポスター',en:'Posters',es:'Carteles'}[ui._locale];
  [t().list,posters,t().calendar,discovery[ui._locale].map].forEach((name,i)=>views.append(new Option(name,['list','posters','calendar','map'][i])));
  views.onchange=()=>{
    const mode=views.value;
    if(mode==='list'||mode==='posters')write('hiken:compact',mode==='list');
    ui._view=mode==='calendar'||mode==='map'?mode:'list';apply();
  };
  bar.append(views);
  const tools=searchTools(ui._locale,currentPath,path=>{
    applyState(parseState(path.slice(1)));syncUrl(true);render();
  });
  const controls=filterPanel(ui._locale,ui._filters,tools,draft=>filterEvents(ui._events,draft,saved,today,ui._translations)
    .filter(e=>(!draft.translated||translationComplete(e,ui._translations.get(e.id)))&&(!draft.saved||(e.end<today)===ui._showEnded)).length,next=>{
      ui._filters=next;ui._page=1;if(next.date)ui._month=new Date(next.date.slice(0,7)+'-01T00:00:00Z');syncUrl(true);render();
    },reset);
  const results = el('div'); results.id = 'results'; copy.append(search,suggestions,quick,browse);tools.append(clearQueries,historyList);
  controls.querySelector('.open-filter')?.after(sortSelect);
  if(ui._filters.saved){
    const group=el('details','saved-tools');
    group.append(el('summary','',controls.querySelector('.open-filter')!.textContent||t().search),tabs,controls,bar);discover.append(group);
  }else{
    const shortcuts=el('div','shortcuts');
    shortcuts.append(tabs);discover.append(shortcuts,controls);
    const trigger=controls.querySelector('.open-filter')!;
    const align=()=>{
      if(!shortcuts.isConnected)return;
      if(matchMedia('(max-width:760px)').matches&&!ui._homeMode){
        if(quick.parentElement!==tools){tools.prepend(quick);search.append(trigger);bar.prepend(sortSelect);shortcuts.append(controls,bar);}
      }else if(quick.parentElement!==copy){browse.before(quick);shortcuts.after(controls);discover.insertBefore(bar,results);controls.prepend(trigger,sortSelect);}
    };
    align();
    shortcuts.addEventListener('align',align);
    const sizes=new ResizeObserver(()=>requestAnimationFrame(align));sizes.observe(shortcuts);
    layoutObserver?.disconnect();layoutObserver=sizes;
  }
  if (ui._filters.date) discover.append(button(formatted(ui._filters.date) + (ui._filters.until && ui._filters.until !== ui._filters.date ? ' – ' + formatted(ui._filters.until) : '') + ' ×', () => chooseDate(''), 'date-chip'));
  if(!ui._filters.saved)discover.append(bar);discover.append(results); main.append(discover);
  const footer = el('footer', 'shell footer'); const source = el('a', '', `${t().source} ↗`); source.href = 'https://data.seoul.go.kr/dataList/OA-23041/S/1/datasetView.do'; source.target = '_blank'; source.rel = 'noopener noreferrer';
  const statusPanel=el('div','service-info');
  const observer=new IntersectionObserver(([entry])=>{
    if(!entry?.isIntersecting)return;
    observer.disconnect();
    void import('./health.ts').then(({showHealth,translationStatusPanel})=>{
      if(!statusPanel.isConnected)return;
      showHealth(statusPanel,ui._locale,current,ui._translations,today,ui._error?'':ui._updated,ui._stale,ui._offline,ui._partial,showDetail);
      statusPanel.append(translationStatusPanel(ui._locale));
    }).catch(()=>statusPanel.append(button(t().retry,()=>location.reload())));
  },{rootMargin:'200px'});
  healthObserver?.disconnect();healthObserver=observer;observer.observe(statusPanel);
  const clearCache=button({ko:'오프라인 행사만 삭제',en:'Clear offline events only',ja:'オフラインイベントのみ削除',es:'Borrar solo eventos sin conexión'}[ui._locale],async()=>{
    if(!confirm(clearCache.textContent+'?'))return;
    const ok=await offlineData(null).catch(()=>false);
    clearCache.textContent=ok?{ko:'삭제 완료',ja:'削除済み',en:'Cleared',es:'Borrados'}[ui._locale]:t().retry;
  },'clear-offline');
  footer.append(statusPanel,clearCache, el('strong', '', t().footer), source, el('p', '', translationCopy[ui._locale].note), el('p', '', translationCopy[ui._locale].privacy), el('small', '', `© ${new Date().getFullYear()} Hiken · Seoul · ${x().sourceNote}`));
  const feedback = el('div','feedback'); feedback.id='feedback'; feedback.setAttribute('role','status');
  const dock = el('nav','dock');
  const [home,top] = {ko:['홈','맨 위로'],en:['Home','Back to top'],ja:['ホーム','先頭へ'],es:['Inicio','Subir']}[ui._locale] as [string,string];
  const go = (next:'list'|'map') => {
    exploreMode();ui._filters.saved=false; ui._view=next; ui._page=1; syncUrl(true);render();
    document.querySelector('#discover')?.scrollIntoView();
  };
  dock.append(button(home,()=>{ ui._homeMode=true;applyState(parseState(''));ui._historyMode=false;syncUrl(true);render();scrollTo(0,0); }),
    button(navLabels[ui._locale][0],()=>go('list')), button(discovery[ui._locale].map,()=>go('map')),
    button(navLabels[ui._locale][1],()=>{ui._view='list'; if(!ui._filters.saved)savedButton.click();else{render();document.querySelector('#discover')?.scrollIntoView();}}));

  (['home','search','map','saved'] as const).forEach((key,i)=>dock.children[i]?.prepend(icon(key)));
  const help=el('details','install');
  const [install,instructions]={
    ko:['홈 화면에 추가','브라우저의 설치 또는 공유 메뉴에서 홈 화면에 추가를 선택하세요. 오프라인에서는 최근 불러온 행사와 이 기기의 일정을 볼 수 있습니다.'],
    en:['Add to home screen','Use Install or Add to Home Screen in the browser menu or Share sheet. Offline access uses the last loaded events and local itinerary.'],
    ja:['ホーム画面に追加','ブラウザのインストールまたは共有メニューから追加できます。オフラインでは前回のデータと旅程を表示します。'],
    es:['Añadir a inicio','Usa Instalar o Añadir a inicio en el menú del navegador o en Compartir. Sin conexión se muestran los últimos eventos y tu itinerario.']
  }[ui._locale] as [string,string];
  help.append(el('summary','',install),el('p','',instructions));
  footer.append(help);

  const clearLabel={ko:'이 브라우저의 저장 행사·일정·문화생활·검색 기록·설정 모두 삭제',en:'Delete saved events, visits, diary, searches and settings on this browser',ja:'このブラウザの保存・旅程・文化日記・検索履歴・設定を削除',es:'Borrar eventos guardados, itinerario, diario, búsquedas y ajustes del navegador'}[ui._locale];
  footer.append(button(clearLabel,()=>{
    if(confirm(clearLabel+'?')){
      if(clearPersonalData())location.replace('/');
      else alert(t().storage);
    }
  },'clear-data'));
  footer.append(button('↑ '+top,()=>scrollTo(0,0)));
  if(ui._error || ui._loading)app.classList.remove('home-mode');
  app.append(skip, header, main, footer, feedback,dock); updateShelf(); renderResults();
}
