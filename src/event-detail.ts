import {reservation} from './hours.ts';
import {feeText} from './pricing.ts';
import {read,write} from './preferences.ts';
import {seoulToday} from './events.ts';
import type { CultureEvent } from './events.ts';
import {hours,hourLabels} from './hours.ts';
import { safeUrl } from './events.ts';
import { calendarLinks,pathFor } from './share.ts';
import { mapLinks } from './maps.ts';
import { messages } from './i18n.ts';
import type { Locale } from './i18n.ts';
import { extra } from './enhancements-i18n.ts';
import { el, button } from './dom.ts';
import { formatEventDate } from './format.ts';
import { displayEvent, translationComplete, translationCopy, validFields } from './translations.ts';
import type { Translation } from './translations.ts';

export function summary(e:CultureEvent,l:Locale){
 const period=[...new Set([e.start,e.end])].map(d=>formatEventDate(d,l)).join(' – ');
 const info=[messages[l][e.category],e.place,period,e.time,e.free?messages[l].free:e.fee,e.audience].filter(Boolean);
 return {ko:'제공된 정보로 구성한 안내',en:'Based on supplied event details',ja:'提供情報に基づく概要',es:'Resumen basado en los datos disponibles'}[l]+'\n'+info.join(' · ');
}

export function showEventDetail(e: CultureEvent, locale: Locale, initialFields: Translation = {}, nearby: {title:string; open:()=>void}[] = []) {
  const t = () => messages[locale];
  const x = () => extra[locale];
  const formatted = (key: string) => formatEventDate(key, locale);
  const dialog = el('dialog', 'detail-dialog'); const close = button(`${t().close} ×`, () => dialog.close(), 'close');
  dialog.setAttribute('aria-labelledby', 'detail-title');
  dialog.append(close);
  if (e.image) { const img = el('img', 'detail-poster'); img.src = safeUrl(e.image, true); img.alt = displayEvent(e,initialFields).title;
    const zoom=button({ko:'포스터 확대',en:'Zoom poster',ja:'ポスターを拡大',es:'Ampliar cartel'}[locale],()=>{
      const large=el('dialog','lightbox');
      const poster=el('img');poster.src=img.src;poster.alt=img.alt;
      large.setAttribute('aria-label',img.alt);large.append(button(t().close,()=>large.close()),poster);
      large.onclose=()=>large.remove();dialog.append(large);large.showModal();
    },'enlarge');
    zoom.setAttribute('aria-label',zoom.textContent!);zoom.replaceChildren(img);zoom.classList.add('art-zoom');img.onload=()=>img.classList.add('ready');img.onerror=()=>{zoom.replaceWith(el('div','missing-art',t()[e.category]));};dialog.append(zoom); img.referrerPolicy = 'no-referrer'; img.addEventListener('error', () => img.remove());  }
  const heading = el('h2', '', e.title); heading.id = 'detail-title'; heading.lang = 'ko';
  dialog.append(el('span', 'badge', t()[e.category]));
  if(e.free)dialog.append(el('span','badge free',t().free));
  if(hours(e).booking)dialog.append(el('span','badge end-badge',hourLabels[locale].book));
  const facts=el('div','detail-facts');
  const where=el('span','',e.place);
  facts.append(el('strong','',formatted(e.start)+(e.end===e.start?'':' – '+formatted(e.end))),where,
    el('span','',feeText(e,locale)+' · '+reservation(e,locale)));
  const copyPlace=button({ko:'장소 복사',ja:'会場をコピー',en:'Copy venue',es:'Copiar lugar'}[locale],async()=>{
    const value=[e.district,e.place].filter(Boolean).join(' ');
    try{await navigator.clipboard.writeText(value);copyPlace.textContent='✓ '+t().place;}
    catch{prompt(t().place,value);}
  });
  if(e.place)facts.append(copyPlace);
  dialog.append(heading,facts);
  const dl = el('dl');
  const values = { place: el('dd', '', e.place), fee: el('dd', '', e.fee || t().unknown), audience: el('dd', '', e.audience || t().unknown), time: el('dd', '', e.time || t().unknown) };
  dl.append(el('dt', '', t().period), el('dd', '', e.start === e.end ? formatted(e.start) : `${formatted(e.start)} — ${formatted(e.end)}`));
  for (const key of ['time', 'fee', 'place', 'audience'] as const) { if(!e[key]||key==='fee'&&e.fee.trim()==='무료')continue; dl.append(el('dt', '', key === 'time' ? x().time : t()[key]), values[key]); }
  const description = el('p', 'program', e.description || summary(e,locale)); description.lang = e.description?'ko':locale;
  dl.prepend(el('dt','',{ko:'관람 안내',en:'Admission',ja:'観覧案内',es:'Acceso'}[locale]),el('dd','fee-summary',feeText(e,locale)+' · '+reservation(e,locale)));
  const origin=el('small','source-label');
  const provenance=(translated=false)=>{
    origin.textContent=!e.description?{ko:'행사 정보로 만든 요약',en:'Summary from event details',ja:'イベント情報の要約',es:'Resumen de la ficha'}[locale]:
      translated?x().machine:{ko:'서울시 원문',en:'Original · Seoul',ja:'ソウル市の原文',es:'Original de Seúl'}[locale];
  };
  provenance();
  dialog.append(dl, el('h3', '', x().description),origin, description);
  const missing=[!e.time&&x().time,!e.free&&!e.fee&&t().fee,!e.audience&&t().audience].filter(Boolean);
  if(missing.length)facts.append(el('small','',t().unknown+' · '+missing.join(' · ')));
  if(/휴관|휴무|사전\s*예약|예약\s*필수/.test([e.time,e.description,e.fee].join(' '))){
    dl.before(el('p','visit-note',{ko:'방문 전 휴관일·예약 조건을 공식 안내에서 확인하세요.',en:'Check closures and booking requirements before visiting.',ja:'休館日と予約条件を公式サイトでご確認ください。',es:'Consulta los cierres y requisitos de reserva antes de ir.'}[locale]));
  }
  const translateStatus = el('p', 'muted'); translateStatus.setAttribute('role', 'status');
  const controller = new AbortController();
  if (locale !== 'ko') {
    let translated = initialFields, showingTranslation = true;
    const update = () => {
      const fields = showingTranslation ? translated : {};
      const display = displayEvent(e, fields);
      where.textContent=display.place;where.lang=fields.place?locale:'ko';heading.textContent = display.title; heading.lang = fields.title !== undefined ? locale : 'ko';
      provenance(!!fields.description);
      description.textContent = display.description || summary(display,showingTranslation?locale:'ko'); description.lang = fields.description !== undefined || (!display.description && showingTranslation) ? locale : 'ko';
      for (const key of ['time', 'fee', 'place', 'audience'] as const) {
        values[key].textContent = display[key] || t().unknown;
        values[key].lang = fields[key] !== undefined || key === 'fee' && e.free ? locale : 'ko';
      }
      translate.textContent = showingTranslation ? x().original : x().translated;
      translateStatus.textContent = showingTranslation ? (translationComplete(e, fields) ? x().machine : translationCopy[locale].pending) : '';
    };
    const translate = button(x().original, () => { showingTranslation = !showingTranslation; update(); }, 'translate-button');
    update();
    facts.after(translate,translateStatus);
    dialog.append(el('p','muted',translationCopy[locale].notice));
    // Reading a stored translation never consumes the provider's translation quota.
    if(!translationComplete(e,initialFields))void (async () => {
      try {
        const response = await fetch(`/api/translate?${new URLSearchParams({ id: e.id, lang: locale })}`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]) });
        const data = await response.json() as { fields?: unknown; locale?: unknown };
        if (!response.ok || data.locale !== locale || !validFields(data.fields)) throw new Error('TRANSLATION_FAILED');
        if (!controller.signal.aborted) { translated = { ...translated, ...data.fields }; update(); }
      } catch { if (!controller.signal.aborted && !Object.keys(translated).length) translateStatus.textContent = x().translationError; }
    })();
  }
  const [copy,copied,share,calendar,directions,related] = ({
    ko:['링크 복사','복사 완료','공유','종일 일정으로 저장','길찾기','같은 지역 행사'],
    en:['Copy link','Copied','Share','Save as an all-day event','Directions','In this district'],
    ja:['リンクをコピー','コピーしました','共有','終日予定として保存','経路','同じ区のイベント'],
    es:['Copiar enlace','Copiado','Compartir','Guardar como evento de día completo','Cómo llegar','En el mismo distrito']
  } as const)[locale];
  const tools=el('div','detail-tools');
  const shareUrl=new URL(pathFor(e,locale),location.origin);
  let link=shareUrl.href;
  const copyButton=button(copy,async()=>{
    try { await navigator.clipboard.writeText(link); copyButton.textContent=copied; }
    catch { const input=el('input'); input.readOnly=true; input.value=link; tools.replaceChildren(input); input.select(); }
  });
  tools.append(copyButton);
  if(typeof navigator.share==='function') tools.append(button(share,()=>void navigator.share({url:link,title:heading.textContent||e.title}).catch(()=>{})));
  const dates=el('details','calendar-export');
  const google=el('a','map-link','Google Calendar ↗'),file=el('a','map-link','Apple / ICS ↓');

  const label=el('summary'),allDay=el('input'),choice=el('label','all-day',calendar);
  allDay.type='checkbox';choice.prepend(allDay);
  dates.append(label,choice,google,file);dialog.append(tools);dl.after(dates);
  let selected:import('./visits.ts').Visit|undefined;
  function syncLinks(){
    dates.hidden=!selected;
    shareUrl.search='';
    if(locale!=='ko')shareUrl.searchParams.set('lang',locale);
    if(selected){
      shareUrl.searchParams.set('date',selected.date);
      shareUrl.searchParams.set('time',selected.time);
      shareUrl.searchParams.set('duration',String(selected.duration||60));
    }
    link=shareUrl.href;copyButton.textContent=copy;
    if(file.href)URL.revokeObjectURL(file.href);
    if(!selected)return;
    const {date,time}=selected;
    label.textContent=(allDay.checked?calendar:messages[locale].calendar)+' · '+date+(allDay.checked?'':' '+time+' KST');
    const links=calendarLinks({...displayEvent(e,initialFields),start:date,end:date},link,allDay.checked?undefined:selected);
    google.href=links.google;google.target='_blank';google.rel='noopener noreferrer';
    file.href=URL.createObjectURL(new Blob([links.ics],{type:'text/calendar;charset=utf-8'}));file.download='hiken.ics';
  }
  allDay.onchange=syncLinks;
  dialog.addEventListener('visit-change',ev=>{selected=(ev as CustomEvent).detail;syncLinks();});
  dialog.addEventListener('close',()=>URL.revokeObjectURL(file.href),{once:true});
  dates.hidden=true;
  if(hours(e).holiday)dialog.append(el('p','visit-note',{ko:'공휴일 운영 여부 확인',en:'Check holiday hours',ja:'祝日の営業を確認',es:'Consulta el horario festivo'}[locale]));
  const map = el('section', 'map-panel'); map.append(el('h3', '', x().map), el('p', 'muted', x().mapHint));
  const mapActions = el('div', 'map-actions');
  for (const [key, url] of Object.entries(mapLinks(e))) { const a = el('a', 'map-link', `${x()[key as 'naver' | 'kakao' | 'google']} ↗`); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.addEventListener('click',()=>write('hiken:mapProvider',key));
    if(read('hiken:mapProvider')===key){a.textContent='★ '+a.textContent;mapActions.prepend(a);}else mapActions.append(a); }
  map.append(mapActions); dialog.append(map, el('p', 'muted', translationCopy[locale].note));
  if(nearby.length){
    const more=el('section','related'); more.append(el('h3','',related));
    for(const other of nearby) more.append(button(other.title,()=>{dialog.close();other.open();}));
    dialog.append(more);
  }
  const actions=el('div','detail-actions');
  actions.append(button(directions,()=>{map.scrollIntoView({block:'center'});mapActions.querySelector('a')?.focus({preventScroll:true});}));
  const url = safeUrl(e.url);
  if (url) { const a = el('a', 'primary', `${t().official} ↗`); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; actions.append(a); }
  const jump=el('nav','detail-jump');
  const [info,visit]=({ko:['정보','방문'],en:['Info','Visit'],ja:['情報','訪問'],es:['Datos','Visita']} as const)[locale];
  for(const [name,target] of [[info,'dl'],[visit,'.visit-picker'],[x().map,'.map-panel'],[related,'.related']] as const){
    if(target==='.related'&&!nearby.length||target==='.visit-picker'&&e.end<seoulToday())continue;
    jump.append(button(locale==='es'?(target==='.map-panel'?'Mapa':target==='.related'?'Zona':name):name,()=>{
      const section=dialog.querySelector<HTMLElement>(target);
      if(section?.parentElement instanceof HTMLDetailsElement)section.parentElement.open=true;
      if(section){section.tabIndex=-1;section.focus();section.scrollIntoView({block:'center'});}
    }));
  }
  (dialog.querySelector('.detail-facts')||heading).after(jump);
  dialog.append(actions);
  dialog.addEventListener('close', () => { controller.abort(); dialog.remove(); });
  dialog.addEventListener('click', ev => { if (ev.target === dialog) { const r = dialog.getBoundingClientRect(); if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) dialog.close(); } });
  document.body.append(dialog); dialog.showModal(); return dialog;
}

export {attachPlan} from './detail-plan.ts';
