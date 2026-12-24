import {recentKeys} from './discovery.ts';
import {parseState} from './navigation.ts';
import {read} from './preferences.ts';
import {formatEventDate} from './format.ts';
import {extra} from './enhancements-i18n.ts';
import type {CultureEvent} from './events.ts';
import {messages, locales} from './i18n.ts';
import type {Locale} from './i18n.ts';
import type {TranslationMap} from './translations.ts';

export const app = document.querySelector<HTMLDivElement>('#app')!;
const storedLocale=new URLSearchParams(location.search).get('lang')||read('hiken:locale');
const storedSaved=read('hiken:saved');
export const saved=new Set<string>(Array.isArray(storedSaved)?storedSaved.filter((id):id is string=>typeof id==='string').slice(0,500):[]);
// Private fields are shortened during bundling. Keep external URL keys in applyState.
export const ui={
 _filters:parseState('').filters,_view:'list' as import('./navigation.ts').View,_sort:'ending' as import('./navigation.ts').Sort,
 _month:new Date(),_page:1,_showEnded:false,_locale:locales.includes(storedLocale as Locale)?storedLocale as Locale:'ko',
 _events:[] as CultureEvent[],_currentList:[] as CultureEvent[],_translations:new Map() as TranslationMap,
 _recent:recentKeys(read('hiken:recent')),_historyMode:false,_personal:0,_homeMode:false,
 _loading:true,_error:'',_updated:'',_partial:false,_stale:false,_offline:false,_translationUnavailable:false
};
export const t=()=>messages[ui._locale];
export const x=()=>extra[ui._locale];
export const formatted=(key:string,options?:Intl.DateTimeFormatOptions)=>formatEventDate(key,ui._locale,options);
export type Actions={
 render:()=>void;renderResults:()=>void;reset:()=>void;apply:(push?:boolean)=>void;syncUrl:(push?:boolean)=>void;
 currentPath:()=>string;showDetail:(e:CultureEvent,stay?:number,plan?:boolean)=>Promise<void>;load:()=>Promise<void>;
 chooseDate:(day:string,until?:string)=>void;bookmark:(e:CultureEvent,b:HTMLButtonElement)=>void;
 focusResults:()=>void;exploreMode:()=>void;updateShelf:()=>void
};

export function applyState(s:ReturnType<typeof parseState>){
 ui._filters=s.filters;ui._view=s.view;ui._sort=s.sort;ui._month=s.month;ui._page=s.page;ui._showEnded=s.showEnded;
}
