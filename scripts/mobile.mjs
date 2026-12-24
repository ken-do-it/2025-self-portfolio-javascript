import {chromium,webkit,firefox,devices} from 'playwright';
import assert from 'node:assert/strict';

const [base='http://127.0.0.1:4173/',size='390',only]=process.argv.slice(2);
const width=Number(size);
const queries={ko:'무료 공연',en:'Free performance',ja:'無料 公演',es:'Gratis Espectáculos'};
for(const engine of (only==='firefox'?[firefox]:[chromium,webkit])){
  if(only && only!==engine.name())continue;
  const browser=await engine.launch({executablePath:engine===webkit?process.env.WEBKIT_PATH:engine===firefox?process.env.FIREFOX_PATH:undefined});
  try{
    await Promise.all(Object.entries(queries).map(async([lang,query])=>{
      const p=await browser.newPage({...width<800&&engine!==firefox?devices[engine===webkit?'iPhone 13':'Pixel 5']:{},
        viewport:{width,height:width<380?650:840},locale:lang});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.setDefaultTimeout(22000);
      const first=s=>p.locator(s).first();
      const click=s=>width<800&&engine!==firefox?first(s).tap():first(s).click();
      const visible=s=>first(s).waitFor();
      const fit=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+p.url());
      try{
        await p.goto(base+'?lang='+lang,{waitUntil:'domcontentloaded',timeout:30000});
        await visible('.pick');await fit();
        assert.equal(await first('html').getAttribute('lang'),lang);
        const y=Math.round((await first('.shelf').boundingBox()).y);
        if(!await p.locator('html.dark').count())await click('.mode');
        await fit();
        assert.ok(await p.evaluate(()=>{
          const rgb=(node,key)=>getComputedStyle(node)[key].match(/[0-9]+/g).slice(0,3).map(Number);
          const lum=v=>v.map(c=>c/255).map(c=>c<=0.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);
          return (lum(rgb(document.querySelector('h1'),'color'))+.05)/(lum(rgb(document.body,'backgroundColor'))+.05)>4.5;
        }),'dark title contrast');
        await click('.mode');
        assert.equal(await first('.dock [aria-current]').textContent(),({ko:'홈',ja:'ホーム',es:'Inicio',en:'Home'})[lang]);
        if(lang!=='ko')assert.equal(await first('.pick strong').getAttribute('lang'),lang);
        await click('.topics summary');await click('.topics button');
        await first('.topics select').selectOption({index:6});await visible('.apply-picks');await click('.cancel-picks');
        await click('.topics summary');assert.equal(await first('.topics select').inputValue(),'0');await click('.apply-picks');
        assert.notEqual(await first('.pick strong').textContent(),await first('.hero-feature h2').textContent());
        if(width<700){
          const gap=await p.evaluate(()=>document.querySelector('.shelf').getBoundingClientRect().top-Math.max(...Array.from(document.querySelectorAll('.hero .quick,.hero-feature')).map(n=>n.getBoundingClientRect().bottom)));
          assert.ok(gap<80,'gap '+gap);
        }
        const name=await first('.pick strong').textContent();
        await click('.pick-more summary');await click('.pick-more button');
        assert.notEqual(await first('.pick strong').textContent(),name);
        await click('.shelf>button:last-child');
        await click('.pick');await visible('dialog[open]');
        await visible('.detail-facts');if(!await first('.visit-picker').isVisible())await click('.visit-section summary');await visible('.visit-picker');assert.equal(await p.locator('.visit-picker select:not([hidden]):not(:has(option))').count(),0);await fit();await click('.save-detail');await visible('.save-detail[aria-pressed=true]');
        await p.goBack({waitUntil:'commit'});await first('.detail-dialog').waitFor({state:'detached'});
        await click('.shelf-tabs button:nth-child(2)');await visible('.pick');
        await click('.shelf .suggestion>button:last-child');assert.equal(await p.locator('.pick').count(),0);
        await click('.shelf-tabs button:first-child');await click('.pick');await visible('.detail-dialog');await click('.detail-dialog .close');
        await p.waitForURL(u=>!u.pathname.startsWith('/events/'),{waitUntil:'commit'});
        await click('.shelf-tabs button:nth-child(2)');await click('.clear-recent');assert.equal(await p.locator('.pick').count(),0);
        await click(width<=700?'.dock button:last-child':'.nav-links button:last-child');
        await visible('.bookmark[aria-pressed=true]');
        await click('.personal-nav button:last-child');await first('.journal>select').selectOption({index:1});
        await first('.journal-edit select').selectOption('5');await first('.journal-edit textarea').fill('private-review');
        await click('.profile summary');await click('.profile summary');await click('.resume-draft');
        assert.equal(await first('.journal-edit select').inputValue(),'5');
        assert.equal(await first('.journal-edit textarea').inputValue(),'private-review');
        await click('.journal-edit .primary');await visible('.journal-entry');await fit();await click('.profile summary');
        await click('.personal-nav button:nth-child(2)');
        assert.equal(new URL(p.url()).searchParams.get('tab'),'plan');
        await p.reload({waitUntil:'domcontentloaded'});await visible('.personal-nav button:nth-child(2)[aria-pressed=true]');
        await click('.course summary');await first('.route-style').selectOption('mix');await click('.fine-tune summary');await visible('.course-option select');await fit();await click('.course summary');const allowNext=d=>d.accept();p.on('dialog',allowNext);
        await click('.add-visit');p.off('dialog',allowNext);await visible('.visit');await fit();
        await click('.daily summary');
        assert.equal(await p.locator('.daily input').first().evaluate(e=>e.closest('.daily').querySelectorAll('input').length),12);await first('.daily input').fill('2');await fit();
        const daily=first('.daily').locator('input');
        await daily.nth(11).fill('800');await daily.nth(7).fill('500');await daily.nth(8).fill('1000');
        assert.equal(await daily.nth(11).inputValue(),'1500');
        await daily.nth(7).fill('');await daily.nth(8).fill('');assert.equal(await daily.nth(11).inputValue(),'800');
        await click('.edit-plan');assert.equal(await first('.visit input').isVisible(),false);await click('.edit-plan');
        await click('.add-pause');assert.equal(await p.locator('.visit').count(),2);
        await click('.visit:last-of-type .remove-visit');await click('.route-map summary');await visible('.route-map svg');await first('.radius').selectOption('2');await fit();
        await click('.add-pause');
        const memo=first('.visit:last-of-type input[placeholder]');
        await memo.fill('new-note');
        await click('.undo');assert.equal(await p.locator('.visit').count(),2);
        await click('.redo');assert.equal(await memo.inputValue(),'new-note');
        await click('.visit:last-of-type .remove-visit');
        await first('.visit input[placeholder]').fill('private-test');
        const prompt=p.waitForEvent('dialog').then(async d=>{const value=d.defaultValue();await d.dismiss();return value;});
        await click('.share-plan');
        const shared=await prompt;
        assert.ok(shared.includes('#plan=')&&!shared.includes('private-test'));
        await p.goto(shared,{waitUntil:'domcontentloaded'});await p.reload({waitUntil:'domcontentloaded'});
        await visible('.preview-plan');assert.ok(await first('.preview-plan button').isDisabled());
        await p.reload({waitUntil:'domcontentloaded'});await click('.personal-nav button:nth-child(2)');await visible('.visit');
        await click('.remove-visit');assert.equal(await p.locator('.visit').count(),0);
        await click('.undo');await visible('.visit');
        await click(width<=700?'.dock button:nth-child(2)':'.nav-links button:first-child');
        const search=first('input[type=search]');
        await search.fill({ko:'전시 90분',en:'exhibition 90 minutes',ja:'展示 90分',es:'exposición 90 minutos'}[lang]);
        await click('.search button');await visible('.event-card');assert.equal(await first('.stay-filter').inputValue(),'90');await fit();
        if(await p.locator('.event-card button').filter({hasText:/訪問予定|방문 계획|Plan visit|Planificar/}).count()){
          await p.locator('.event-card').filter({hasText:/訪問予定|방문 계획|Plan visit|Planificar/}).first().locator('summary').click();await p.locator('.event-card button').filter({hasText:/訪問予定|방문 계획|Plan visit|Planificar/}).first().click();
          await visible('.visit-picker');await click('.detail-dialog .close');await p.waitForURL(u=>!u.pathname.startsWith('/events/'),{waitUntil:'commit'});
        }
        const count90=await first('.result-count').innerText();
        await search.fill({ko:'전시1시간 반',en:'exhibition an hour and a half',ja:'展示1時間半',es:'exposición una hora y media'}[lang]);
        await click('.search button');assert.equal(await first('.stay-filter').inputValue(),'90');
        assert.equal(await first('.result-count').innerText(),count90);
        await search.fill(query);await click('.search button');assert.equal(await first('.stay-filter').inputValue(),'');
        await first('.stay-filter').selectOption('45');await search.fill('Seoul');await click('.search button');assert.equal(await first('.stay-filter').inputValue(),'45');
        await first('.stay-filter').selectOption('');
        await search.fill('마포구 전시');await click('.search button');
        const mapo=await first('.result-count').textContent();
        await click('.reset');await click('.open-filter');await fit();await click('[data-area=마포구]');await click('.genres button:nth-child(2)');await click('.apply-filter');
        assert.equal(await first('.result-count').textContent(),mapo);
        await click('.reset');
        if(width<=760)await click('.tool-menu>summary');await click('.quick button:last-child');await click('.open-filter');await click('.genres button:nth-child(3)');await click('.apply-filter');
        const expected=await first('.result-count').textContent();
        await click('.reset');
        await first('input[type=search]').fill(query);
        await click('.search button');
        assert.equal(await first('.result-count').textContent(),expected);
        await click('.tool-menu>summary');await click('.search-tools>button:nth-of-type(2)');await visible('.search-tools details[open]');
        await click('.reset');await click('.tool-menu>summary');await click('.search-tools summary');await click('.search-tools details button');
        assert.equal(await first('input[type=search]').inputValue(),query);
        await click('.reset');await first('.display-mode').selectOption('posters');await fit();await first('.display-mode').selectOption('list');
        await click('.event-card summary');await visible('.compare-toggle');
        if(await p.locator('.compare-toggle').count()>=3){
          for(let n=1;n<=3;n++){if(n>1)await click('.event-card:nth-child('+n+') summary');await click('.event-card:nth-child('+n+') .compare-toggle');}
          await click('.compare-open');await visible('.compare-columns');
          await first('.compare-dialog select').selectOption('90');
          assert.equal(await p.locator('.compare-columns .slot').count(),3);
          assert.equal(await p.locator('.compare-columns section').count(),3);
          if(width<=760){
            const panel=first('.compare-columns');
            assert.ok(await panel.evaluate(n=>n.clientWidth>=innerWidth-44),'narrow comparison');
            await click('.compare-pages button:last-child');
            await visible('.compare-pages button:last-child[aria-current=true]');
            assert.ok(await first('.compare-columns section:last-child').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'comparison overflow');
            await fit();
          }
          if(process.env.HIKEN_SCREENSHOTS)await p.screenshot({path:'.cache/compare-'+engine.name()+'-'+width+'-'+lang+'.png'});
          await click('.compare-dialog summary');
          if(width<=760)assert.ok(await first('.compare-dialog details').evaluate(d=>d.scrollWidth<=d.clientWidth+1),'comparison table width');
          await click('.compare-dialog .close');await click('.compare-strip button:last-child');
        }
        if(width<=700)await click('.dock button:nth-child(3)');else await first('.display-mode').selectOption('map');
        await visible('.map-board g');await fit();
        await click('.venue-near');await first('.radius').selectOption('2');await fit();
        await click('.map-board g');await visible('.map-hint strong');
        assert.equal(await first('.radius').inputValue(),'2');
        await click('.locate');await click('.map-hint button');await visible('.map-board g');
        assert.ok(await p.locator('.venue-card').count()<=20);
        await click('.zoom-in');await visible('.map-frame.large');
        await click('.zoom button:first-of-type');await visible('.map-frame.normal');await click('.zoom-in');await click('.zoom-reset');await visible('.map-frame.normal');
        assert.ok(await p.locator('.map-board g circle:first-of-type').evaluateAll(nodes=>{
          const rs=nodes.map(n=>n.getBoundingClientRect());
          return rs.every((a,i)=>rs.slice(i+1).every(b=>Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2)>=(a.width+b.width)/2));
        }),'overlapping map targets');
        await click('.map-expand');await click('.map-board g');await visible('.map-expanded .map-hint strong');
        await click('.venue-star');assert.equal(await first('.venue-star').getAttribute('aria-pressed'),'true');
        await click('.map-expand');await fit();
        const district=new URL(p.url()).searchParams.get('district');assert.ok(district);
        const total=await first('.result-count').textContent();
        await click('.map-board g');await visible('.venue-card a');await visible('.map-board g[aria-pressed=true]');
        assert.match(await first('.venue-card a').getAttribute('href'),/^https:\/\/www.google.com\/maps/);
        await click('.map-event');await visible('dialog[open]');await fit();await click('.detail-dialog .close');
        await p.waitForURL(u=>u.searchParams.has('district'),{waitUntil:'commit'});
        await p.reload({waitUntil:'domcontentloaded'});await visible('.map-hint strong');
        await first('.display-mode').selectOption('list');await visible('.event-grid');
        assert.equal(await first('.result-count').textContent(),total);
        assert.equal(new URL(p.url()).searchParams.get('district'),district);
        await p.goBack({waitUntil:'commit'});await visible('.map-hint strong');
        await p.goForward({waitUntil:'commit'});await visible('.event-grid');
        await first('.display-mode').selectOption('calendar');await visible('.calendar');
        await p.setViewportSize({width:Math.max(700,width),height:390});await fit();
        await fit();assert.deepEqual(errors,[]);
        console.log('PASS',engine.name(),width,lang,y,expected,district,total);
      }catch(e){console.error('FAIL',engine.name(),width,lang,p.url(),errors,e.message.slice(0,900),e.stack.split('mobile.mjs:')[1]?.slice(0,10));process.exitCode=1;}
      finally{await p.context().close();}
    }));
  }finally{await browser.close();}
}
