import type { IncomingMessage,ServerResponse } from 'node:http';
import { getEvents } from '../server/events.ts';
import { safeUrl,seoulToday } from '../src/events.ts';
import type { CultureEvent } from '../src/events.ts';
import { slug,pathFor } from '../src/share.ts';
import { readFile } from 'node:fs/promises';

const base='https://www.hiken.org';
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function eventPage(event:CultureEvent, shell:string) {
  const url=base+pathFor(event,'ko');
  const image=safeUrl(event.image,true);
  const summary=[event.start+' – '+event.end,event.district,event.place,event.description?.slice(0,120)].filter(Boolean).join(' · ');
  const info={'@context':'https://schema.org','@type':'Event',name:event.title,url,startDate:event.start,endDate:event.end,
    description:event.description||summary,image:image||undefined,location:{'@type':'Place',name:event.place,address:'서울특별시 '+event.district}};
  const title=escape(event.title)+' · 서울문화산책';
  return shell.replace(/<title>.*?<\/title>/,()=>'<title>'+title+'</title>')
    .replace(/<link rel="canonical".*?>/,()=>'<link rel="canonical" href="'+url+'">')
    .replace(/<meta name="description".*?>/,()=>[
      '<meta name="description" content="'+escape(summary)+'">',
      '<meta property="og:title" content="'+title+'">',
      '<meta property="og:description" content="'+escape(summary)+'">',
      '<meta property="og:url" content="'+url+'">',
      image?'<meta property="og:image" content="'+escape(image)+'">':'',
      '<script type="application/ld+json">'+JSON.stringify(info).replaceAll('<','\\u003c')+'</script>'
    ].join('\n')).replace('<div id="app"></div>',()=>'<div id="app"><article class="shell"><h1>'+escape(event.title)+'</h1><p>'+escape(summary)+'</p><a href="/">서울문화산책</a></article></div>');
}
export default async function handler(req:IncomingMessage,res:ServerResponse) {
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET' && req.method!=='HEAD'){res.writeHead(405);res.end();return;}
  try {
    const u=new URL(req.url||'/','https://www.hiken.org');
    const data=await getEvents();
    if(u.searchParams.get('feed')==='sitemap'||u.pathname==='/sitemap.xml'){
      const today=seoulToday();
      const urls=[base+'/',...data.events.filter(e=>e.end>=today).map(e=>base+pathFor(e,'ko'))];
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
    res.end(eventPage(event,shell));
  } catch {res.writeHead(503);res.end('Service unavailable');}
}
