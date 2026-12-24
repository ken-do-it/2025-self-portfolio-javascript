import { button } from './dom.ts';
import { read,write } from './preferences.ts';
import type { Locale } from './i18n.ts';

const paths={
 tools:'M3 7H8M12 7H21M3 17H12M16 17H21M8 5H12V9H8ZM12 15H16V19H12Z',
 reset:'M4 10A8 8 0 1 1 6 18M4 4V10H10',
 date:'M3 5H21V21H3ZM3 10H21M8 3V7M16 3V7',
 pin:'M12 22Q-3 3 12 3Q27 3 12 22M15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10',
 all:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
 exhibition:'M3 4H21V20H3ZM3 17L9 10 14 15 17 12 21 16M15 8H16',
 performance:'M9 17V5L20 3V15M9 17A3 3 0 1 1 3 17A3 3 0 1 1 9 17M20 15A3 3 0 1 1 14 15A3 3 0 1 1 20 15',
 festival:'M12 2L14 10 22 12 14 14 12 22 10 14 2 12 10 10ZM4 4L6 6M18 18L20 20',

 home:'M3 11L12 3 21 11V21H15V14H9V21H3Z',
 search:'M16 16L21 21M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10',
 map:'M3 5L9 3 15 5 21 3V19L15 21 9 19 3 21ZM9 3V19M15 5V21',
 saved:'M12 21L3 12C-2 5 7 0 12 6C17 0 26 5 21 12Z',
 moon:'M21 14A9 9 0 0 1 10 3A9 9 0 1 0 21 14Z',
 sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6 6M18 18L19 19M5 19L6 18M18 6L19 5'
};
export function icon(name:keyof typeof paths){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('symbol');
 path.setAttribute('d',paths[name]);svg.append(path);return svg;
}
export function modeButton(lang:Locale){
 const root=document.documentElement;
 let dark=read('hiken:dark')??matchMedia('(prefers-color-scheme:dark)').matches;
 const b=button('',()=>{dark=!dark;write('hiken:dark',dark);update();},'mode');
 function update(){
   root.classList.toggle('dark',!!dark);
   b.replaceChildren(icon(dark?'sun':'moon'));
   b.setAttribute('aria-label',{ko:'다크 모드',en:'Dark mode',ja:'ダークモード',es:'Modo oscuro'}[lang]);
   b.setAttribute('aria-pressed',String(!!dark));
 }
 update();return b;
}
