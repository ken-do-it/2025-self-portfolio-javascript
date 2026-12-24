import {pathFor} from './share.ts';
import {available} from './hours.ts';
import {distance} from './distance.ts';
import {read,write} from './preferences.ts';
import {el,button} from './dom.ts';
import type {Locale} from './i18n.ts';
import type {CultureEvent} from './events.ts';
import {displayEvent,type TranslationMap} from './translations.ts';
import {point} from './geometry.ts';
import {mapLinks} from './maps.ts';
import {pauseID,type Visit} from './visits.ts';
const ns='http://www.w3.org/2000/svg';
function shape(tag:string,attributes:Record<string,string|number>){
 const item=document.createElementNS(ns,tag);
 for(const [k,v] of Object.entries(attributes))item.setAttribute(k,String(v));
 return item;
}
export function routeMap(visits:Visit[],index:Map<string,CultureEvent>,lang:Locale,tr:TranslationMap){
 const panel=el('details','route-map');
 const [title,missing,edit]={
 ko:['일정 지도 · 직선 연결','위치 미확인','수정'],en:['Itinerary · straight lines','No location','Edit'],
 ja:['旅程マップ・直線','位置不明','編集'],es:['Mapa · líneas rectas','Sin ubicación','Editar']
 }[lang] as [string,string,string];
 panel.append(el('summary','',title));
 panel.ontoggle=async()=>{
   if(!panel.open||panel.childElementCount>1)return;
   try{
    const {boundaries}=await import('./boundaries.ts');
    if(!panel.isConnected||panel.childElementCount>1)return;
    const dates=[...new Set(visits.map(v=>v.date))];
    const selector=el('select'),provider=el('select');
    selector.setAttribute('aria-label',title);provider.setAttribute('aria-label','Maps');
    for(const date of dates)selector.append(new Option(date,date));
    for(const name of ['google','naver','kakao'])provider.append(new Option(name.toUpperCase(),name));
    provider.value=String(read('hiken:mapProvider'));if(!provider.value)provider.selectedIndex=0;
    const refresh=()=>panel.querySelectorAll<HTMLAnchorElement>('a[data-stop]').forEach(a=>{
      const e=index.get(a.dataset.stop!)!;
      a.href=mapLinks(e)[provider.value as 'google'|'naver'|'kakao'];a.textContent=provider.value.toUpperCase()+' ↗';
    });
    provider.onchange=()=>{write('hiken:mapProvider',provider.value);refresh();};
    selector.onchange=()=>panel.querySelectorAll<HTMLElement>('[data-day]').forEach(el=>el.hidden=el.dataset.day!==selector.value);
    const radius=el('select','radius');
    radius.setAttribute('aria-label',{ko:'주변 반경',en:'Search radius',ja:'検索半径',es:'Radio de búsqueda'}[lang]);
    for(const n of [0.5,1,2,5])radius.append(new Option(n+' km',String(n)));
    radius.value='1';
    const nearby:(()=>void)[]=[];
    radius.onchange=()=>nearby.forEach(draw=>draw());
    panel.append(selector,provider,radius);
    for(const date of dates){
     const group=el('section');group.dataset.day=date;group.hidden=date!==dates[0];panel.append(group);
     const stops=visits.filter(v=>v.date===date&&v.id!==pauseID);
     let total=0,order=0,previous:CultureEvent|undefined;
     const svg=shape('svg',{viewBox:'0 0 700 620','aria-label':title+' '+date});
     group.append(el('h3','',date),svg);
     for(const b of Object.values(boundaries))svg.append(shape('path',{d:b.d,fill:'#cbdfd5',stroke:'#fff','stroke-width':2}));
     const markers=shape('g',{}),pins:{x:number;y:number}[]=[];
     let prev:ReturnType<typeof point>;
     visits.forEach((v,i)=>{
       if(v.date!==date||v.id===pauseID)return;
       const e=index.get(v.id),p=e&&point(e),row=el('div','route-row');
       order++;
       row.append(button((order===1?'▶ ':order===stops.length?'⚑ ':'')+order+' · '+v.time+' · '+(e?displayEvent(e,tr.get(v.id)).title:missing)+' · '+edit,()=>{
         const target=panel.parentElement?.querySelectorAll('.visit')[i];const day=target?.closest('details');if(day)day.open=true;
         panel.closest('.itinerary')?.classList.remove('reading');target?.scrollIntoView({block:'center'});target?.querySelector('input')?.focus({preventScroll:true});
       }));
       if(e){const link=el('a','','Google Maps ↗');link.href=mapLinks(e).google;link.target='_blank';link.rel='noopener noreferrer';link.dataset.stop=v.id;
         const place=e.district+' '+e.place;
         row.append(link,button('⧉ '+place,async()=>{try{await navigator.clipboard.writeText(place);}catch{prompt(title,place);}}));
         const links=el('div','near-stops');row.append(links);
         const draw=()=>{
           links.replaceChildren();
           const places=new Set<string>();
           const list=[...index].filter(([id,a])=>available(a,date)&&a.start<=date&&a.end>=date&&distance(a,e)<=Number(radius.value)&&!stops.some(s=>s.id===id)).sort((a,b)=>distance(a[1],e)-distance(b[1],e));
           for(const [,a] of list){
             if(places.has(a.place))continue;
             places.add(a.place);
             const alt=el('a','map-link',distance(a,e).toFixed(1)+' km · '+displayEvent(a,tr.get(a.id)).title+' ↗');
             alt.href=pathFor(a,lang);alt.target='_blank';alt.rel='noopener noreferrer';links.append(alt);
             if(places.size===3)break;
           }
         };
         nearby.push(draw);draw();
         if(previous){
           total+=distance(e,previous);
           const walk=el('a','map-link','🚶 Google Maps ↗'),url=new URL(mapLinks(e).google);
           url.searchParams.set('origin',new URL(mapLinks(previous).google).searchParams.get('destination')!);
           url.searchParams.set('travelmode','walking');walk.href=url.href;walk.target='_blank';walk.rel='noopener noreferrer';row.append(walk);
         }
       }
       previous=e;
       if(!p)row.append(el('small','',missing));
       if(p&&prev)svg.append(shape('line',{x1:prev.x,y1:prev.y,x2:p.x,y2:p.y,stroke:'#b14428','stroke-width':6,'stroke-dasharray':'8 4'}));
       if(p){
         let {x,y}=p;
         for(let j=1;j<=200&&pins.some(a=>Math.hypot(x-a.x,y-a.y)<53);j++){
           x=p.x+Math.cos(j*2.4)*37*Math.sqrt(j);y=p.y+Math.sin(j*2.4)*37*Math.sqrt(j);
           if(x<0||y<0||x>700||y>620){x=p.x;y=p.y;}
         }
         pins.push({x,y});
         if(x!==p.x)svg.append(shape('line',{x1:p.x,y1:p.y,x2:x,y2:y,stroke:'#164c43','stroke-width':2}));
         const text=shape('text',{x,y:y+10,'text-anchor':'middle',fill:'white','font-size':30});text.textContent=String(order);
         markers.append(shape('circle',{cx:x,cy:y,r:25,fill:'#164c43'}),text);
       }
       group.append(row);prev=p;
     });
     const heading=group.querySelector('h3')!;
     if(stops.length>1)heading.append(' · '+(Number.isFinite(total)&&stops.every(s=>index.has(s.id))?total.toFixed(1)+' km':missing));
     svg.append(markers);
     if(pins.length){
       const xs=pins.map(p=>p.x),ys=pins.map(p=>p.y),left=Math.min(...xs),top=Math.min(...ys),w=Math.max(...xs)-left,h=Math.max(...ys)-top;
       const scale=Math.max(.55,(w+90)/700,(h+90)/620);
       svg.setAttribute('viewBox',[left+w/2-350*scale,top+h/2-310*scale,700*scale,620*scale].join(' '));
     }
     const zoom=Number(read("hiken:routeZoom"));if([1,1.5,2].includes(zoom))svg.style.width=zoom*100+"%";
     for(const scale of [1,1.5,2])group.prepend(button(scale+'×',()=>{svg.style.width=scale*100+'%';write('hiken:routeZoom',scale);}));
     refresh();
    }
   }catch{panel.append(el('p','',missing));}
 };
 return panel;
}
