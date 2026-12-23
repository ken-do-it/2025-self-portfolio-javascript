import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';

const [base='http://127.0.0.1:4173/',size='390',only]=process.argv.slice(2);
const width=Number(size);
const queries={ko:'무료 공연',en:'Free performance',ja:'無料 公演',es:'Gratis Espectáculos'};
for(const engine of [chromium,webkit]){
  if(only && only!==engine.name())continue;
  const browser=await engine.launch({executablePath:engine===webkit?process.env.WEBKIT_PATH:undefined});
  try{
    await Promise.all(Object.entries(queries).map(async([lang,query])=>{
      const p=await browser.newPage({...width<800?devices[engine===webkit?'iPhone 13':'Pixel 5']:{},
        viewport:{width,height:width<380?650:840},locale:lang});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.setDefaultTimeout(9500);
      const first=s=>p.locator(s).first();
      const click=s=>width<800?first(s).tap():first(s).click();
      const visible=s=>first(s).waitFor();
      const fit=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+p.url());
      try{
        await p.goto(base+'?lang='+lang,{waitUntil:'domcontentloaded',timeout:30000});
        await visible('.pick');await fit();
        assert.equal(await first('html').getAttribute('lang'),lang);
        const y=Math.round((await first('.event-grid').boundingBox()).y);
        if(width<700){
          const gap=await p.evaluate(()=>document.querySelector('.shelf').getBoundingClientRect().top-document.querySelector('.quick').getBoundingClientRect().bottom);
          assert.ok(gap<80,'gap '+gap);
        }
        const name=await first('.pick strong').textContent();
        await click('.suggestion>button:last-child');
        assert.notEqual(await first('.pick strong').textContent(),name);
        await click('.shelf>button:last-child');
        await click('.pick');await visible('dialog[open]');
        await click('.save-detail');await visible('.save-detail[aria-pressed=true]');
        await p.goBack({waitUntil:'commit'});await first('dialog').waitFor({state:'detached'});
        await click('.shelf-tabs button:last-child');await visible('.pick');
        await click('.clear-recent');assert.equal(await p.locator('.pick').count(),0);
        await click(width<700?'.dock button:last-child':'.nav-links button:last-child');
        await visible('.bookmark[aria-pressed=true]');
        await click(width<700?'.dock button:nth-child(2)':'.nav-links button:first-child');
        const search=first('input[type=search]');
        await search.fill('마포구 전시');await click('.search button');
        const mapo=await first('.result-count').textContent();
        await click('.reset');await first('.filters select').selectOption('마포구');await click('.categories button:nth-child(2)');
        assert.equal(await first('.result-count').textContent(),mapo);
        await click('.reset');
        await click('.quick button:last-child');await click('.categories button:nth-child(3)');
        const expected=await first('.result-count').textContent();
        await click('.reset');
        await first('input[type=search]').fill(query);
        await click('.search button');
        assert.equal(await first('.result-count').textContent(),expected);
        await click('.search-tools>button:nth-child(2)');await visible('.search-tools details[open]');
        await click('.reset');await click('.search-tools summary');await click('.search-tools details button');
        assert.equal(await first('input[type=search]').inputValue(),query);
        await click('.reset');await click(width<700?'.dock button:nth-child(3)':'.view-toggle button:last-child');
        await visible('.map-board g');await fit();
        await click('.zoom button:last-child');await visible('.map-frame.large');
        await click('.zoom button:first-child');
        await click('.map-board g');await visible('.map-hint strong');
        const district=await first('.filters select').inputValue();assert.ok(district);
        const total=await first('.result-count').textContent();
        await click('.map-board g');await visible('.venue-card a');
        assert.match(await first('.venue-card a').getAttribute('href'),/^https:\/\/www.google.com\/maps/);
        await click('.map-event');await visible('dialog[open]');await fit();await click('.close');
        await p.waitForURL(u=>u.searchParams.has('district'),{waitUntil:'commit'});
        await p.reload({waitUntil:'domcontentloaded'});await visible('.map-hint strong');
        await click('.view-toggle button:first-child');await visible('.event-grid');
        assert.equal(await first('.result-count').textContent(),total);
        assert.equal(await first('.filters select').inputValue(),district);
        await p.goBack({waitUntil:'commit'});await visible('.map-hint strong');
        await p.goForward({waitUntil:'commit'});await visible('.event-grid');
        await click('.view-toggle button:nth-child(2)');await visible('.calendar');
        await fit();assert.deepEqual(errors,[]);
        console.log('PASS',engine.name(),width,lang,y,expected,district,total);
      }catch(e){console.error('FAIL',engine.name(),width,lang,p.url(),errors,e.message.slice(0,250),e.stack.split('mobile.mjs:').at(-1).slice(0,10));process.exitCode=1;}
      finally{await p.context().close();}
    }));
  }finally{await browser.close();}
}
