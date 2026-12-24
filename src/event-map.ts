import {read,write} from './preferences.ts';
import {safeUrl} from './events.ts';
import {formatEventDate} from './format.ts';
import {distance} from './distance.ts';
import type { CultureEvent } from './events.ts';
import { slug } from './share.ts';
import { mapLinks } from './maps.ts';
import type { boundaries as shape } from './boundaries.ts';
import { districtName } from './districts.ts';
import { discovery } from './discovery.ts';
import { messages, type Locale } from './i18n.ts';
import { displayEvent, type TranslationMap } from './translations.ts';
import { el,button,venueCopy } from './dom.ts';

function svg<K extends keyof SVGElementTagNameMap>(tag:K, attrs:Record<string,string|number>) {
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,String(v));
  return node;
}
import {point,cluster} from './geometry.ts';
export {point,cluster} from './geometry.ts';
let locatedAt=0,expiry=0;
let nearbyPosition:GeolocationCoordinates|undefined,nearbyRadius=0;
const zoomMemory=new Map<string,{level:number;x:number;y:number}>();
let restoreExpanded=false,venueOrigin='';
export function eventMap(boundaries:typeof shape,events:CultureEvent[],locale:Locale,translations:TranslationMap,initial:string,open:(e:CultureEvent)=>void,
  pick:(key:string)=>void,saved:Set<string>,bookmark:(e:CultureEvent,b:HTMLButtonElement)=>void,planFrom:(area:string)=>void) {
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
    const option=el('option','',districtName(key,locale)+' · '+items.length+' / '+messages[locale].free+' '+items.filter(e=>e.free).length); option.value=key; picker.append(option);
  }
  const nearby = {ko:'가까운 장소는 묶어 표시합니다. 숫자를 눌러 행사를 확인하세요.',en:'Nearby venues are grouped. Select a number to see events.',ja:'近くの会場はまとめて表示します。数字を選んでください。',es:'Los lugares cercanos se agrupan. Selecciona un número para ver los eventos.'}[locale];
  const info=el('p','map-hint',c.hint);
  const credit=el('small','map-credit',c.adapted+' · ');
  for (const [name,url] of [['geoBoundaries / citypopulation.de (2020)','https://www.geoboundaries.org/api/current/gbOpen/KOR/ADM2/'],['CC BY 3.0','https://creativecommons.org/licenses/by/3.0/']] as const) {
    const a=el('a','',name); a.href=url; a.target='_blank'; a.rel='noopener noreferrer'; credit.append(a,' ');
  }
  const keys=el('details','area-key');
  keys.append(el('summary','',messages[locale].district+' · '+groups.size));

  const frame=el('div','map-frame'),zoom=el('div','zoom');
  frame.append(map);
  let level=1;
  const sizes=['normal','large','largest'];
  function resize(delta:number){
    level=Math.max(1,Math.min(3,level+delta));
    frame.className='map-frame '+sizes[level-1];
    frame.scrollLeft=(frame.scrollWidth-frame.clientWidth)/2;
    frame.scrollTop=(frame.scrollHeight-frame.clientHeight)/2;
    scale.textContent=level+'×';remember();
  }
  const remember=()=>zoomMemory.set(initial,{level,x:frame.scrollLeft,y:frame.scrollTop});
  frame.onscroll=remember;
  const scale=el('span','','1×');
  zoom.append(button('−',()=>resize(-1)),scale,button('+',()=>resize(1),'zoom-in'));
  const readout=el('span','area-name');
  readout.setAttribute('role','status');
  const zoomText={ko:['축소','확대'],en:['Zoom out','Zoom in'],ja:['縮小','拡大'],es:['Alejar','Acercar']}[locale];
  zoom.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-label',zoomText[i]!));
  const reset=button('1:1',()=>resize(-3),'zoom-reset');
  reset.setAttribute('aria-label',messages[locale].reset);
  zoom.append(reset);
  const [fullText,exitText,starText,onlyText]=({ko:['지도 크게','축소 보기','즐겨찾기','즐겨찾는 장소만'],en:['Expand map','Exit map','Favorite','Favorite places only'],ja:['地図を拡大','戻る','お気に入り','お気に入りの会場'],es:['Ampliar mapa','Volver','Favorito','Solo lugares favoritos']} as const)[locale];
  const stored=read('hiken:venues');
  const places=new Set<string>(Array.isArray(stored)?stored.filter(s=>typeof s==='string').slice(0,100):[]);
  function favorite(key:string,title:string){
    const btn=button('',()=>{
      if(places.has(key))places.delete(key);
      else if(places.size<100)places.add(key);else return;
      if(!write('hiken:venues',[...places])){if(places.has(key))places.delete(key);else places.add(key);alert(messages[locale].storage);return;}paint();refreshPlaces();
      if(only.checked)draw(initial);
    },'venue-star');
    function paint(){
      btn.textContent=(places.has(key)?'★ ':'☆ ')+title;
      btn.setAttribute('aria-pressed',String(places.has(key)));
      btn.setAttribute('aria-label',starText+' · '+title);
    }
    paint();return btn;
  }
  const only=el('input'),label=el('label');only.type='checkbox';only.onchange=()=>draw(initial);label.append(only,onlyText);
  const expand=button(fullText,()=>{
    const expanded=root.classList.toggle('map-expanded');
    expand.textContent=expanded?exitText:fullText;
    expand.setAttribute('aria-pressed',String(expanded));
  },'map-expand');
  const select=(key:string)=>{remember();restoreExpanded=root.classList.contains('map-expanded');pick(key);};
  if(restoreExpanded){restoreExpanded=false;expand.click();requestAnimationFrame(()=>expand.focus());}
  root.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&root.classList.contains('map-expanded')){expand.click();expand.focus();}});
  const summary=el('div','area-summary');
  const stats=el('details','map-stats');
  const heading=el('summary');
  stats.append(heading,summary);
  const toolbar=el('div','map-toolbar');
  toolbar.append(expand,zoom);
  const regionActions=el('div','choices');
  board.append(toolbar,frame,readout,info,regionActions,stats,keys,credit);
  let center=venueOrigin?events.find(e=>e.id===venueOrigin):undefined;
  let origin:Pick<GeolocationCoordinates,'latitude'|'longitude'>|undefined=nearbyPosition && Date.now()-locatedAt<600000?nearbyPosition:undefined;
  function scheduleExpiry(){
    clearTimeout(expiry);
    expiry=window.setTimeout(()=>{
      venueOrigin='';center=undefined;origin=nearbyPosition=undefined;nearbyRadius=0;radius.value='0';
      if(root.isConnected)draw(initial);
    },Math.max(0,locatedAt+600000-Date.now()));
  }
  if(center?.latitude!==undefined&&center.longitude!==undefined){
    origin={latitude:center.latitude,longitude:center.longitude};
  }else if(origin)scheduleExpiry();else{venueOrigin='';nearbyPosition=undefined;nearbyRadius=0;}
  const radius=el('select','radius');
  radius.setAttribute('aria-label',{ko:'직선거리 반경',en:'Radius',ja:'半径',es:'Radio'}[locale]);
  radius.append(new Option(messages[locale].all,'0'));
  for(const n of [0.5,1,2,3,5])radius.append(new Option(n+' km',String(n)));
  radius.value=String(nearbyRadius);
  radius.onchange=()=>{nearbyRadius=Number(radius.value);draw(initial);};
  const nearLabels={
   ko:['내 위치에서 가까운 순 · 직선거리','위치를 확인할 수 없어요. 지역을 선택해 주세요.','기본 순서','더 보기'],
   en:['Near me · straight-line distance','Location unavailable. Select a district.','Default order','Show more'],
   ja:['現在地から近い順 · 直線距離','位置情報を取得できません。区を選択してください。','元の順序','もっと見る'],
   es:['Cerca de mí · distancia en línea recta','Ubicación no disponible. Elige un distrito.','Orden inicial','Ver más']
  } as const;
  const [near,denied,back,more]=nearLabels[locale];
  const status=el('small');status.setAttribute('role','status');
  const locate=button(near,()=>{
    status.textContent='';
    if(origin){venueOrigin='';center=undefined;nearbyPosition=origin=undefined;nearbyRadius=0;radius.value='0';locate.textContent=near;draw(initial);return;}
    if(!navigator.geolocation){status.textContent=denied;return;}
    locate.disabled=true;
    navigator.geolocation.getCurrentPosition(pos=>{
      if(!root.isConnected)return;
      venueOrigin='';center=undefined;nearbyPosition=origin=pos.coords;locatedAt=Date.now();scheduleExpiry();locate.disabled=false;locate.textContent=back;draw(initial);
    },()=>{locate.disabled=false;status.textContent=denied;},{timeout:9000,maximumAge:60000});
  },'locate');
  const side=el('div','map-side'); const fold=button('',()=>{panel.hidden=!panel.hidden;syncFold();},'fold-list');
  function syncFold(){
    fold.setAttribute('aria-expanded',String(!panel.hidden));
    fold.textContent=messages[locale].list+(panel.hidden?' ＋':' −');
  }
  syncFold();
  const manage=el('details','manage-venues');
  function refreshPlaces(){
    const title=el('summary','',starText+' · '+places.size);
    manage.replaceChildren(title);
    for(const key of places){
      const [area,place]=key.split('|');
      const venue=place&&events.find(e=>e.place.trim()===place&&e.district===area);
      const name=venue?displayEvent(venue,translations.get(venue.id)).place:place||districtName(area!,locale);
      manage.append(button('× '+name,()=>{
        if(!write('hiken:venues',[...places].filter(id=>id!==key))){alert(messages[locale].storage);return;}places.delete(key);refreshPlaces();draw(initial);
      }));
    }
  }
  manage.ontoggle=()=>{if(manage.open)refreshPlaces();};
  refreshPlaces();
  side.append(label,manage,picker,locate,status,radius,fold,panel); root.append(board,side);
  function draw(area:string) {
    if(center)status.textContent='◎ '+displayEvent(center,translations.get(center.id)).place;
    else if(origin)status.textContent=near;
    radius.hidden=!origin;
    locate.textContent=origin?back:near;
    groups.clear();
    const scope=only.checked?events.filter(e=>places.has(e.district)||places.has(e.district+'|'+e.place.trim())):events;
    if(origin)for(const opt of Array.from(radius.options).slice(1)){
      const n=Number(opt.value);
      opt.textContent=n+' km · '+scope.filter(e=>(!area||area===e.district)&&distance(origin!,e)<=n).length;
    }
    const within=origin&&nearbyRadius?scope.filter(e=>distance(origin!,e)<=nearbyRadius):scope;
    for(const e of within){
      if(!groups.has(e.district))groups.set(e.district,[]);
      groups.get(e.district)!.push(e);
    }
    overview.textContent=c.choose+' · '+within.length;
    for(const opt of Array.from(picker.options))if(opt.value){
      const rows=groups.get(opt.value)||[];
      opt.textContent=districtName(opt.value,locale)+' · '+rows.length+' / '+messages[locale].free+' '+rows.filter(e=>e.free).length;
    }
    keys.replaceChildren(el('summary','',messages[locale].district+' · '+groups.size));
    for(const [k,items] of groups)if(k)keys.append(button(districtName(k,locale)+' · '+items.length,()=>select(k)));
    stats.querySelector('.map-legend')?.remove();readout.textContent='';
    picker.value=area; panel.replaceChildren(); map.replaceChildren();
    const items=area?(groups.get(area)||[]):within;
    const focus=boundaries[area];
    const locations=items.map(point).filter(p=>p!==undefined);
    const span=focus ? Math.max(185,...locations.map(p=>Math.max(Math.abs(p.x-focus.x),Math.abs(p.y-focus.y))*2+45)) : 700;
    const dots=focus ? cluster(items,span) : [];
    map.setAttribute('viewBox',focus ? [focus.x-span/2,focus.y-span/2,span,span].join(' ') : '0 0 700 620');
    for (const [key,b] of Object.entries(boundaries)) {
      const n=groups.get(key)?.length||0;
      const path=svg('path',{d:b.d,fill:area===key?'#a8ccbb':area||!n?'#e4e6dc':n>=12?'#70a893':'#c6dcd0'});
      if(n && !focus) path.addEventListener('click',()=>select(key));
      map.append(path);
    }
    function marker(x:number,y:number,value:string,name:string,action:()=>void) {
      const g=svg('g',{transform:'translate('+x+' '+y+') scale('+span/700+')',role:'button',tabindex:0,'aria-label':name});
      const title=svg('title',{}); title.textContent=name;
      const text=svg('text',{y:1,class:focus?'venue-count':''}); text.textContent=value;
      const nearest=focus?73:Math.min(...Object.values(boundaries).map(b=>Math.hypot(b.x-x,b.y-y)).filter(d=>d>0));
      const radius=Math.min(focus?36:35,nearest/2-1);
      g.append(title,svg('circle',{r:radius,opacity:0}),svg('circle',{r:Math.min(radius-1.5,focus?34:25)}),text);
      const show=()=>{readout.textContent=name.split(' · ')[0]||'';};
      g.addEventListener('focus',show);g.addEventListener('pointerenter',show);
      function activate(){action();if(focus)g.setAttribute('aria-pressed','true');}
      g.addEventListener('click',activate);
      g.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();activate();}});
      if(!focus){
        const caption=svg('text',{y:20,class:'region-label'});
        caption.textContent=name.split(' · ')[0]!.replace(/-gu$/i,'');
        g.append(caption);
      }
      map.append(g);
    }
    function rows(list:CultureEvent[]) {
      panel.replaceChildren();panel.hidden=false;syncFold();
      const count=document.querySelector('.result-count');
      summary.replaceChildren();
      const areaTitle=area?districtName(area,locale):messages[locale].all;
      heading.textContent=areaTitle+' · '+list.length;
      summary.append(el('strong','',messages[locale].free+' '+list.filter(e=>e.free).length+' / '+messages[locale].paid+' '+list.filter(e=>!e.free&&e.fee).length));
      const sections=(['festival','exhibition','performance'] as const).map(k=>({k,n:list.filter(e=>e.category===k).length})).filter(g=>g.n).sort((a,b)=>b.n-a.n);
      if(sections.length)summary.append(el('small','',sections.map(g=>messages[locale][g.k]+' '+g.n).join(' · ')));
      regionActions.replaceChildren();
      if(area)regionActions.append(favorite(area,areaTitle));
      if(area)regionActions.append(button({ko:'이 지역에서 코스 만들기',en:'Plan from here',ja:'ここからコースを作成',es:'Crear ruta desde aquí'}[locale],()=>planFrom(area),'plan-from'));
      if(count)count.textContent=list.length.toLocaleString(locale)+' '+messages[locale].count;
      panel.setAttribute('aria-label',messages[locale].results+' · '+list.length);
      map.querySelectorAll('[aria-pressed]').forEach(g=>g.removeAttribute('aria-pressed'));
      if(!list.length&&origin&&nearbyRadius){
        const wider=[1,2,3,5].find(n=>n>nearbyRadius)||0;
        panel.append(button('↗ '+(wider?wider+' km':messages[locale].all),()=>{nearbyRadius=wider;radius.value=String(wider);draw(area);},'expand-radius'));
      }
      if(!list.length)panel.append(el('p','muted',messages[locale].empty));
      if(list!==items) panel.append(button('← '+areaTitle+' · '+items.length,()=>rows(items)));
      const ordered=origin?[...list].sort((a,b)=>distance(origin!,a)-distance(origin!,b)):list;
      const venues=new Map<string,CultureEvent[]>();
      for(const e of ordered){
        const key=e.district+'|'+(e.place.trim()||e.id);
        if(!venues.has(key))venues.set(key,[]);
        venues.get(key)!.push(e);
      }
      const sorted=[...venues.values()].flat();
      let offset=0;
      const next=button(more,()=>appendPage(),'more-places');
      function appendPage(){
      next.remove();
      for(const e of sorted.slice(offset,offset+20)) {
        const row=button('',()=>open(e),'map-event');
        const title=el('strong','',displayEvent(e,translations.get(e.id)).title);
        title.lang=translations.get(e.id)?.title ? locale : 'ko';
        row.append(el('small','',[districtName(e.district,locale),displayEvent(e,translations.get(e.id)).place,[...new Set([e.start,e.end])].map(d=>formatEventDate(d,locale)).join(' – '),point(e)?'':c.noPin].filter(Boolean).join(' · ')),title);
        if(origin&&Number.isFinite(distance(origin,e))){
          const km=distance(origin,e);
          const label={ko:'직선거리 기준 도보 약',en:'Direct distance, walk ≈',ja:'直線距離換算 徒歩約',es:'En línea recta, a pie ≈'}[locale];
          row.prepend(el('strong','distance',km.toLocaleString(locale,{maximumFractionDigits:2})+' km · '+label+' '+Math.max(1,Math.ceil(km*15))+' min'));
        }
        const src=safeUrl(e.image,true);
        if(src){
          const thumbnail=el('img','map-thumb');thumbnail.alt='';thumbnail.loading='lazy';thumbnail.referrerPolicy='no-referrer';
          thumbnail.onerror=()=>thumbnail.remove();thumbnail.src=src;row.prepend(thumbnail);
        }
        const card=el('div','venue-card');
        const fav=button(saved.has(e.id)?'♥':'♡',()=>bookmark(e,fav));
        fav.dataset.event=slug(e);
        fav.setAttribute('aria-label',saved.has(e.id)?messages[locale].unsave:messages[locale].save);
        fav.setAttribute('aria-pressed',String(saved.has(e.id)));
        const route=el('a','','Google Maps ↗');
        route.href=mapLinks(e).google;route.target='_blank';route.rel='noopener noreferrer';
        const group=venues.get(e.district+'|'+(e.place.trim()||e.id))!;
        if(group[0]===e&&e.place.trim()){
          const name=displayEvent(e,translations.get(e.id)).place;
          const head=el('div','venue-group');head.append(favorite(e.district+'|'+e.place.trim(),name),venueCopy(e,locale));
          if(group.length>1)head.append(button(String(group.length)+' ↗',()=>rows(group),'venue-only'));
          if(e.latitude!==undefined&&e.longitude!==undefined){
            const around={ko:'이 장소 주변',en:'Near this venue',ja:'会場周辺',es:'Cerca del recinto'}[locale];
            head.append(button('◎ '+around,()=>{
              clearTimeout(expiry);nearbyPosition=undefined;center=e;venueOrigin=e.id;
              origin={latitude:e.latitude!,longitude:e.longitude!};
              nearbyRadius=1;radius.value='1';draw(area);radius.focus();
            },'venue-near'));
          }
          panel.append(head);
        }
        row.onfocus=row.onpointerenter=()=>{
          const pin=dots.findIndex(p=>p.events.includes(e));
          map.querySelectorAll('g[role=button]').forEach((g,i)=>g.classList.toggle('venue-focus',i===pin));
        };
        row.onblur=row.onpointerleave=()=>map.querySelector('.venue-focus')?.classList.remove('venue-focus');
        card.append(row,fav,route);
        row.addEventListener('click',()=>{panel.querySelector('.map-event[aria-current]')?.removeAttribute('aria-current');row.setAttribute('aria-current','true');});panel.append(card);
      }
      offset+=20;
      if(offset<sorted.length)panel.append(next);
      }
      appendPage();
      panel.scrollTop=0;
    }
    rows(items);
    if(!focus) {
      info.replaceChildren();
      const legend=el('span','map-legend');
      for(const label of ['0','1–11','12+'])legend.append(el('span','',label));
      stats.append(legend);info.append(el('small','',c.hint));
      for(const [key,b] of Object.entries(boundaries)) {
        const n=groups.get(key)?.length;
        if(n) marker(b.x,b.y,String(n),districtName(key,locale)+' · '+n,()=>select(key));
      }
    } else {
      info.replaceChildren(button('← '+c.choose,()=>select('')),el('strong','',districtName(area,locale)+' · '+items.length));
      for(const p of dots) marker(p.x,p.y,String(p.events.length),[...new Set(p.events.map(e=>displayEvent(e,translations.get(e.id)).place))].join(' · ')+' · '+p.events.length,()=>{
        panel.hidden=false;syncFold();rows(p.events);
        panel.querySelector('button')?.focus({preventScroll:true});
        panel.scrollIntoView({block:'nearest'});
      });
      info.append(el('small','',dots.length ? nearby : c.noPin));
    }
    panel.setAttribute('aria-label',messages[locale].results+' · '+items.length);
  }
  picker.onchange=()=>select(picker.value);
  draw(initial);
  const last=zoomMemory.get(initial);
  if(last)requestAnimationFrame(()=>{
    if(!root.isConnected)return;
    resize(last.level-1);frame.scrollLeft=last.x;frame.scrollTop=last.y;
  });
  return root;
}
