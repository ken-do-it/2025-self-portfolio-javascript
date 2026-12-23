import { parseState } from './navigation.ts';
import { el,button } from './dom.ts';
import { read,write } from './preferences.ts';
import { messages,type Locale } from './i18n.ts';
import { districtName } from './districts.ts';
import { discovery } from './discovery.ts';

export function searchTools(locale:Locale,currentPath:()=>string,applyPath:(path:string)=>void){
  const t=()=>messages[locale];
  const shareLabels={
    ko:['조건 링크 복사','복사 완료','조건 저장','저장한 검색','삭제'],
    en:['Copy search link','Copied','Save search','Saved searches','Remove'],
    ja:['検索リンクをコピー','コピーしました','条件を保存','保存した検索','削除'],
    es:['Copiar enlace','Copiado','Guardar búsqueda','Búsquedas guardadas','Eliminar']
  } as const;
  const [copyLabel,done,saveLabel,savedLabel,removeLabel]=shareLabels[locale];
  const tools=el('div','search-tools');
  const copyLink=button(copyLabel,async()=>{
    const url=location.origin+currentPath();
    try{await navigator.clipboard.writeText(url);copyLink.textContent=done;setTimeout(()=>copyLink.textContent=copyLabel,1600);}
    catch{prompt(copyLabel,url);}
  });
  const storedPaths=read('hiken:searches');
  let paths:string[]=Array.isArray(storedPaths)?storedPaths.filter(v=>typeof v==='string'&&v.startsWith('/?')).slice(0,8):[];
  const savedList=el('details');
  function drawSearches(){
    savedList.hidden=!paths.length;
    savedList.replaceChildren(el('summary','',savedLabel+' · '+paths.length));
    for(const path of paths){
      const row=el('div');
      const {filters:f,view:v}=parseState(path.slice(1));
      const caption=[f.query,districtName(f.district,locale),f.free?t().free:'',f.date,f.until,t()[f.category],v==='map'?discovery[locale].map:t()[v]].filter(Boolean).join(' · ');
      row.append(button(caption,()=>{
        applyPath(path);
        document.querySelector('#discover')?.scrollIntoView();
      }),button(removeLabel,()=>{paths=paths.filter(s=>s!==path);write('hiken:searches',paths);drawSearches();}));
      savedList.append(row);
    }
  }
  drawSearches();
  tools.append(copyLink,button(saveLabel,()=>{
    paths=[...new Set([currentPath(),...paths])].slice(0,8);
    write('hiken:searches',paths);drawSearches();savedList.open=true;
  }),savedList);
  return tools;
}
