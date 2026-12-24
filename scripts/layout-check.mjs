import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.argv[2]||'http://127.0.0.1:4173/';
const widths=[320,344,350,360,375,390,412,430,480,540,600,700,760,768,820,912,1024,1280,1366,1440,1536,1920];
const browser=await chromium.launch();
try{
 for(const [lang,query] of Object.entries({ko:'전시 90분',ja:'展示 90分',en:'exhibition 90 minutes',es:'exposición 90 minutos'})){
  const p=await browser.newPage({viewport:{width:320,height:760}});
  const errors=[];
  await p.clock.install();
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'?lang='+lang,{waitUntil:'domcontentloaded'});
  await p.waitForSelector('.pick');
  const check=async(label,width,height=760,scale=1)=>{
   await p.setViewportSize({width,height});
   await p.evaluate(async scale=>{
    if(scale!==1)document.documentElement.style.fontSize=100*scale+'%';
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done))));
   },scale);
   const issues=await p.evaluate(()=>{
    const failures=[];
    if(document.documentElement.scrollWidth>innerWidth)failures.push('body');
    for(const e of document.querySelectorAll('.search,.shortcuts,.display-mode,.event-card,.dock,.detail-dialog[open],.topics[open]')){
     const r=e.getBoundingClientRect();
     if(r.width&&(r.left< -1||r.right>innerWidth+1))failures.push(e.className);
    }
    for(const title of document.querySelectorAll('.event-card h3 a,.detail-dialog h2')){
     const r=title.getBoundingClientRect();
     if(r.width&&(r.right>innerWidth+1||title.scrollHeight>title.clientHeight+2&&title.clientHeight))failures.push('clipped title');
    }
    for(const card of document.querySelectorAll('.event-card')){
     const r=card.querySelector('.poster').getBoundingClientRect();
     const heart=card.querySelector('.bookmark').getBoundingClientRect();
     if(r.width&&heart.left<r.right-1&&heart.top<r.bottom-1)failures.push('covered poster');
    }
    for(const b of document.querySelectorAll('.shelf-tabs button,.dock button,.search button,.topics[open] button')){
     if(b.clientWidth&&b.scrollWidth>b.clientWidth+1)failures.push('button '+b.innerText);
    }
    return failures;
   });
   assert.deepEqual(issues,[],[lang,label,width,height,scale,issues].join(' '));
  };
  for(const w of [320,390,768,1280])await check('home',w);
  for(const width of [320,375,390,430]){
   await check('home',width,820);
   const bottom=await p.evaluate(()=>Math.max(...[...document.querySelectorAll('.pick strong')].slice(0,2).map(t=>t.getBoundingClientRect().bottom))-document.querySelector('.dock').getBoundingClientRect().top);
   assert.ok(bottom<=0,lang+' '+width+' recommendations covered by '+bottom);
  }
  await p.locator('.topics summary').click();
  await check('preferences',320);
  await p.locator('.cancel-picks').click();
  await p.locator('input[type=search]').first().fill(query);
  await p.locator('.search button').first().click();
  await p.waitForSelector('.event-card');
  const menu=p.locator('.event-card summary').first();
  await menu.click();
  await menu.evaluate(e=>e.blur());
  await p.clock.fastForward(91000);
  assert.ok(await menu.evaluate(e=>e.closest('details').open),lang+' menu closed during refresh');
  await menu.click();
  for(const w of widths)await check('results',w);
  await check('compact',390,820);
  assert.ok(await p.evaluate(()=>document.querySelector('.event-card:nth-child(2) .venue').getBoundingClientRect().bottom<document.querySelector('.dock').getBoundingClientRect().top),lang+' second venue below fold');
  for(const theme of ['light','dark']){
   if(theme==='dark')await p.locator('.mode').click();
   await p.locator('.open-filter').click();
   const sheet=p.locator('dialog[open]');
   const last=sheet.locator('[data-area]').last();
   for(const width of [320,390]){
    await p.setViewportSize({width,height:720});
    await last.evaluate(e=>e.scrollIntoView({block:'end',behavior:'instant'}));
    assert.ok(await last.evaluate(e=>e.getBoundingClientRect().bottom<=e.closest('dialog').lastElementChild.getBoundingClientRect().top),lang+' covered district');
   }
   await sheet.locator('input[type=search]').fill('마포');
   assert.equal(await sheet.locator('[data-area]:visible').count(),1);
   const area=sheet.locator('[data-area]:visible');
   await area.click();
   const ratios=await area.evaluate(b=>{
    const lum=color=>color.match(/\d+/g).slice(0,3).map(Number).map(c=>c/255).reduce((s,v,i)=>s+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4),.05);
    const style=getComputedStyle(b),bg=lum(style.backgroundColor);
    const sheet=b.closest('dialog'),surface=lum(getComputedStyle(sheet).backgroundColor);
    const edge=lum(getComputedStyle(sheet.querySelector('input[type=search]')).borderTopColor);
    const contrast=(a,b)=>Math.max(a/b,b/a);
    return [contrast(lum(style.color),bg),contrast(surface,bg),contrast(edge,surface)];
   });
   assert.ok(ratios[0]>=4.5&&ratios[1]>=3&&ratios[2]>=3,lang+' '+theme+' '+ratios);
   await sheet.locator('.close').click();
  }
  await p.locator('.mode').click();
  await check('landscape',740,360);
  await p.locator('.mode').click();
  for(const n of [1,1.25,1.5,2])await check('dark',320,720,n);
  await p.locator('.event-card h3 a').first().click();
  await p.waitForSelector('.detail-dialog[open]');
  await check('detail',320,720,2);
  await check('detail',760,360,2);
  assert.deepEqual(errors,[]);
  console.log('PASS',lang,widths.length,'widths');
  await p.context().close();
 }
}finally{await browser.close();}
