// Bundles src/ + three.js + fonts into one self-contained dist/index.html (no network needed to play).
import { build } from 'esbuild';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); process.chdir(root);
const entry = process.argv[2] || 'src/main.js', out = process.argv[3] || 'dist/index.html';
const three = 'node_modules/three/build/three.module.min.js';
const r = await build({ entryPoints: [entry], bundle: true, write: false, format: 'iife', target: 'es2020', charset: 'utf8', alias: { three: path.join(root, three) }, legalComments: 'inline' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
let html = fs.readFileSync('src/index.html', 'utf8');
const css = fs.readFileSync('src/style.css', 'utf8').replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync('src/' + f).toString('base64')})`);
html = html.replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html);
console.log(out, (html.length / 1024).toFixed(0) + ' KB');
