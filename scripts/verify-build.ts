import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const html = await readFile('dist/index.html', 'utf8');
const worker = await readFile('dist/service-worker.js', 'utf8');
const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"\s]+)"/g)].map(match => match[1]!);
assert.equal(assets.length, 2, 'HTML must reference fingerprinted JS and CSS');
assert.ok(assets.some(url => /^\/assets\/main-[\w-]+\.js$/.test(url)));
assert.ok(assets.some(url => /^\/assets\/style-[a-f0-9]+\.css$/.test(url)));
const chunks=(await readdir('dist/assets')).filter(n=>/^(?:boundaries|event-map|event-detail|health|route-map|chunk|itinerary|course|profile|compare)-[\w-]+\.js$/.test(n));
for(const prefix of ['boundaries-','event-map-','course-'])assert.ok(chunks.some(n=>n.startsWith(prefix)));
assets.push(...chunks.map(n=>'/assets/'+n));
let bytes=0,initial=0,compressed=0,planBytes=0,planGzip=0,initialGzip=0;
for (const url of assets) {
  const content = await readFile(`dist${url}`, 'utf8');
  if(url.includes('/itinerary-')){planBytes+=Buffer.byteLength(content);planGzip+=gzipSync(content).length;}
  bytes+=Buffer.byteLength(content);
  compressed+=gzipSync(content).length;
  if(/\/(main|style|chunk)-/.test(url)){initial+=Buffer.byteLength(content);initialGzip+=gzipSync(content).length;}
  assert.ok(content.length > 0, `Missing asset: ${url}`);
  assert.ok(!/SUPABASE_SECRET_KEY|CRON_SECRET|sb_secret_[A-Za-z0-9_-]+|Test fixtures — not real events/.test(content), 'Server credentials or test fixtures must not enter the client bundle');
  assert.ok(worker.includes(url), `Offline cache missing ${url}`);
}
console.log({initial,initialGzip,bytes,compressed,planBytes,planGzip});
assert.ok(initial<190000&&initialGzip<77000&&compressed-planGzip<110000,'Check initial and gzip size');
assert.ok(planBytes>0&&planBytes<18000&&planGzip<9000,'Check itinerary chunk budget');
assert.ok(bytes<288000&&compressed<117000,'Asset budget exceeded: '+bytes);
console.log('Asset bytes',bytes);
assert.deepEqual((await readdir('dist/assets')).sort(), assets.map(url => url.split('/').at(-1)!).sort(), 'Old bundles must not survive a build');
assert.deepEqual((await readdir('dist')).sort(), ['assets', 'favicon-32x32.png','icon-192.png','icon-512.png', 'index.html','manifest.webmanifest', 'robots.txt', 'service-worker.js'].sort(), 'Unexpected public output');
const config = JSON.parse(await readFile('vercel.json', 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
for (const source of ['/', '/index.html']) {
  const policy = config.headers.find(entry => entry.source === source)?.headers.find(header => header.key === 'Cache-Control')?.value;
  assert.ok(policy?.includes('no-transform') && policy.includes('no-cache'), 'HTML must prevent proxy injection and stale documents');
}
console.log('Verified build assets, offline cache, clean output and HTML cache policy');
