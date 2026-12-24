import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {seoulToday} from '../src/events.ts';

const base=process.argv[2]||'http://127.0.0.1:4173/';
const b=await chromium.launch();
try{
 const p=await b.newPage({viewport:{width:360,height:740},serviceWorkers:'block'});
 p.setDefaultTimeout(15000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const today=seoulToday();
 await p.addInitScript(date=>{
   localStorage.setItem('hiken:journal',JSON.stringify([{id:'123456789abcde12',category:'exhibition',district:'마포구',date,stars:4,note:'',folder:'',title:'Local test',spent:3000}]));
   localStorage.setItem('hiken:budget:'+date,'[1,10000,0,0,0,3000,0]');
 },today);
 for(const lang of ['ko','en','ja','es']){
   await p.goto(base+'?lang='+lang+'&saved=1&tab=diary',{waitUntil:'domcontentloaded'});
   await p.locator('.diary-stats summary').click();
   await p.waitForSelector('.diary-stats svg');
   assert.equal(await p.locator('.diary-stats path').count(),25);
   assert.match(await p.locator('.expense-csv').innerText(),/3[,.]?000/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   console.log('PASS diary',lang);
 }
 await p.goto(base+'?lang=ko',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('.pick');
 await p.route('**/api/getEvents?lang=en',async r=>{
   await new Promise(done=>setTimeout(done,900));
   await r.fulfill({status:502,json:{error:'UPSTREAM_ERROR'}}).catch(()=>{});
 });
 await p.selectOption('#language','en');
 await p.selectOption('#language','ja');
 await p.waitForSelector('.pick strong[lang=ja]');
 await p.waitForTimeout(1000);
 assert.equal(await p.locator('html').getAttribute('lang'),'ja');
 await p.route('**/api/getEvents?lang=ja',r=>r.abort());
 await p.reload({waitUntil:'domcontentloaded'});
 await p.waitForSelector('.pick strong[lang=ja]');
 assert.deepEqual(errors,[]);
 console.log('PASS language race and offline recovery');
}finally{await b.close();}
