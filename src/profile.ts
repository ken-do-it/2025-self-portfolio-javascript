import {expense,estimate} from './budget.ts';
import {validateBudgets} from './journal.ts';
import {saveImage} from './plan-export.ts';
import {minutes,seoulMinute} from './hours.ts';
import {button,el} from './dom.ts';
import {seoulToday,type CultureEvent} from './events.ts';
import {addDays} from './dates.ts';
import {districtName} from './districts.ts';
import {messages,type Locale} from './i18n.ts';
import {read,write,storageFailed} from './preferences.ts';
import {slug} from './share.ts';
import {parseVisits,key,pauseID} from './visits.ts';
import {displayEvent,type TranslationMap} from './translations.ts';
const copy={
 ko:['나의 문화생활','방문일','별점','한 줄 감상','폴더','기록 저장','기록 삭제','방문 완료','다음 일정','3일 내 종료','전체 백업 · 개인 메모 포함','백업 복원','현재 브라우저의 기록과 설정을 백업 내용으로 교체할까요?','파일 또는 저장 공간을 확인하세요.','이 브라우저에만 저장됩니다.','기록할 행사 선택'],
 en:['My culture diary','Visited on','Rating','Personal review','Folder','Save entry','Delete entry','Visited','Next visit','Ends within 3 days','Full backup with private notes','Restore backup','Replace records and settings in this browser with this backup?','Check file or storage space.','Stored only in this browser.','Choose an event'],
 ja:['文化日記','訪問日','評価','ひとこと感想','フォルダ','記録を保存','記録を削除','訪問済み','次の予定','3日以内に終了','全件バックアップ（個人メモを含む）','復元','このブラウザの記録と設定を置き換えますか？','ファイルや空き容量をご確認ください。','このブラウザだけに保存されます。','イベントを選択'],
 es:['Mi diario cultural','Fecha de visita','Puntuación','Reseña personal','Carpeta','Guardar ficha','Borrar ficha','Visitados','Próxima visita','Terminan en 3 días','Copia completa con notas privadas','Restaurar copia','¿Reemplazar los datos y ajustes de este navegador?','Revisa el archivo o el espacio disponible.','Solo en este navegador.','Elegir evento']
} as const;
import {drafts,parseDrafts,entries,parseBackup,comparisonUnion,mergeRecords,backup,restore,type Entry} from './journal.ts';
export {entries,parseBackup} from './journal.ts';
import {conflictText} from './journal.ts';
export function profile(events:CultureEvent[],saved:Set<string>,lang:Locale,tr:TranslationMap,open:(e:CultureEvent)=>void){
 const [heading,visited,rate,memo,folder,save,remove,total,next,ending,exportText,importText,replace,error,local,pick]=copy[lang];
 const box=el('details','profile'),body=el('div','journal');
 const index=new Map(events.map(e=>[slug(e),e]));
 const title=(e:CultureEvent)=>displayEvent(e,tr.get(e.id)).title;
 const today=seoulToday();
 let month=today.slice(0,7),group='';
 box.append(el('summary','',heading),body);
 const [undo,merge,pre,draft]=({
 ko:['삭제 취소','합치기 · 저장 행사, 기록, 일정 (현재 값 우선)','복원 전 백업','초안'],
 en:['Undo deletion','Merge saved events, diary and visits (keep current)','Back up before restore','Draft'],
 ja:['削除を取り消す','保存・記録・予定を統合（現在の内容を優先）','復元前にバックアップ','下書き'],
 es:['Deshacer borrado','Unir favoritos, diario y visitas (priorizar actuales)','Copia antes de restaurar','Borrador']} as const)[lang];
 const trash:Entry[]=[];
 const [stats,last,revision,usage]=({ko:['통계','최근 백업 요청','이전 기록','기기 저장소 사용량'],en:['Stats','Last export requested','Earlier entry','Device storage used'],ja:['統計','最終出力リクエスト','前の記録','保存容量'],es:['Resumen','Última exportación solicitada','Registro anterior','Espacio usado']} as const)[lang];
 let term='',facet='';
 const [rename,annual,search,settings]=({ko:['폴더 이름 변경','연간 요약','기록 검색','백업 및 복원'],en:['Rename folder','Year in review','Search entries','Backup and restore'],ja:['フォルダ名を変更','年間まとめ','記録を検索','バックアップと復元'],es:['Renombrar carpeta','Resumen anual','Buscar entradas','Copia y restauración']} as const)[lang];
 const [cost,include,intro,warning]=({
 ko:['실제 지출','초안도 포함','행사를 저장하면 여기에 감상을 남길 수 있어요.','브라우저 데이터를 지우면 기록도 삭제됩니다.'],
 en:['Spent','Include drafts','Save an event to start your diary.','Clearing browser data erases your diary.'],
 ja:['支出','下書きを含む','イベントを保存すると感想を書けます。','ブラウザのデータを消去すると記録も消えます。'],
 es:['Gasto','Incluir borradores','Guarda un evento para empezar tu diario.','Al borrar los datos del navegador se pierde el diario.']} as const)[lang];
 function draw(selected='',uid='',resume='',visitDate=''){
   const snapshot=JSON.stringify(read('hiken:journal'));
   function store(rows:Entry[]){
     if(snapshot!==JSON.stringify(read('hiken:journal'))){alert(conflictText[lang]);return false;}
     if(rows.length>500){alert(error);return false;}
     write('hiken:journal',rows);if(storageFailed){alert(error);return false;}return true;
   }
   const visits=parseVisits(read(key)),records=entries(read('hiken:journal'));
   const ids=new Set(visits.map(v=>v.id));
   const choices=events.filter(e=>saved.has(e.id)||ids.has(slug(e)));
   const past=records.filter(r=>r.date);
   const future=visits.filter(v=>(v.date>today||v.date===today&&minutes(v.time)>=seoulMinute())&&index.has(v.id)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0];
   body.replaceChildren(el('p','muted',local),el('strong','',messages[lang].saved+' '+saved.size+' · '+total+' '+past.length));
   if(future)body.append(el('p','',next+' · '+future.date+' '+future.time+' '+title(index.get(future.id)!)));
   for(const e of choices.filter(e=>saved.has(e.id)&&e.end>=today&&e.end<=addDays(today,3)).slice(0,3))body.append(button(ending+' · '+title(e),()=>open(e)));
   if(!choices.length&&!records.length)body.append(el('p','journal-intro',intro));
   const calendar=el('input');calendar.type='month';calendar.value=month.length===7?month:"";calendar.setAttribute('aria-label',visited);
   calendar.onchange=()=>{month=calendar.value;draw();};const budgets=backup().budgets as Record<string,(number|null)[]>|undefined;
   if(past.length||budgets)body.append(calendar);
   if(budgets)try{
     validateBudgets(budgets);
     const days=Object.entries(budgets).filter(([d])=>d.startsWith(month)).sort();
     if(days.length){
       let min=0,max=0,unknown=false;
       for(const [day,v] of days){
         const rows=visits.filter(p=>p.date===day&&p.id!==pauseID).map(p=>index.get(p.id));
         const {flag,sum}=estimate(rows,v);min+=sum('min');max+=sum('max');unknown||=!!flag;
       }
       body.append(el('p','',({ko:'계획 예산',ja:'予算',en:'Planned',es:'Previsto'}[lang])+' · '+min.toLocaleString(lang)+(min===max?'':'–'+max.toLocaleString(lang))+' KRW'+(unknown?' + ?':'')));
     }
     if(days.length)body.append(button({ko:'일별 실제 지출',ja:'日別実費',en:'Daily spend',es:'Gasto diario'}[lang]+' · '+days.reduce((s,[,v])=>s+(expense(v)??0),0).toLocaleString(lang)+' KRW ↓ CSV',()=>{
       const csv=['Date,Actual KRW,Tickets,Meals,Transit,Other',...days.map(([d,v])=>[d,expense(v),v[8],v[9],v[10],v[11]].join(','))].join('\r\n');
       const a=el('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv'}));a.download='hiken-'+month+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
     },'expense-csv'));
   }catch{body.append(el('small','warning',error));}
   const year=month.slice(0,4)||today.slice(0,4);
   const annualRows=past.filter(r=>r.date.startsWith(year));
   const yearly=button(annual+' '+year+' ↓ PNG',()=>saveImage(annual+' '+year,[total+' '+annualRows.length,...(['festival','performance','exhibition'] as const).map(k=>messages[lang][k]+' · '+annualRows.filter(r=>r.category===k).length)]));
   yearly.disabled=!annualRows.length;
   if(past.length)body.append(button(year+' · '+annualRows.length,()=>{month=year;facet='';draw();}),button(messages[lang].all,()=>{month=facet='';draw();}),yearly);
   const fields=(r:Entry)=>[messages[lang][r.category],districtName(r.district,lang)];
   const scope=records.filter(r=>r.date.startsWith(month)&&(!group||r.folder===group)&&[r.title,r.note,r.folder,...fields(r)].join(' ').toLowerCase().includes(term.toLowerCase()));
   const monthly=scope.filter(r=>r.date);
   const counts=new Map<string,number>();
   for(const r of monthly)for(const k of [messages[lang][r.category],districtName(r.district,lang)])if(k)counts.set(k,(counts.get(k)||0)+1);
   for(const [k,n] of counts){
     const bar=el('progress');bar.max=monthly.length;bar.value=n;bar.setAttribute('aria-label',k);
     const filter=button(k+' · '+n,()=>{facet=facet===k?'':k;draw();});
     filter.setAttribute('aria-pressed',String(facet===k));body.append(filter,bar);
   }
   const selector=el('select');selector.setAttribute('aria-label',pick);selector.append(new Option(pick,''));
   for(const e of choices)selector.append(new Option(title(e),slug(e)));
   selector.value=selected;selector.onchange=()=>draw(selector.value);if(choices.length)body.append(selector);
   for(const deleted of trash)if(!records.some(r=>r.uid===deleted.uid))body.append(button(undo+' · '+deleted.title,()=>{
     if(store([deleted,...records])){trash.splice(trash.indexOf(deleted),1);draw();}
   },'undo-delete'));
   try{for(const name of Object.keys(localStorage).filter(k=>k.startsWith('hiken:draft:'))){
     const row=entries([read(name)])[0];
     if(row&&name!==resume)body.append(button(draft+' · '+row.title,()=>draw(row.id,row.uid,name),'resume-draft'));
   }}catch{/* Storage unavailable */}
   const record=records.find(r=>r.uid===uid),e=index.get(selected);
   const temp=resume?entries([read(resume)])[0]:undefined;
   if(e||record||temp){
     const entry=temp&&record&&temp.revision!==record.revision?{...temp,uid:crypto.randomUUID()}:temp||record||{uid:crypto.randomUUID(),id:selected,title:title(e!),category:e!.category,district:e!.district,date:visitDate,note:'',folder:'',stars:0};
     const form=el('form','journal-edit');
     const date=el('input');date.type='date';date.max=today;date.value=entry.date;
     if(e){date.min=e.start;date.max=e.end<today?e.end:today;date.disabled=e.start>today;}
     const stars=el('select');stars.append(new Option('—','0'));
     for(let n=1;n<=5;n++)stars.append(new Option('★'.repeat(n),String(n)));
     stars.value=String(entry.stars);
     const spent=el('input');spent.type='number';spent.min='0';spent.max='99999999';spent.value=entry.spent?.toString()||'';
     const note=el('textarea'),tag=el('input');note.rows=4;note.maxLength=1200;tag.maxLength=30;note.value=entry.note;tag.value=entry.folder;
     form.append(el('strong','',entry.title));
     for(const [name,input] of [[visited,date],[rate,stars],[memo,note],[folder,tag],[cost+" (KRW)",spent]] as const){const label=el('label','',name);label.append(input);form.append(label);}
     const earlier=entries(read('hiken:revisions')).find(r=>r.uid===entry.uid);
     if(earlier)form.append(button(revision,()=>{
       if(!confirm(revision+' · '+earlier.note.slice(0,120)+'?'))return;
       note.value=earlier.note;date.value=earlier.date;stars.value=String(earlier.stars);tag.value=earlier.folder;spent.value=earlier.spent?.toString()||'';
       note.dispatchEvent(new Event('input',{bubbles:true}));
     }));
     const submit=el('button','primary',save);submit.type='submit';form.append(submit);
     const others=records.filter(r=>r.uid!==entry.uid);
     let draftKey=resume||'hiken:draft:'+crypto.randomUUID();
     let originalDraft=JSON.stringify(read(draftKey));
     const values=()=>({...entry,spent:spent.value?Number(spent.value):undefined,date:date.value,stars:Number(stars.value),note:note.value,folder:tag.value});
     form.oninput=()=>{
       if(JSON.stringify(read(draftKey))!==originalDraft)draftKey='hiken:draft:'+crypto.randomUUID();
       write(draftKey,values());originalDraft=JSON.stringify(values());if(storageFailed)form.setAttribute('data-error',error);};
     const clear=()=>{try{if(JSON.stringify(read(draftKey))===originalDraft)localStorage.removeItem(draftKey);}catch{/* Keep draft */}};
     form.append(button('× '+draft,()=>{if(confirm(remove+'?')){clear();draw();}}));
     function commit(rows:Entry[]){
       if(!store(rows))return;
       if(record){
         const history=entries(read('hiken:revisions')).filter(r=>r.uid!==record.uid);
         write('hiken:revisions',(rows.length===others.length?history:[record,...history]).slice(0,20));
       }
       clear();if(record&&rows.length===others.length){trash.unshift(record);trash.splice(10);}group=term=facet='';month=date.value.slice(0,7);draw();
     }
     form.onsubmit=ev=>{ev.preventDefault();commit([{...values(),revision:crypto.randomUUID(),date:date.value,stars:Number(stars.value),note:note.value.trim(),folder:tag.value.trim()},...others]);};
     if(record&&record.uid===entry.uid)form.append(button(remove,()=>{if(confirm(remove+'?'))commit(others);}));
     body.append(form);
   }
   const folders=el('select');folders.setAttribute('aria-label',folder);folders.append(new Option(folder+' · '+messages[lang].all,''));
   for(const name of new Set(records.map(r=>r.folder).filter(Boolean)))folders.append(new Option(name,name));
   folders.value=group;folders.onchange=()=>{group=folders.value;draw();};
   if(records.length)body.append(folders);
   if(group){
     const change=(name:string)=>{if(store(records.map(r=>r.folder===group?{...r,revision:crypto.randomUUID(),folder:name}:r))){group=name;draw();}};
     body.append(button(rename,()=>{const name=prompt(rename,group)?.trim();if(name&&name.length<=30)change(name);}),button(folder+' ×',()=>{if(confirm(folder+' → '+messages[lang].all+'?'))change('');}));
   }
   const query=el('input');query.type='search';query.placeholder=search;query.value=term;query.setAttribute('aria-label',search);
   const searchForm=el('form','journal-search');
   const run=el('button','',search);run.type='submit';searchForm.append(query,run);
   searchForm.onsubmit=ev=>{ev.preventDefault();term=query.value.trim();facet='';draw();};
   if(!counts.has(facet))facet='';
   const matches=scope.filter(r=>!facet||fields(r).includes(facet));
   if(records.length)body.append(searchForm,el('strong','',[month||messages[lang].all,facet,matches.length].filter(v=>v!=='').join(' · ')));
   if(records.length){
     const dashboard=el('details','diary-stats');
     dashboard.append(el('summary','',stats));
     const ratings=matches.filter(r=>r.stars);
     const districts=new Set(matches.filter(r=>r.date).map(r=>r.district).filter(Boolean));
     dashboard.append(el('p','',[total+' '+matches.filter(r=>r.date).length,messages[lang].district+' '+districts.size,'★ '+(ratings.length?(ratings.reduce((n,r)=>n+r.stars,0)/ratings.length).toFixed(1):'—')].join(' · ')));
     const venues=new Map<string,number>();
     let free=0,known=0;
     for(const row of matches){
       const e=index.get(row.id);if(!row.date||!e)continue;
       known++;if(e.free)free++;
       const place=displayEvent(e,tr.get(e.id)).place;
       if(place)venues.set(place,(venues.get(place)||0)+1);
     }
     const top=[...venues].sort((a,b)=>b[1]-a[1])[0];
     if(known)dashboard.append(el('p','',messages[lang].free+' '+free+'/'+known+(top?' · '+top[0]+' × '+top[1]:'')));
     if(districts.size)dashboard.ontoggle=async()=>{
       if(!dashboard.open||dashboard.querySelector('svg'))return;
       try{
         const {boundaries}=await import('./boundaries.ts');
         if(!dashboard.isConnected||dashboard.querySelector('svg'))return;
         const ns='http://www.w3.org/2000/svg',map=document.createElementNS(ns,'svg');
         map.setAttribute('viewBox','0 0 700 620');map.setAttribute('role','img');
         map.setAttribute('aria-label',[...districts].map(k=>districtName(k,lang)).join(', '));
         for(const [k,b] of Object.entries(boundaries)){
           const path=document.createElementNS(ns,'path');path.setAttribute('d',b.d);
           path.setAttribute('fill',districts.has(k)?'var(--green)':'var(--line)');path.setAttribute('stroke','var(--surface)');map.append(path);
         }
         dashboard.append(map);
       }catch{/* District totals remain available offline. */}
     };
     const totals=new Map<string,number>();
     for(const row of matches)if(row.date&&row.spent!==undefined){
       const key=row.date.slice(0,7);totals.set(key,(totals.get(key)||0)+row.spent);
     }
     for(const [period,value] of [...totals].sort().reverse())dashboard.append(el('p','',period+' · '+value.toLocaleString(lang)+' KRW'));
     body.append(dashboard);
     const sum=matches.reduce((s,r)=>s+(r.spent||0),0);
     body.append(el('strong','expense',visited+' · '+cost+' · '+sum.toLocaleString(lang)+' KRW'));
     const days=el('div','diary-days');
     if(month.length===7)for(const date of [...new Set(matches.map(r=>r.date))].sort()){
       days.append(button(date.slice(-2),()=>{body.querySelector<HTMLElement>('[data-date="'+date+'"]')?.focus();}));
     }
     if(days.childElementCount)body.append(days);
   }
   for(const r of matches)body.append(button([r.date,r.title,'★'.repeat(r.stars),r.note,r.folder,r.spent!==undefined?r.spent.toLocaleString(lang)+' KRW':''].filter(Boolean).join(' · '),()=>draw(r.id,r.uid),'journal-entry'));
   body.querySelectorAll<HTMLElement>('.journal-entry').forEach((node,i)=>node.dataset.date=matches[i]!.date);
   const tools=el('details','backup-settings');tools.append(el('summary','',settings));body.append(tools);
   const history=el('p','muted');
   const stamp=()=>{const at=read('hiken:backup-at');history.textContent=last+' · '+(typeof at==='number'?new Date(at).toLocaleString(lang):'—');};
   stamp();tools.append(history);
   tools.ontoggle=()=>{if(tools.open&&navigator.storage?.estimate&&!tools.querySelector('.storage-use'))void navigator.storage.estimate().then(({usage:n,quota})=>{
     if(n!==undefined&&quota)tools.append(el('p','storage-use',usage+' · '+(n/1048576).toFixed(1)+' / '+Math.floor(quota/1048576)+' MB'));
   }).catch(()=>{});};
   const includeDrafts=el('input');includeDrafts.type='checkbox';tools.append(el('p','muted',warning));
   const mode=el('input'),prior=el('input');mode.type=prior.type='checkbox';
   for(const [input,label] of [[includeDrafts,include],[mode,merge],[prior,pre]] as const){const line=el('label');line.append(input,label);tools.append(line);}
   const file=el('input');file.type='file';file.hidden=true;file.accept='.json';
   function preview(title:string,lines:string[],pick=false){
     return new Promise<number[]|null>(resolve=>{
       const dialog=el('dialog','backup-preview'),accept=button(mode.checked?merge:replace,()=>dialog.close('yes'));
       const choices:HTMLInputElement[]=[];
       dialog.append(el('h3','',title));
       for(const text of lines){
         const line=el('label','',text);
         if(pick){
           const input=el('input');input.type='checkbox';input.checked=choices.length<3;
           choices.push(input);line.prepend(input);
           input.onchange=()=>{accept.disabled=choices.filter(i=>i.checked).length>3;};
         }
         dialog.append(line);
       }
       dialog.append(button('×',()=>dialog.close()),accept);
       dialog.onclose=()=>{resolve(dialog.returnValue==='yes'?choices.flatMap((c,i)=>c.checked?[i]:[]):null);dialog.remove();};
       document.body.append(dialog);dialog.showModal();
     });
   }
   file.onchange=async()=>{
     const item=file.files?.[0];file.value='';if(!item)return;
     try{
       if(item.size>6000000)throw Error();
       const raw=JSON.parse(await item.text());const data=parseBackup(raw),incoming=parseDrafts(raw.drafts);
       const before=backup(),ids=comparisonUnion(before,data);
       let selected:string[]|undefined;
       if(mode.checked&&ids.length>3){
         const hint={ko:'비교할 번호를 최대 3개 입력',en:'Choose up to 3 numbers',ja:'比較する番号を3つまで選択',es:'Elige hasta 3 números'}[lang];
         const names=ids.map((id,i)=>{
           const e=events.find(e=>e.id===id);
           return (i+1)+'. '+(e?title(e):id.slice(0,70));
         });
         const picked=await preview(hint,names,true);
         if(!picked)return;
         selected=picked.map(i=>ids[i]!);
       }
       const counts=[{ko:'일정',en:'Visits',ja:'予定',es:'Visitas'}[lang],total, messages[lang].saved,revision,{ko:'즐겨찾는 장소',en:'Favorite places',ja:'お気に入りの会場',es:'Lugares favoritos'}[lang],include];
       counts.push({ko:'일별 예산 · 병합 시 현재 값 유지',ja:'日別予算・既存優先',en:'Daily budgets · merge keeps existing',es:'Presupuestos · se conservan los actuales al combinar'}[lang]);
       const sizes=[parseVisits(data.visits).length,entries(data.journal).length,(data.saved as string[]|null)?.length||0,entries(data.revisions).length,(data.venues as string[]|null)?.length||0,incoming.length,Object.keys(data.budgets||{}).length];
       const existing=[parseVisits(before.visits).length,entries(before.journal).length,saved.size,entries(before.revisions).length,(before.venues as string[]|null)?.length||0,drafts().length,Object.keys(before.budgets||{}).length];
       if(await preview((mode.checked?merge:replace)+' · '+lang,counts.map((name,i)=>name+' · '+existing[i]+' / '+sizes[i]))){
         const next=mode.checked?mergeRecords(before,data,selected):data;
         if(prior.checked){
           if(!exportFile())return;
           if(!confirm({ko:'백업 파일을 저장했나요?',en:'Did you save the backup?',ja:'バックアップを保存しましたか？',es:'¿Guardaste la copia?'}[lang]))return;
         }
         if(JSON.stringify(backup())!==JSON.stringify(before))throw Error();
         restore({...next,locale:lang},incoming);location.replace('/?lang='+lang+'&saved=1');
       }
     }catch{alert(error);}
   };
   function exportFile(){
     let optional:Entry[]|undefined;
     try{if(includeDrafts.checked)optional=parseDrafts(drafts());}catch{alert(error);return;}
     const blob=new Blob([JSON.stringify({version:'hiken-3',data:{budgets:{},...backup()},drafts:optional})],{type:'application/json'});
     if(blob.size>6000000){alert(error);return;}
     const a=el('a');a.href=URL.createObjectURL(blob);
     a.download='hiken-personal-'+today+'.json';a.click();write('hiken:backup-at',Date.now());stamp();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
   return true;
   }
   tools.append(button(exportText,exportFile,'full-backup'),file,button(importText,()=>file.click()));
 }
 box.addEventListener('record-visit',ev=>{
    const {id,date}=(ev as CustomEvent).detail;
    box.open=true;draw(id,'','',date);box.scrollIntoView({block:'start'});
 });
 box.ontoggle=()=>{if(!box.open)body.replaceChildren();else if(!body.querySelector('.journal-edit'))draw();};return box;
}
