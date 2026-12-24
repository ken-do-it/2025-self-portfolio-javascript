import {suggest} from './visits.ts';
import {available,clock,minutes} from './hours.ts';
import {el,button} from './dom.ts';
import {safeUrl,type CultureEvent} from './events.ts';
import {messages,type Locale} from './i18n.ts';
import {extra} from './enhancements-i18n.ts';
import {displayEvent,type TranslationMap} from './translations.ts';
import {districtName} from './districts.ts';
import {formatEventDate} from './format.ts';

export function buildHero(hero:HTMLElement,copy:HTMLElement,explore:HTMLButtonElement,locale:Locale,
 current:CultureEvent[],today:string,translations:TranslationMap,showDetail:(e:CultureEvent)=>void){
 const t=()=>messages[locale],x=()=>extra[locale],formatted=(date:string)=>formatEventDate(date,locale);
  const headline = el('h1');
  for (const line of x().hero.split('\n')) headline.append(el('span', 'headline-line', line));
  copy.append(headline);
  const browse = el('a', 'hero-cta', `${x().browse} ↗`); browse.href = '#discover'; browse.onclick=ev=>{ev.preventDefault();explore.click();};


  const localized=current.filter(e=>locale==='ko'||translations.get(e.id)?.title);
  const pool=(localized.length?localized:current).filter(e=>suggest(e,today,[],today)?.date===(e.start>today?e.start:today));
  const featured = pool.filter(e => e.image && e.start >= today && available(e,e.start)).sort((a, b) => a.start.localeCompare(b.start))[0] || pool.find(e => e.image && available(e,today));
  const graphic = el('div', 'hero-feature');
  if (featured) {
    graphic.dataset.featured=featured.id;
    const img = el('img'); img.src = safeUrl(featured.image, true); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.fetchPriority = 'high'; img.loading='eager'; img.addEventListener('error', () => img.remove());
    const featuredTitle = el('h2', '', displayEvent(featured, translations.get(featured.id)).title); featuredTitle.lang = translations.get(featured.id)?.title !== undefined ? locale : 'ko';
    const caption = el('div', 'feature-caption'); caption.append(el('span', 'feature-label', x().featured), featuredTitle, el('p', '', `${districtName(featured.district,locale)} · ${formatted(featured.start)}${featured.end===featured.start?'':' – '+formatted(featured.end)}`), button(`${t().detail} ↗`, () => showDetail(featured), 'feature-button'));
    const slot=el('strong','feature-time');
    const refresh=()=>{
      const proposed=suggest(featured,today,[],today);
      slot.textContent=proposed?{ko:'추천 방문',ja:'訪問の目安',en:'Suggested visit',es:'Visita sugerida'}[locale]+' · '+formatEventDate(proposed.date,locale,{month:'short',day:'numeric'})+' '+proposed.time+'–'+clock(minutes(proposed.time)+60)+' KST':'';
    };
    refresh();slot.addEventListener('refresh-time',refresh);
    caption.querySelector('button')!.before(slot);
    graphic.append(img, caption);
  } else { graphic.append(el('span', 'hero-lettering', '서울'), el('p', '', x().edition)); }
  hero.dataset.season=['winter','spring','summer','autumn','winter'][Math.floor(Number(today.slice(5,7))/3)]!;
  hero.append(copy, graphic);
  const stats = el('div', 'culture-stats');
  const todayCount=()=>current.filter(e=>suggest(e,today,[],today,undefined,0,60,today)).length;
  for (const [value, text] of [[todayCount(),{ko:'오늘 60분 관람 후보',en:'Today · 60 min',ja:'今日の60分候補',es:'Hoy · 60 min'}[locale]], [current.filter(e => e.free).length, x().freeEvents], [new Set(current.map(e => e.district).filter(Boolean)).size, x().districts]]) { const stat = el('div'); const action=el('button');action.type='button';stat.append(action);action.append(el('strong', '', Number(value).toLocaleString(locale)), el('span', '', String(text))); stats.append(stat); }
  stats.addEventListener('refresh-time',()=>{
    stats.querySelector('strong')!.textContent=todayCount().toLocaleString(locale);
  });
  return {stats,browse};

}
