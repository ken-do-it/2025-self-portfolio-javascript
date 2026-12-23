import type {CultureEvent} from './events.ts';
import {el,button} from './dom.ts';
import {messages,type Locale} from './i18n.ts';
import {displayEvent,type TranslationMap} from './translations.ts';
import {feeText} from './pricing.ts';
import {reservation} from './hours.ts';
import {districtName} from './districts.ts';
import {read,write} from './preferences.ts';
const key='hiken:compare';
export function compare(host:HTMLElement,grid:HTMLElement,rows:CultureEvent[],events:CultureEvent[],lang:Locale,tr:TranslationMap,open:(e:CultureEvent)=>void,save:(ids:string[])=>boolean){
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
   const modal=el('dialog','compare-dialog');
   modal.setAttribute('aria-label',label);
   const columns=el('div','compare-columns');
   const close=button(messages[lang].close+' ×',()=>modal.close(),'close');
   const head=el('div','compare-head'),pager=el('nav','compare-pages');
   const all=button(messages[lang].save+' × '+selected.size,()=>{if(save([...selected]))modal.close();});
   head.append(el('h2','',label),close);
   const table=el('table','compare-table'),details=el('details');
   details.append(el('summary','',label+' · '+messages[lang].fee+' / '+messages[lang].period),table);
   modal.append(head,pager,columns,details,all);
   function pages(){
     const items=[...selected].map(id=>events.find(row=>row.id===id)!);
     table.replaceChildren();
     const fields=[messages[lang].fee,messages[lang].period,messages[lang].place,messages[lang].audience];
     const summary=items.map(e=>{
       const data=displayEvent(e,tr.get(e.id));
       return [feeText(e,lang),e.start===e.end?e.start:e.start+' – '+e.end,data.place,data.audience||'—'];
     });
     const top=table.insertRow();
     for(const name of [label,...items.map(e=>displayEvent(e,tr.get(e.id)).title)])top.append(el('th','',name));
     fields.forEach((field,i)=>{
       const row=table.insertRow(),values=summary.map(s=>s[i]!);
       row.append(el('th','',field));
       for(const value of values)row.append(el('td',new Set(values).size>1?'diff':'',value));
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
     card.append(el('h3','',data.title),el('strong','',feeText(e,lang)));
     for(const value of [districtName(e.district,lang),data.place,e.start===e.end?e.start:e.start+' – '+e.end,data.time||messages[lang].unknown,reservation(e,lang),data.audience])if(value)card.append(el('p','',value));
     card.append(button(messages[lang].detail,()=>{modal.close();open(e);}),button('− '+label,()=>{
       selected.delete(id);card.remove();update();pages();if(!selected.size)modal.close();
     }));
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
   body.append(btn);
 });
 update(false);
}
