// Сборка: dist/ — готовая папка, её отдают и Render, и Cloudflare.
//   dist/a/<ключ>.<отпечаток>.webp  — графика по одной картинке (исходники в art/base, art/c2, art/c3)
//   dist/js/phaser.<отпечаток>.js   — движок, меняется только при его обновлении
//   dist/js/game.<отпечаток>.js     — код игры
//   dist/index.html                 — разметка, стили и список картинок
// Имя зависит от содержимого, поэтому при выкладке меняются только правленые файлы, а у игроков остальное берётся из кэша.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const hash = (b) => createHash('sha256').update(b).digest('hex').slice(0, 10);
const files = new Set();
function put(dir, name, ext, body) {
  const f = `${dir}/${name}.${hash(body)}.${ext}`;
  mkdirSync(`dist/${dir}`, { recursive: true });
  if (!existsSync(`dist/${f}`)) writeFileSync(`dist/${f}`, body);
  files.add(f); return f;
}
const artOf = (dir) => Object.fromEntries((existsSync(`art/${dir}`) ? readdirSync(`art/${dir}`) : []).filter((f) => f.endsWith('.webp')).sort().map((f) => { const k = f.slice(0, -5); return [k, put('a', k, 'webp', readFileSync(`art/${dir}/${f}`))]; }));
const art = artOf('base'), camp = { 2: artOf('c2'), 3: artOf('c3') };

const engine = put('js', 'phaser', 'js', readFileSync('node_modules/phaser/dist/phaser.min.js'));
const asGlobal = { name: 'phaser-global', setup(b) { b.onResolve({ filter: /^phaser$/ }, () => ({ path: 'phaser', namespace: 'g' })); b.onLoad({ filter: /.*/, namespace: 'g' }, () => ({ contents: 'export default window.Phaser;' })); } };
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: !process.env.NOMIN, format: 'iife', write: false, target: 'es2020', legalComments: 'none', plugins: [asGlobal] });
const game = put('js', 'game', 'js', r.outputFiles[0].contents);

const html = readFileSync('index.template.html', 'utf8')
  .replace('<!--ART-->', () => `<link rel="preload" as="script" href="${engine}"><link rel="preload" as="script" href="${game}">\n<script>window.ASH_ART=${JSON.stringify(art)};window.ASH_CAMP=${JSON.stringify(camp)};</script>`)
  .replace('<!--CODE-->', () => `<script src="${engine}"></script>\n<script src="${game}"></script>`);
writeFileSync('dist/index.html', html);

// Файлы прошлой выложенной версии держим ещё один выпуск: у кого игра открыта, тот докачает своё.
let prev = []; try { prev = JSON.parse(execFileSync('git', ['show', 'HEAD:dist/files.json'], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 })); } catch (e) { /* первый выпуск */ }
const keep = new Set([...files, ...prev]);
for (const d of ['a', 'js']) for (const f of readdirSync(`dist/${d}`)) if (!keep.has(`${d}/${f}`)) rmSync(`dist/${d}/${f}`);
writeFileSync('dist/files.json', JSON.stringify([...files].sort()));

// правила кэша — одни для Cloudflare (читает сам) и для своего сервера (server/server.js)
writeFileSync('dist/_headers', `/a/*
  Cache-Control: public, max-age=31536000, immutable
/js/*
  Cache-Control: public, max-age=31536000, immutable
/img/*
  Cache-Control: public, max-age=3600, stale-while-revalidate=604800
/music/*
  Cache-Control: public, max-age=3600, stale-while-revalidate=604800
/sfx/*
  Cache-Control: public, max-age=3600, stale-while-revalidate=604800
`);
if (existsSync('dist/music')) writeFileSync('dist/music/index.json', JSON.stringify(readdirSync('dist/music').filter((f) => f.endsWith('.mp3')).map((f) => f.replace(/\.mp3$/, ''))));
console.log('ok', `страница ${(html.length / 1024).toFixed(0)} КБ, игра ${(r.outputFiles[0].contents.length / 1024).toFixed(0)} КБ, картинок ${Object.keys(art).length + Object.keys(camp[2]).length + Object.keys(camp[3]).length}`);
