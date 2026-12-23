import {districtName} from './districts.ts';
export const compactTerm=(s:string)=>s.normalize('NFKC').toLowerCase().normalize('NFD').replace(/([a-z])\p{M}+/gu,'$1').normalize('NFC').replace(/\s/g,'');
import type {CultureEvent} from './events.ts';
import {displayEvent,type TranslationMap} from './translations.ts';
import {messages,type Locale} from './i18n.ts';
export function autocomplete(input:HTMLInputElement,suggestions:HTMLDataListElement,events:CultureEvent[],translations:TranslationMap,locale:Locale,suggest:()=>void){
  const candidates=new Map<string,string>();
  for(const e of events){
    if(e.district)candidates.set(districtName(e.district,locale),messages[locale].place);
    candidates.set(messages[locale][e.category],messages[locale][e.category]);
    const fields=displayEvent(e,translations.get(e.id));
    if(fields.place)candidates.set(fields.place,messages[locale].place);
    candidates.set(fields.title,messages[locale][e.category]);
  }
  const index=Array.from(candidates,([name,label])=>({name,label,key:compactTerm(name)}));
  function complete(){
    const term=compactTerm(input.value);
    if(!term){suggest();return;}
    const options:HTMLOptionElement[]=[];
    for(const {name,label,key} of index){
      if(!key.includes(term))continue;
      const option=new Option(name,name);option.label=label;options.push(option);
      if(options.length===9)break;
    }
    suggestions.replaceChildren(...options);
  }
  return complete;
}
