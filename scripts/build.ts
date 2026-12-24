import {minify as compressCSS} from 'csso';
import {minify} from 'terser';
import { build } from 'esbuild';
import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const output = resolve('dist');
if (output !== fileURLToPath(new URL('../dist', import.meta.url))) throw new Error('Run the build from the project root');
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp('public', 'dist', { recursive: true });
await import('./icons.ts');
const bundle = await build({ entryPoints: ['src/main.ts'], outdir: 'dist/assets', entryNames: '[name]-[hash]', splitting:true,chunkNames:'[name]-[hash]', metafile: true, charset:'utf8', bundle: true, minify: true, target: 'es2022', format: 'esm' });
// Compress only generated modules. Keep all public names and browser APIs intact.
for(const file of Object.keys(bundle.metafile.outputs)){
 const result=await minify(await readFile(file,'utf8'),{module:true,compress:{passes:2}});
 if(!result.code)throw Error(file);
 await writeFile(file,result.code);
}
const js = '/' + Object.keys(bundle.metafile.outputs).find(file => file.includes('/main-') && file.endsWith('.js'))!.replace(/^dist\//, '');
const rawCss = Buffer.concat(await Promise.all(['public/style.css','src/explore.css'].map(file=>readFile(file))));
const css=Buffer.from(compressCSS(rawCss.toString()).css);
const cssUrl = `/assets/style-${createHash('sha256').update(css).digest('hex').slice(0, 12)}.css`;
await writeFile(`dist${cssUrl}`, css);
await rm('dist/style.css');
const html = (await readFile('public/index.html', 'utf8')).replace('/main.js', js).replace('/style.css', cssUrl);
await writeFile('dist/index.html', html);
const hash = createHash('sha256');
hash.update(html);
const files=Object.keys(bundle.metafile.outputs).map(k=>k.replace(/^dist/,'')).filter(k=>k!==js);
const shared=files.filter(k=>/^\/assets\/(chunk|itinerary|course|profile|event-detail|health|route-map)-/.test(k));
const chunks=files.filter(k=>!shared.includes(k));
await build({ entryPoints: ['src/service-worker.ts'], outfile: 'dist/service-worker.js', bundle: true, minify: true, target: 'es2022', format: 'iife', define: { BUILD_ID: JSON.stringify(hash.digest('hex').slice(0, 12)), MAP_ASSETS:JSON.stringify(chunks), SHELL_ASSETS: JSON.stringify(['/', js, cssUrl,...shared, '/favicon-32x32.png','/icon-192.png','/icon-512.png','/manifest.webmanifest']) } });
console.log('Built dist/');
