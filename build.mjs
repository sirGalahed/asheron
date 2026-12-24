import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: !process.env.NOMIN, format: 'iife', write: false, target: 'es2020', legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
import { createHash } from 'node:crypto';
if (!existsSync('dist/art.js')) { mkdirSync('dist', { recursive: true }); writeFileSync('dist/art.js', 'window.ASH_ART = window.ASH_ART || {};\n'); }
// меню рисуется сразу: в страницу вшиты только его значки и значки навыков, а вся графика (art*.js) грузится следом
const artSrc = readFileSync('dist/art.js', 'utf8'), mini = {};
try { const all = JSON.parse(artSrc.slice(artSrc.indexOf('{'), artSrc.lastIndexOf('}') + 1)); for (const k of Object.keys(all)) if (k === 'ui_close' || k === 'ui_dice' || k.startsWith('ico_')) mini[k] = all[k]; } catch (e) { /* пустой арт */ }
const ver = {}; for (const f of ['art.js', 'art2.js', 'art3.js']) if (existsSync(`dist/${f}`)) ver[f] = createHash('sha1').update(readFileSync(`dist/${f}`)).digest('hex').slice(0, 10);
const html = readFileSync('index.template.html', 'utf8').replace('<script src="art.js"></script>', () => `<script>window.ASH_ART=${JSON.stringify(mini)};window.ASH_VER=${JSON.stringify(ver)};</script>`).replace('<script>/*BUNDLE*/</script>', () => `<script>${js}</script>`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
if (!existsSync('dist/art.js')) writeFileSync('dist/art.js', 'window.ASH_ART = window.ASH_ART || {};\n');
console.log('ok', (html.length / 1024).toFixed(0) + ' KB');

// список музыкальных файлов для клиента
import { readdirSync as _rd, writeFileSync as _wf, existsSync as _ex } from 'node:fs';
if (_ex('dist/music')) _wf('dist/music/index.json', JSON.stringify(_rd('dist/music').filter((f) => f.endsWith('.mp3')).map((f) => f.replace(/\.mp3$/, ''))));
