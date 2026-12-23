import type {CultureEvent} from './events.ts';
import {el,button} from './dom.ts';
import {messages,type Locale} from './i18n.ts';
import {displayEvent,type TranslationMap} from './translations.ts';
import {feeText} from './pricing.ts';
import {reservation} from './hours.ts';
import {districtName} from './districts.ts';
const selected=new Set<string>();
export function compare(host:HTMLElement,grid:HTMLElement,rows:CultureEvent[],events:CultureEvent[],lang:Locale,tr:TranslationMap,open:(e:CultureEvent)=>void){
 const [label,clear]=({ko:['행사 비교','비우기'],en:['Compare','Clear'],ja:['比較','解除'],es:['Comparar','Vaciar']} as const)[lang];
 const strip=el('div','compare-strip'),launch=button(label,show,'compare-open');
 for(const id of selected)if(!events.some(e=>e.id===id))selected.delete(id);
 function update(){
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
   modal.append(close,el('h2','',label),columns);
   for(const id of selected){
     const e=events.find(row=>row.id===id)!;
     const data=displayEvent(e,tr.get(e.id));
     const card=el('section');
     card.append(el('h3','',data.title),el('strong','',feeText(e,lang)));
     for(const value of [districtName(e.district,lang),data.place,e.start+' – '+e.end,data.time||messages[lang].unknown,reservation(e,lang),data.audience])if(value)card.append(el('p','',value));
     card.append(button(messages[lang].detail,()=>{modal.close();open(e);}),button('− '+label,()=>{
       selected.delete(id);card.remove();update();if(!selected.size)modal.close();
     }));
     columns.append(card);
   }
   modal.onclose=()=>modal.remove();document.body.append(modal);modal.showModal();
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
 update();
}
