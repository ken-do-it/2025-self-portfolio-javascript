import type {CultureEvent} from './events.ts';
import {displayEvent,type TranslationMap} from './translations.ts';
import {messages,type Locale} from './i18n.ts';
export function autocomplete(input:HTMLInputElement,suggestions:HTMLDataListElement,events:CultureEvent[],translations:TranslationMap,locale:Locale,suggest:()=>void){
  const candidates=new Map<string,string>();
  for(const e of events){
    const fields=displayEvent(e,translations.get(e.id));
    if(fields.place)candidates.set(fields.place,messages[locale].place);
    candidates.set(fields.title,messages[locale][e.category]);
  }
  function complete(){
    const term=input.value.trim().toLowerCase().replace(/\s/g,'');
    if(!term){suggest();return;}
    const options:HTMLOptionElement[]=[];
    for(const [name,label] of candidates){
      if(!name.toLowerCase().replace(/\s/g,'').includes(term))continue;
      const option=new Option(name,name);option.label=label;options.push(option);
      if(options.length===9)break;
    }
    suggestions.replaceChildren(...options);
  }
  return complete;
}
