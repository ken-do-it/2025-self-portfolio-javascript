import {minutes,seoulMinute} from './hours.ts';
import {button,el} from './dom.ts';
import {dateKey,seoulToday,type CultureEvent} from './events.ts';
import {addDays} from './dates.ts';
import {districtName} from './districts.ts';
import {messages,type Locale} from './i18n.ts';
import {read,write,storageFailed} from './preferences.ts';
import {slug} from './share.ts';
import {parseVisits,key} from './visits.ts';
import {displayEvent,type TranslationMap} from './translations.ts';
const copy={
 ko:['나의 문화생활','방문일','별점','한 줄 감상','폴더','기록 저장','기록 삭제','방문 완료','다음 일정','3일 내 종료','전체 백업 · 개인 메모 포함','백업 복원','현재 브라우저의 기록과 설정을 백업 내용으로 교체할까요?','파일 또는 저장 공간을 확인하세요.','이 브라우저에만 저장됩니다.','기록할 행사 선택'],
 en:['My culture diary','Visited on','Rating','Personal review','Folder','Save entry','Delete entry','Visited','Next visit','Ends within 3 days','Full backup with private notes','Restore backup','Replace records and settings in this browser with this backup?','Check file or storage space.','Stored only in this browser.','Choose an event'],
 ja:['文化日記','訪問日','評価','ひとこと感想','フォルダ','記録を保存','記録を削除','訪問済み','次の予定','3日以内に終了','全件バックアップ（個人メモを含む）','復元','このブラウザの記録と設定を置き換えますか？','ファイルや空き容量をご確認ください。','このブラウザだけに保存されます。','イベントを選択'],
 es:['Mi diario cultural','Fecha de visita','Puntuación','Reseña personal','Carpeta','Guardar ficha','Borrar ficha','Visitados','Próxima visita','Terminan en 3 días','Copia completa con notas privadas','Restaurar copia','¿Reemplazar los datos y ajustes de este navegador?','Revisa el archivo o el espacio disponible.','Solo en este navegador.','Elegir evento']
} as const;
type Entry=Pick<CultureEvent,'title'|'category'|'district'>&{id:string;date:string;stars:number;note:string;folder:string};
export function entries(raw:unknown):Entry[]{
 if(!Array.isArray(raw))return [];
 return raw.slice(0,500).filter(row=>row&&typeof row.id==='string'&&/^[a-f0-9]{16}$/.test(row.id)&&
   [row.title,row.district,row.date,row.note,row.folder].every(s=>typeof s==='string'&&s.length<=4000)&&
   ['performance','exhibition','festival'].includes(row.category)&&Number.isInteger(row.stars)&&row.stars>=0&&row.stars<=5&&
   (!row.date||dateKey(row.date)===row.date));
}
const keys=['saved','journal','visits','recent','hidden','omit','topic','weekend','searches','searchNames','queries','locale','compact','dark'];
export function parseBackup(raw:unknown){
 if(!raw||typeof raw!=='object'||!('version' in raw)||raw.version!=='hiken-1'||!('data' in raw)||!raw.data||typeof raw.data!=='object')throw Error();
 const data=raw.data as Record<string,unknown>;
 if(Object.keys(data).some(k=>!keys.includes(k))||!keys.every(k=>Object.hasOwn(data,k)))throw Error();
 for(const k of keys){
   const v=data[k];if(v===null)continue;
   if(k==='journal'||k==='visits'){
     const parsed=k==='journal'?entries(v):parseVisits(v);
     if(!Array.isArray(v)||parsed.length!==v.length)throw Error();
     if(k==='visits'&&v.some(row=>row.note!==undefined&&(typeof row.note!=='string'||row.note.length>160)||row.duration!==undefined&&(!Number.isInteger(row.duration)||row.duration<5||row.duration>720)))throw Error();
   }else if(k==='topic'){if(!Number.isInteger(v))throw Error();}
   else if(k==='locale'){if(!['en','ko','es','ja'].includes(String(v))||typeof v!=='string')throw Error();}
   else if(k==='searchNames'){if(!v||typeof v!=='object'||Array.isArray(v)||Object.values(v).some(s=>typeof s!=='string'))throw Error();}
   else if(['dark','weekend','compact'].includes(k)){if(typeof v!=='boolean')throw Error();}
   else if(!Array.isArray(v)||v.length>500||v.some(s=>typeof s!=='string'))throw Error();
 }
 return data;
}
function backup(){
 return Object.fromEntries(keys.map(k=>[k,read('hiken:'+k)]));
}
function restore(data:Record<string,unknown>){
 const before=backup();
 function apply(values:Record<string,unknown>){
   for(const k of keys){
     const name='hiken:'+k;
     if(values[k]===null)localStorage.removeItem(name);
     else localStorage.setItem(name,JSON.stringify(values[k]));
   }
 }
 try{apply(data);}catch{apply(before);throw Error();}
}
export function profile(events:CultureEvent[],saved:Set<string>,lang:Locale,tr:TranslationMap,open:(e:CultureEvent)=>void){
 const [heading,visited,rate,memo,folder,save,remove,total,next,ending,exportText,importText,replace,error,local,pick]=copy[lang];
 const box=el('details','profile'),body=el('div','journal');
 const index=new Map(events.map(e=>[slug(e),e]));
 const title=(e:CultureEvent)=>displayEvent(e,tr.get(e.id)).title;
 const today=seoulToday();
 let month=today.slice(0,7),group='';
 box.append(el('summary','',heading),body);
 function draw(selected=''){
   const visits=parseVisits(read(key)),records=entries(read('hiken:journal'));
   const ids=new Set(visits.map(v=>v.id));
   const choices=events.filter(e=>saved.has(e.id)||ids.has(slug(e)));
   const past=records.filter(r=>r.date);
   const future=visits.filter(v=>(v.date>today||v.date===today&&minutes(v.time)>=seoulMinute())&&index.has(v.id)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0];
   body.replaceChildren(el('p','muted',local),el('strong','',messages[lang].saved+' '+saved.size+' · '+total+' '+past.length));
   if(future)body.append(el('p','',next+' · '+future.date+' '+future.time+' '+title(index.get(future.id)!)));
   for(const e of choices.filter(e=>saved.has(e.id)&&e.end>=today&&e.end<=addDays(today,3)).slice(0,3))body.append(button(ending+' · '+title(e),()=>open(e)));
   const calendar=el('input');calendar.type='month';calendar.value=month;calendar.setAttribute('aria-label',visited);
   calendar.onchange=()=>{month=calendar.value;draw();};body.append(calendar);
   const monthly=past.filter(r=>r.date.startsWith(month));
   const counts=new Map<string,number>();
   for(const r of monthly)for(const k of [messages[lang][r.category],districtName(r.district,lang)])if(k)counts.set(k,(counts.get(k)||0)+1);
   for(const [k,n] of counts){
     const bar=el('progress');bar.max=monthly.length;bar.value=n;bar.setAttribute('aria-label',k);
     body.append(el('small','',k+' · '+n),bar);
   }
   const selector=el('select');selector.setAttribute('aria-label',pick);selector.append(new Option(pick,''));
   for(const e of choices)selector.append(new Option(title(e),slug(e)));
   selector.value=selected;selector.onchange=()=>draw(selector.value);body.append(selector);
   const record=records.find(r=>r.id===selected),e=index.get(selected);
   if(e||record){
     const entry=record||{id:selected,title:title(e!),category:e!.category,district:e!.district,date:'',note:'',folder:'',stars:0};
     const form=el('form','journal-edit');
     const date=el('input');date.type='date';date.max=today;date.value=entry.date;
     if(e){date.min=e.start;date.max=e.end<today?e.end:today;date.disabled=e.start>today;}
     const stars=el('select');stars.append(new Option('—','0'));
     for(let n=1;n<=5;n++)stars.append(new Option('★'.repeat(n),String(n)));
     stars.value=String(entry.stars);
     const note=el('input'),tag=el('input');note.maxLength=200;tag.maxLength=30;note.value=entry.note;tag.value=entry.folder;
     form.append(el('strong','',entry.title));
     for(const [name,input] of [[visited,date],[rate,stars],[memo,note],[folder,tag]] as const){const label=el('label','',name);label.append(input);form.append(label);}
     const submit=el('button','primary',save);submit.type='submit';form.append(submit);
     const others=records.filter(r=>r.id!==selected);
     function commit(rows:Entry[]){
       if(rows.length>500){alert(error);return;}
       write('hiken:journal',rows);if(storageFailed){alert(error);return;}group='';draw();
     }
     form.onsubmit=ev=>{ev.preventDefault();commit([{...entry,date:date.value,stars:Number(stars.value),note:note.value.trim(),folder:tag.value.trim()},...others]);};
     if(record)form.append(button(remove,()=>{if(confirm(remove+'?'))commit(others);}));
     body.append(form);
   }
   const folders=el('select');folders.setAttribute('aria-label',folder);folders.append(new Option(folder+' · '+messages[lang].all,''));
   for(const name of new Set(records.map(r=>r.folder).filter(Boolean)))folders.append(new Option(name,name));
   folders.value=group;folders.onchange=()=>{group=folders.value;draw();};
   if(records.length)body.append(folders);
   for(const r of records.filter(r=>!group||r.folder===group))body.append(button([r.date,r.title,'★'.repeat(r.stars),r.note,r.folder].filter(Boolean).join(' · '),()=>draw(r.id),'journal-entry'));
   const file=el('input');file.type='file';file.hidden=true;file.accept='.json';
   file.onchange=async()=>{
     const item=file.files?.[0];if(!item)return;
     try{
       if(item.size>6000000)throw Error();
       const data=parseBackup(JSON.parse(await item.text()));
       if(confirm(replace+' ('+entries(data.journal).length+' / '+parseVisits(data.visits).length+')')){
         restore(data);location.replace('/?saved=1');
       }
     }catch{alert(error);}
   };
   body.append(button(exportText,()=>{
     const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({version:'hiken-1',data:backup()})],{type:'application/json'}));
     a.download='hiken-personal.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
   },'full-backup'),file,button(importText,()=>file.click()));
 }
 box.ontoggle=()=>{if(box.open)draw();};return box;
}
