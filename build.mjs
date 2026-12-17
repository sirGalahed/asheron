import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('index.template.html', 'utf8').replace('<script>/*BUNDLE*/</script>', () => `<script>${js}</script>`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
if (!existsSync('dist/art.js')) writeFileSync('dist/art.js', 'window.ASH_ART = window.ASH_ART || {};\n');
console.log('ok', (html.length / 1024).toFixed(0) + ' KB');
