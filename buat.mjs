// Membungkus semua sumber menjadi satu berkas: SIMULATOR.html. Jalankan: node buat.mjs
import { build } from 'esbuild'; import { readFileSync, writeFileSync, statSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import path from 'node:path'
const di = path.dirname(fileURLToPath(import.meta.url)), b = await build({ entryPoints: [path.join(di, 'src/main.js')], bundle: true, minify: true, format: 'iife', write: false, target: 'chrome110', logLevel: 'error', legalComments: 'none' })
const js = b.outputFiles[0].text.replaceAll('</script', '<\\/script'), keluar = path.join(di, 'SIMULATOR.html')
writeFileSync(keluar, readFileSync(path.join(di, 'src/index.html'), 'utf8').replace('<!--SKRIP-->', () => `<script>${js}</script>`).trimEnd() + `\n<!--\n${readFileSync(path.join(di, 'LISENSI-PUSTAKA.txt'), 'utf8')}-->\n`); console.log('SIMULATOR.html', (statSync(keluar).size / 1e6).toFixed(2), 'MB')
