import {feeText} from './pricing.ts';
import {suggest} from './visits.ts';
import {clock,minutes,status,hours,hourLabels} from './hours.ts';
import { el, button } from './dom.ts';
import { messages } from './i18n.ts';
import type { Locale } from './i18n.ts';
import type { CultureEvent } from './events.ts';
import type { TranslationMap } from './translations.ts';
import { pathFor,slug } from './share.ts';
import { districtName } from './districts.ts';
import { safeUrl, seoulToday } from './events.ts';
import { displayEvent, translationCopy } from './translations.ts';
import { period,formatEventDate } from './format.ts';
const measures=new WeakMap<Element,()=>void>();
let observer:ResizeObserver|undefined;
export function clearCardObservers(){observer?.disconnect();}
export function eventCard(e: CultureEvent, locale: Locale, translations: TranslationMap, saved: Set<string>,
  bookmark: (e: CultureEvent, b: HTMLButtonElement) => void, showDetail: (e: CultureEvent,stay?:number,plan?:boolean) => void,selected=seoulToday(),visited=false,after=0,until=e.end,stay=60) {
  const t = () => messages[locale];
  const shortDate=(value:string)=>formatEventDate(value,locale,{month:'short',day:'numeric'});
  const sameYear=e.start.slice(0,4)===e.end.slice(0,4)&&e.start.slice(0,4)===seoulToday().slice(0,4);

  const fields = translations.get(e.id), display = displayEvent(e, fields);
  const article = el('article', `event-card ${e.category}`); const poster = el('div', 'poster');
  const art = el('div', 'poster-art'); art.setAttribute('aria-hidden', 'true'); art.append(el('span', '', 'SEOUL'), el('strong', '', e.category === 'exhibition' ? '展' : e.category === 'performance' ? '音' : '遊'), el('span', '', 'CULTURE & EVERYDAY')); poster.append(art);
  if (safeUrl(e.image, true)) { const img = el('img'); img.src = safeUrl(e.image, true); img.alt = '';img.addEventListener('load',()=>poster.classList.add('loaded'),{once:true}); img.loading = 'lazy'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer'; img.addEventListener('error', () => img.remove()); poster.append(img); }
  const save = button(saved.has(e.id) ? '♥' : '♡', () => bookmark(e, save), 'bookmark');
  save.dataset.event=slug(e);
  save.setAttribute('aria-label', saved.has(e.id) ? t().unsave : t().save); save.setAttribute('aria-pressed', String(saved.has(e.id))); poster.append(save);
  const body = el('div', 'card-body'); const badges = el('div', 'badges'); badges.append(el('span', 'badge', t()[e.category])); badges.append(el('span',e.free?'badge free':'badge paid',feeText(e,locale)));
  const title = el('h3', '', display.title); title.lang = fields?.title !== undefined ? locale : 'ko'; const venue = el('p', 'venue', display.place); venue.lang = fields?.place !== undefined ? locale : 'ko';
  if (locale !== 'ko' && fields?.title === undefined) badges.append(el('span', 'translation-pending', translationCopy[locale].pending));
  body.append(badges, title, el('p', 'dates', period(e.start,e.end,locale,sameYear)), venue, button(`${t().detail} ↗`, () => showDetail(e), 'detail-link'));
  const days = Math.round((Date.parse(e.end) - Date.parse(seoulToday())) / 86400000);
  const state = days < 0 ? {ko:'종료',en:'Ended',ja:'終了',es:'Finalizado'}[locale]
    : days === 0 ? {ko:'오늘 종료',en:'Ends today',ja:'本日終了',es:'Último día'}[locale]
    : days <= 7 ? 'D−' + days : e.start>seoulToday() && Date.parse(e.start)-Date.parse(seoulToday())<=604800000
      ? {ko:'곧 시작',en:'Starts soon',ja:'まもなく開始',es:'Próximamente'}[locale] : '';
  const h=hours(e),day=seoulToday(),labels=hourLabels[locale];
  if(selected===day && e.start<=day&&e.end>=day){
    const state=el('span','badge time-status',labels[status(e,day)]);
    state.addEventListener('refresh-time',()=>{state.textContent=labels[status(e,day)];});
    badges.append(state);
  }
  if(h.booking)badges.append(el('span','badge',labels.book));
  if(h.holiday)badges.append(el('span','badge',labels.holiday));
  if(state&&badges.querySelector('.time-status')?.textContent===state)badges.querySelector('.time-status')?.remove();
  if (state) badges.append(el('span','badge end-badge',state));
  if (e.district) venue.before(el('p','district-name', districtName(e.district,locale)));
  article.addEventListener('click', ev => {
    if (ev.target instanceof Element && !ev.target.closest('button,a') && !window.getSelection()?.toString()) showDetail(e);
  });
  const link=el('a','',display.title); link.href=pathFor(e,locale);
  link.addEventListener('click',ev=>{ if(!ev.ctrlKey && !ev.metaKey && !ev.shiftKey && !ev.altKey){ev.preventDefault();showDetail(e);} });
  title.replaceChildren(link);
  const org=display.title.match(/^[【\[]([^】\]]{2,50})[】\]]\s*(.+)$/);
  if(org){
    link.textContent=org[2]!;
    const source=el('small','organizer',org[1]!);source.lang=title.lang;title.before(source);
  }
  {
    const more={ko:'전체 보기',en:'Show more',ja:'全文表示',es:'Ver más'}[locale];
    const toggle=button(more,()=>{
      const open=article.classList.toggle('full-text');
      toggle.textContent=open?{ko:'접기',en:'Less',ja:'閉じる',es:'Ver menos'}[locale]:more;toggle.setAttribute('aria-expanded',String(open));
    },'expand-card');
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-label',{ko:'제목과 장소 전체 보기',en:'Full title and venue',ja:'タイトルと会場の全文',es:'Título y lugar completos'}[locale]);
    toggle.hidden=true;venue.after(toggle);
    const measure=()=>{toggle.hidden=!article.classList.contains('full-text')&&![link,venue,...body.querySelectorAll('.organizer')].some(n=>n.scrollHeight>n.clientHeight+1);};
    measures.set(body,measure);
    observer??=new ResizeObserver(rows=>requestAnimationFrame(()=>{for(const r of rows)if(r.target.isConnected)measures.get(r.target)?.();}));
    observer.observe(body);
  }
  if(visited)badges.append(el('span','badge',{ko:'방문 완료',en:'Visited',ja:'訪問済み',es:'Visitado'}[locale]));
  if(badges.children.length>3){const detail=Array.from(badges.children).slice(3);for(const node of detail)node.remove();venue.after(el('small','card-notes',detail.map(n=>n.textContent).join(' · ')));}
  const visit=selected&&suggest(e,selected,[],undefined,undefined,after,stay,until);
  if(visit){
    const label={ko:'방문 계획',en:'Plan visit',ja:'訪問予定',es:'Planificar'}[locale];
    const planButton=button(label+' · '+shortDate(visit.date)+' '+visit.time+'–'+clock(minutes(visit.time)+stay)+(minutes(visit.time)+stay>=1440?' (+1)':''),()=>{
      showDetail(e,stay,true);
    },'card-plan');
    planButton.addEventListener('refresh-time',()=>{
      const next=suggest(e,selected,[],undefined,undefined,after,stay,until);
      if(!next)planButton.remove();
      else planButton.textContent=label+' · '+shortDate(next.date)+' '+next.time;
    });
    venue.after(planButton);
  }
  const actions=el('div','card-controls');
  actions.append(body.querySelector('.detail-link')!);
  const plan=body.querySelector('.card-plan');if(plan)actions.append(plan);
  body.append(actions);
  article.append(poster, body); return article;
}
