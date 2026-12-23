import {admission,feeText} from '../src/pricing.ts';
import {getLocalizations} from '../server/localizations.ts';
import {messages,locales,type Locale} from '../src/i18n.ts';
import {displayEvent,type Translation} from '../src/translations.ts';
import {districtName} from '../src/districts.ts';
import type { IncomingMessage,ServerResponse } from 'node:http';
import { getEvents } from '../server/events.ts';
import { safeUrl,seoulToday } from '../src/events.ts';
import type { CultureEvent } from '../src/events.ts';
import { slug,pathFor } from '../src/share.ts';
import { readFile } from 'node:fs/promises';

const base='https://www.hiken.org';
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function eventPage(original:CultureEvent, shell:string,lang:Locale='ko',fields:Translation={}) {
  const event=displayEvent(original,fields);
  const url=base+pathFor(original,lang);
  const alternates=locales.map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+base+pathFor(original,l)+'">').join('');
  const ended=original.end<seoulToday()?'<meta name="robots" content="noindex,follow">':'';
  const image=safeUrl(event.image,true);
  const fee=admission(original);
  const offer=fee&&!fee.extra&&!ended?{priceCurrency:'KRW',url:safeUrl(original.url)||url,
    ...(fee.min===fee.max?{'@type':'Offer',price:fee.min}:{'@type':'AggregateOffer',lowPrice:fee.min,highPrice:fee.max})}:undefined;
  const summary=[event.start+' – '+event.end,districtName(event.district,lang),event.place,fee?feeText(original,lang):undefined,event.description?.slice(0,120)].filter(Boolean).join(' · ');
  const info={'@context':'https://schema.org','@type':'Event',name:event.title,url,inLanguage:lang,isAccessibleForFree:event.free,startDate:event.start,endDate:event.end,
    offers:offer,description:event.description||summary,image:image||undefined,location:{'@type':'Place',name:event.place,address:'서울특별시 '+event.district}};
  const title=escape(event.title)+' · '+escape(messages[lang].brand);
  return shell.replace('<html lang="ko">','<html lang="'+lang+'">').replace(/<title>.*?<\/title>/,()=>'<title>'+title+'</title>')
    .replace(/<link rel="canonical".*?>/,()=>ended+alternates+'<link rel="canonical" href="'+url+'">')
    .replace(/<meta name="description".*?>/,()=>[
      '<meta name="description" content="'+escape(summary)+'">',
      '<meta property="og:title" content="'+title+'">',
      '<meta property="og:description" content="'+escape(summary)+'">',
      '<meta property="og:url" content="'+url+'">',
      image?'<meta property="og:image" content="'+escape(image)+'"><meta property="og:image:alt" content="'+escape(event.title)+'">':'',
      '<script type="application/ld+json">'+JSON.stringify(info).replaceAll('<','\\u003c')+'</script>'
    ].join('\n')).replace('<div id="app"></div>',()=>'<div id="app"><article class="shell"><h1>'+escape(event.title)+'</h1><p>'+escape(summary)+'</p><a href="/?lang='+lang+'">'+escape(messages[lang].brand)+'</a></article></div>');
}
export default async function handler(req:IncomingMessage,res:ServerResponse) {
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET' && req.method!=='HEAD'){res.writeHead(405);res.end();return;}
  try {
    const u=new URL(req.url||'/','https://www.hiken.org');
    const data=await getEvents();
    if(u.searchParams.get('feed')==='sitemap'||u.pathname==='/sitemap.xml'){
      const today=seoulToday();
      const urls=[base+'/',...data.events.filter(e=>e.end>=today).flatMap(e=>locales.map(l=>base+pathFor(e,l)))];
      res.setHeader('Content-Type','application/xml; charset=utf-8');
      res.setHeader('Cache-Control','public, s-maxage=1800');
      res.end('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(url=>'<url><loc>'+url+'</loc></url>').join('')+'</urlset>');return;
    }
    const id=u.searchParams.get('id')||u.pathname.split('/').pop();
    const event=data.events.find(e=>slug(e)===id);
    res.setHeader('Content-Type','text/html; charset=utf-8');
    if(!event){res.writeHead(404);res.end('<a href="/">서울문화산책 · Explore events</a>');return;}
    const shell=await readFile('dist/index.html','utf8');
    res.setHeader('Cache-Control','public, max-age=0, s-maxage=300, no-transform');
    const lang=locales.find(l=>l===u.searchParams.get('lang'))||'ko';
    const fields=lang==='ko'?{}:(await getLocalizations([event],lang)).translations[0]?.fields;
    res.end(eventPage(event,shell,lang,fields));
  } catch {res.writeHead(503);res.end('Service unavailable');}
}
