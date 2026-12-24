import {stays} from './duration.ts';
import {clock,minutes} from './hours.ts';
import type {CultureEvent} from './events.ts';
import {el,button} from './dom.ts';
import {messages,type Locale} from './i18n.ts';
import {displayEvent,type TranslationMap} from './translations.ts';
import {seoulToday} from './events.ts';
import {suggest} from './visits.ts';
import {overlaps} from './visits.ts';
import {slug} from './share.ts';
import {admission,feeText} from './pricing.ts';
import {reservation} from './hours.ts';
import {districtName} from './districts.ts';
import {read,write} from './preferences.ts';
const key='hiken:compare';
export function compare(host:HTMLElement,grid:HTMLElement,rows:CultureEvent[],events:CultureEvent[],lang:Locale,tr:TranslationMap,open:(e:CultureEvent,stay:number)=>void,save:(ids:string[])=>boolean,range:{from:string,until?:string},after=0,stay=60){
 const raw=read(key);
 const selected=new Set<string>(Array.isArray(raw)?raw.slice(0,3):[]);
 const [label,clear]=({ko:['행사 비교','비우기'],en:['Compare','Clear'],ja:['比較','解除'],es:['Comparar','Vaciar']} as const)[lang];
 const strip=el('div','compare-strip'),launch=button(label,show,'compare-open');
 for(const id of selected)if(!events.some(e=>e.id===id))selected.delete(id);
 function update(persist=true){
   if(persist)write(key,[...selected]);
   strip.hidden=!selected.size;
   launch.textContent=label+' · '+selected.size+'/3';
   grid.querySelectorAll<HTMLButtonElement>('.compare-toggle').forEach((btn,i)=>{
     const on=selected.has(rows[i]!.id);
     btn.disabled=!on&&selected.size>=3;
     btn.setAttribute('aria-pressed',String(on));btn.textContent=(on?'✓ ':'＋ ')+label;
   });
 }
 function show(){
   if(document.querySelector('.compare-dialog'))return;
   const modal=el('dialog','compare-dialog');
   modal.setAttribute('aria-label',label);
   const columns=el('div','compare-columns');
   const close=button(messages[lang].close+' ×',()=>modal.close(),'close');
   const head=el('div','compare-head'),pager=el('nav','compare-pages');
   const all=button(messages[lang].save+' × '+selected.size,()=>{if(save([...selected]))modal.close();});
   head.append(el('h2','',label),close);
   const table=el('table','compare-table'),details=el('details');
   details.append(el('summary','',label+' · '+messages[lang].fee+' / '+messages[lang].period),table);
   const share={ko:'비교 링크',en:'Share comparison',ja:'比較リンク',es:'Compartir comparación'}[lang];
   const shareButton=button(share,()=>prompt(share,location.origin+'/?view=list&lang='+lang+'&stay='+stay+(after?'&q=after%20'+clock(after):'')+(range.until?'&date='+range.from+'&until='+range.until:'')+'#compare='+[...selected].map(id=>slug(events.find(row=>row.id===id)!)).join(',')),'share-compare');
   const warning=el('p','warning');
   const length=el('select');
   length.setAttribute('aria-label',label+' (min)');
   for(const n of stays)length.append(new Option(n+' min',String(n)));
   length.value=String(stay);
   length.onchange=()=>{stay=Number(length.value);pages();};
   modal.append(head,length,pager,columns,warning,details,all,shareButton);
   function pages(){
     const items=[...selected].map(id=>events.find(row=>row.id===id)!);
     table.replaceChildren();
     const times=items.map(e=>suggest(e,range.from,[],undefined,undefined,after,stay,range.until));
     columns.querySelectorAll('.slot').forEach((el,i)=>{
       const v=times[i];el.textContent=v?v.date+' · '+v.time+' – '+clock(minutes(v.time)+stay)+(minutes(v.time)+stay>=1440?' (+1)':'')+' KST':messages[lang].unknown;
     });
     warning.hidden=!times.some((v,i)=>v&&times.slice(i+1).some(other=>other&&overlaps(v,other)));
     warning.textContent={ko:'첫 추천 시간 기준 60분 일정이 겹칩니다.',en:'First suggested 60-minute slots overlap.',ja:'最初の候補時間（60分）が重複します。',es:'Coinciden las primeras franjas de 60 min.'}[lang].replace('60',String(stay));
     const fields=[messages[lang].fee,messages[lang].period,messages[lang].place,messages[lang].audience];
     const summary=items.map(e=>{
       const data=displayEvent(e,tr.get(e.id));
       return [feeText(e,lang),e.start===e.end?e.start:e.start+' – '+e.end,data.place,data.audience||'—'];
     });
     const top=table.insertRow();
     for(const name of [label,...items.map(e=>displayEvent(e,tr.get(e.id)).title)])top.append(el('th','',name));
     const prices=items.map(e=>{const p=admission(e);return p&&!p.extra?p.max:Infinity;});
     fields.forEach((field,i)=>{
       const row=table.insertRow(),values=summary.map(s=>s[i]!);
       row.append(el('th','',field));
       values.forEach((value,j)=>{
         const cell=el('td',new Set(values).size>1?'diff':'',value);
         cell.prepend(el('b','compare-index',String(j+1)+' · '+displayEvent(items[j]!,tr.get(items[j]!.id)).title));
         if(i===0&&Number.isFinite(prices[j])&&prices[j]===Math.min(...prices)&&new Set(prices).size>1)cell.classList.add('best-price');
         row.append(cell);
       });
     });
     pager.replaceChildren(...Array.from(columns.children,(_,i)=>button(String(i+1)+' / '+selected.size,()=>{
       columns.scrollLeft=i*(columns.clientWidth+10);
     })));
     all.textContent=messages[lang].save+' × '+selected.size;
     columns.onscroll=()=>Array.from(pager.children).forEach((b,i)=>b.setAttribute('aria-current',String(i===Math.round(columns.scrollLeft/(columns.clientWidth+10)))));
     columns.dispatchEvent(new Event('scroll'));
   }
   for(const id of selected){
     const e=events.find(row=>row.id===id)!;
     const data=displayEvent(e,tr.get(e.id));
     const card=el('section');
     card.append(el('h3','',data.title),el('p','slot'),el('strong','',feeText(e,lang)));
     const days=(Date.parse(e.end)-Date.parse(seoulToday()))/86400000;
     if(days>=0&&days<=7)card.append(el('b','badge end-badge',' D−'+days));
     for(const value of [districtName(e.district,lang),data.place,e.start===e.end?e.start:e.start+' – '+e.end,data.time||messages[lang].unknown,reservation(e,lang),data.audience])if(value)card.append(el('p','',value));
     card.append(button(messages[lang].detail,()=>{modal.close();open(e,stay);}),button('− '+label,()=>{
       selected.delete(id);card.remove();update();pages();if(!selected.size)modal.close();
     }));
     if(selected.size>1)card.append(button('↑ 1',()=>{
       const ids=[id,...[...selected].filter(v=>v!==id)];
       selected.clear();ids.forEach(v=>selected.add(v));
       columns.prepend(card);columns.scrollLeft=0;update();pages();
     },'compare-first'));
     card.querySelector('.compare-first')?.setAttribute('aria-label',{ko:'맨 앞으로',en:'Move first',ja:'先頭へ',es:'Mover al inicio'}[lang]);
     columns.append(card);
   }
   modal.onclose=()=>modal.remove();document.body.append(modal);modal.showModal();pages();
 }
 strip.append(launch,button(clear,()=>{selected.clear();update();}));host.insertBefore(strip,grid);
 grid.querySelectorAll('.card-body').forEach((body,i)=>{
   const row=rows[i]!;
   const btn=button(label,()=>{
     if(selected.has(row.id))selected.delete(row.id);else if(selected.size<3)selected.add(row.id);
     update();
   },'compare-toggle');
   btn.setAttribute('aria-label',label+' · '+displayEvent(row,tr.get(row.id)).title);
   body.querySelector('.card-controls')!.append(btn);
 });
 update(false);
 const match=location.hash.match(/^#compare=([a-f0-9]{16}(?:,[a-f0-9]{16}){0,2})$/);
 if(match){
   const ids=match[1]!.split(',').map(key=>events.find(e=>slug(e)===key)?.id).filter((v):v is string=>!!v);
   history.replaceState(history.state,'',location.pathname+location.search);
   if(ids.length&&(!selected.size||confirm(label+' · '+ids.length+'?'))){
     selected.clear();ids.forEach(id=>selected.add(id));update();show();
   }
 }
}
