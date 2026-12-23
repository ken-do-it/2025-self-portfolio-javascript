import type { CultureEvent } from './events.ts';
import { read,write } from './preferences.ts';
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
export function recommend(events: CultureEvent[], saved: Set<string>, recent: CultureEvent[], today: string, hidden:string[]=[]) {
  const interests = [...events.filter(e => saved.has(e.id)), ...recent];
  const categories=new Map<string,number>(), areas=new Map<string,number>();
  for(const e of interests){
    categories.set(e.category,(categories.get(e.category)||0)+1);
    if(e.district) areas.set(e.district,(areas.get(e.district)||0)+1);
  }
  const seen = new Set(interests.map(e => e.id));
  const pool = events.filter(e => e.end >= today && (!hidden.length || !hidden.includes(slug(e)))).map(e => ({
    e, score: (seen.has(e.id) ? -20 : 0) + Math.min(8,(areas.get(e.district)||0)*4) + Math.min(7,(categories.get(e.category)||0)*3)
      + (e.start <= today ? 3 : 0) + Number(e.free) + Number(!!e.image)
  })).sort((a,b) => b.score-a.score || a.e.end.localeCompare(b.e.end) || a.e.id.localeCompare(b.e.id));
  const picks: CultureEvent[] = [];
  for (const {e} of pool) {
    if (!seen.has(e.id) && !picks.some(p => p.category === e.category)) picks.push(e);
  }
  for (const {e} of pool) {
    if (picks.length >= 4) break;
    if (!picks.includes(e)) picks.push(e);
  }
  return picks;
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
  const list=el('div','shelf-list');
  const stored=read('hiken:hidden');
  const hidden=Array.isArray(stored)?stored.filter(k=>typeof k==='string').slice(0,100):[];
  const interests=[...recent,...events.filter(e=>saved.has(e.id))];
  const labels={ko:['숨기기','숨김 해제','관심 지역','관심 분야','일정 추천'],en:['Hide','Restore hidden','Your area','Your interest','By date'],ja:['非表示','非表示を解除','注目エリア','関心のある分野','日程順'],es:['Ocultar','Mostrar ocultos','Tu zona','Tu interés','Por fecha']}[locale]!;
  for (const e of historyMode ? recent : recommend(events,saved,recent,today,hidden)) {
    const item=button('',()=>open(e),'pick');
    const poster=el('span','pick-art',messages[locale][e.category]);
    if(safeUrl(e.image,true)) {
      const img=el('img'); img.alt=''; img.loading='lazy'; img.referrerPolicy='no-referrer'; img.src=e.image;
      img.onerror=()=>img.remove(); poster.append(img);
    }
    const title=el('strong','',displayEvent(e,translations.get(e.id)).title);
    title.lang=translations.get(e.id)?.title ? locale : 'ko';
    const meta=el('small','',[districtName(e.district,locale),e.end<today ? c.ended : formatEventDate(e.start,locale,{month:'short',day:'numeric'}) + (e.start===e.end ? '' : ' – '+formatEventDate(e.end,locale,{month:'short',day:'numeric'}))].filter(Boolean).join(' · '));
    item.append(poster,meta,title);
    if(historyMode){ list.append(item);continue; }
    const reason=interests.some(i=>e.district && i.district===e.district)?labels[2]:
      interests.some(i=>i.category===e.category)?labels[3]:labels[4];
    const wrap=el('div','suggestion');
    const hide=button(labels[0]!,()=>{write('hiken:hidden',[slug(e),...hidden].slice(0,100));refresh();});
    hide.setAttribute('aria-label',labels[0]+' '+title.textContent);
    wrap.append(item,el('small','',reason),hide);list.append(wrap);
  }
  section.append(list);
  if(!historyMode && (recent.length || hidden.length)){
    const reset={ko:'추천 기록 초기화',en:'Reset recommendations',ja:'おすすめをリセット',es:'Restablecer recomendaciones'}[locale];
    const detail={ko:'최근 본 행사와 숨김 기록을 지웁니다. 저장한 행사는 유지됩니다.',en:'Clear recent views and hidden items? Saved events will stay.',ja:'閲覧履歴と非表示設定を削除します。保存済みは残ります。',es:'Se borrarán las vistas recientes y los ocultos. Los guardados se conservarán.'}[locale];
    section.append(button(reset,()=>{if(confirm(detail)){write('hiken:hidden',[]);clear();}},'reset-picks'));
  }
  if(!historyMode && hidden.length) section.append(button(labels[1]!,()=>{write('hiken:hidden',[]);refresh();}));
  if (historyMode && !recent.length) section.append(el('p','muted',c.empty));
  if (historyMode && keys.length) section.append(button(c.clear,clear,'clear-recent'));
  return section;
}
