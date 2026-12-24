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
// Only internal, static class names. Never transform file paths, data keys or API fields.
const classes='sr-only nav-active section-bar poster-art card-body institution calendar-bar calendar-grid hero-copy hero-cta feature-caption feature-label feature-button hero-lettering culture-stats detail-poster translate-button map-panel map-actions map-link quality-note headline-line translation-pending translation-status-grid end-badge district-name date-chip detail-actions detail-tools calendar-export shelf-list pick-art map-credit map-side map-list venue-count query-clear home-mode visit-note area-key more-places area-name filter-row filter-sheet plan-route route-row map-modes update-ready clear-data missing-art plan-detail course-out field-coverage reset-picks region-label map-legend map-thumb fold-list course-card all-day map-stats card-plan venue-group swap-stop expand-radius journal-search art-zoom card-controls stay-length area-summary venue-focus diary-days journal-intro plan-from route-reason feature-time saved-tools stay-field visit-end event-pager map-toolbar compare-head lock-stop venue-only pending-events compare-table manage-venues compare-index best-price course-field list-options plan-day clear-stay source-label near-stops result-sort summary-source visit-guide'.split(' ');
const tokens=new RegExp('(?<![\\w/-])('+classes.join('|')+')(?![\\w-])','g');
const variables='green line surface ink muted paper jade edge on accent curve genre radius small touch'.split(' ');
const compact=(s:string)=>s.replace(tokens,key=>'_'+String.fromCharCode(65+classes.indexOf(key)%26)+(classes.indexOf(key)<26?'':Math.floor(classes.indexOf(key)/26)))
 .replace(/--[a-z-]+/g,name=>variables.includes(name.slice(2))?'--'+variables.indexOf(name.slice(2)).toString(36):name);
const bundle = await build({mangleProps:/^_(?:filters|view|sort|month|page|showEnded|personal|currentList|locale|translations|homeMode|historyMode|recent|events|error|loading|partial|updated|stale|offline|translationUnavailable)$/,plugins:[{name:'internal-classes',setup(ctx){
 ctx.onLoad({filter:/\.ts$/},async ({path})=>({contents:compact(await readFile(path,'utf8')),loader:'ts'}));
}}],entryPoints: ['src/main.ts'], outdir: 'dist/assets', entryNames: '[name]-[hash]', splitting:true,chunkNames:'[name]-[hash]', metafile: true, charset:'utf8', bundle: true, minify: true, target: 'es2022', format: 'esm' });
// Compress only generated modules. Keep all public names and browser APIs intact.
for(const file of Object.keys(bundle.metafile.outputs)){
 const result=await minify(await readFile(file,'utf8'),{module:true,compress:{passes:3}});
 if(!result.code)throw Error(file);
 await writeFile(file,result.code);
}
const js = '/' + Object.keys(bundle.metafile.outputs).find(file => file.includes('/main-') && file.endsWith('.js'))!.replace(/^dist\//, '');
// Preserve source order across responsive breakpoints and theme overrides.
const styles=['src/styles/tokens.css','public/style.css','src/explore.css',
 ...['planner','components','compare','navigation','home','events','controls','posters','detail','map'].map(name=>'src/styles/'+name+'.css')];
const rawCss=Buffer.concat(await Promise.all(styles.map(file=>readFile(file))));
const css=Buffer.from(compressCSS(compact(rawCss.toString())).css);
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
