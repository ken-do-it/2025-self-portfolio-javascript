import {messages,type Locale} from './i18n.ts';
import type {CultureEvent} from './events.ts';
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag); node.className = cls; node.textContent = text; return node;
}
export function button(text: string, action: () => void, cls = ''): HTMLButtonElement {
  const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', action); return b;
}
export function label(text: string, control: HTMLElement) { const l = el('label', 'field'); l.append(el('span', 'sr-only', text), control); return l; }

export function venueCopy(e:CultureEvent,locale:Locale){
  const copyPlace=button({ko:'장소 복사',ja:'会場をコピー',en:'Copy venue',es:'Copiar lugar'}[locale],async()=>{
    const value=[e.district,e.place].filter(Boolean).join(' ');
    try{await navigator.clipboard.writeText(value);copyPlace.textContent='✓ '+messages[locale].place;}
    catch{prompt(messages[locale].place,value);}
  });
  return copyPlace;
}
