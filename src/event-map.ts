import type { CultureEvent } from './events.ts';
import { boundaries } from './boundaries.ts';
import { districtName } from './districts.ts';
import { discovery } from './discovery.ts';
import { messages, type Locale } from './i18n.ts';
import { displayEvent, type TranslationMap } from './translations.ts';
import { el,button } from './dom.ts';

function svg<K extends keyof SVGElementTagNameMap>(tag:K, attrs:Record<string,string|number>) {
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,String(v));
  return node;
}
export function point(e:CultureEvent) {
  if(e.longitude===undefined || e.latitude===undefined) return;
  const x=(e.longitude-126.74)*1500, y=(37.73-e.latitude)*1890;
  if(x>=0 && x<=700 && y>=0 && y<=620) return {x,y};
}
export function cluster(items: CultureEvent[], span:number) {
  const groups: {x:number; y:number; events:CultureEvent[]}[]=[];
  for (const e of items) {
    const p=point(e);
    if (!p) continue;
    const group=groups.find(g=>Math.hypot(g.x-p.x,g.y-p.y)<span*0.105);
    if(group) group.events.push(e);
    else groups.push({...p,events:[e]});
  }
  return groups;
}

export function eventMap(events:CultureEvent[],locale:Locale,translations:TranslationMap,initial:string,open:(e:CultureEvent)=>void) {
  const c=discovery[locale], root=el('section','event-map');
  const board=el('div','map-board'), panel=el('div','map-list');
  const map=svg('svg',{viewBox:'0 0 700 620',role:'group','aria-label':c.map});
  const picker=el('select'); picker.setAttribute('aria-label',c.choose);
  const groups=new Map<string,CultureEvent[]>();
  for(const e of events) {
    if (!groups.has(e.district)) groups.set(e.district,[]);
    groups.get(e.district)!.push(e);
  }
  const overview=el('option','',c.choose+' · '+events.length); overview.value=''; picker.append(overview);
  for (const [key,items] of [...groups].sort(([a],[b])=>a.localeCompare(b,'ko'))) {
    if (!key) continue;
    const option=el('option','',districtName(key,locale)+' · '+items.length); option.value=key; picker.append(option);
  }
  const nearby = {ko:'가까운 장소는 묶어 표시합니다. 숫자를 눌러 행사를 확인하세요.',en:'Nearby venues are grouped. Select a number to see events.',ja:'近くの会場はまとめて表示します。数字を選んでください。',es:'Los lugares cercanos se agrupan. Selecciona un número para ver los eventos.'}[locale];
  const info=el('p','map-hint',c.hint);
  const credit=el('small','map-credit',c.adapted+' · ');
  for (const [name,url] of [['geoBoundaries / citypopulation.de (2020)','https://www.geoboundaries.org/api/current/gbOpen/KOR/ADM2/'],['CC BY 3.0','https://creativecommons.org/licenses/by/3.0/']] as const) {
    const a=el('a','',name); a.href=url; a.target='_blank'; a.rel='noopener noreferrer'; credit.append(a,' ');
  }
  board.append(info,map,credit);
  const side=el('div','map-side'); side.append(picker,panel); root.append(board,side);
  function draw(area:string) {
    picker.value=area; panel.replaceChildren(); map.replaceChildren();
    const items=groups.get(area) && area ? groups.get(area)! : events;
    const focus=boundaries[area];
    const locations=items.map(point).filter(p=>p!==undefined);
    const span=focus ? Math.max(185,...locations.map(p=>Math.max(Math.abs(p.x-focus.x),Math.abs(p.y-focus.y))*2+45)) : 700;
    const dots=focus ? cluster(items,span) : [];
    map.setAttribute('viewBox',focus ? [focus.x-span/2,focus.y-span/2,span,span].join(' ') : '0 0 700 620');
    for (const [key,b] of Object.entries(boundaries)) {
      const n=groups.get(key)?.length||0;
      const path=svg('path',{d:b.d,fill:area===key?'#a8ccbb':area||!n?'#e4e6dc':n>=12?'#70a893':'#c6dcd0'});
      if(n && !focus) path.addEventListener('click',()=>draw(key));
      map.append(path);
    }
    function marker(x:number,y:number,value:string,name:string,action:()=>void) {
      const g=svg('g',{transform:'translate('+x+' '+y+') scale('+span/700+')',role:'button',tabindex:0,'aria-label':name});
      const title=svg('title',{}); title.textContent=name;
      const text=svg('text',{y:1,class:focus?'venue-count':''}); text.textContent=value;
      g.append(title,svg('circle',{r:focus ? 34 : 23}),text);
      g.addEventListener('click',action);
      g.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();action();}});
      map.append(g);
    }
    function rows(list:CultureEvent[]) {
      panel.replaceChildren();
      if(list!==items) panel.append(button('← '+districtName(area,locale)+' · '+items.length,()=>rows(items)));
      for(const e of list) {
        const row=button('',()=>open(e),'map-event');
        const title=el('strong','',displayEvent(e,translations.get(e.id)).title);
        title.lang=translations.get(e.id)?.title ? locale : 'ko';
        row.append(el('small','',[districtName(e.district,locale),displayEvent(e,translations.get(e.id)).place,e.start,point(e)?'':c.noPin].filter(Boolean).join(' · ')),title);
        panel.append(row);
      }
      panel.scrollTop=0;
    }
    rows(items);
    if(!focus) {
      info.textContent=c.hint;
      for(const [key,b] of Object.entries(boundaries)) {
        const n=groups.get(key)?.length;
        if(n) marker(b.x,b.y,String(n),districtName(key,locale)+' · '+n,()=>draw(key));
      }
    } else {
      info.replaceChildren(button('← '+c.choose,()=>draw('')),el('strong','',districtName(area,locale)+' · '+items.length));
      for(const p of dots) marker(p.x,p.y,String(p.events.length),[...new Set(p.events.map(e=>e.place))].join(' · ')+' · '+p.events.length,()=>{
        if(p.events.length===1) open(p.events[0]!);
        else { rows(p.events); panel.querySelector('button')?.focus(); }
      });
      info.append(el('small','',dots.length ? nearby : c.noPin));
    }
    panel.setAttribute('aria-label',messages[locale].results+' · '+items.length);
  }
  picker.onchange=()=>draw(picker.value);
  draw(initial);
  return root;
}
