// Halaman, radio, keyboard, dan putaran utama. Fisika ada di dunia.js, gambar di tampilan.js, aturan di misi.js, PID dan log di bengkel.js.
import DRONE from '../drone.json' with { type: 'json' }
import ARENA1 from './arena1.json' with { type: 'json' }
import ARENA2 from './arena2.json' with { type: 'json' }
import { Dunia, DT, siap, PUNCAK, DASAR } from './dunia.js'
import { buku, acakArena, dariDenah, lapangan, TINGGI, WARNA_ISI } from './arena.js'
import { Tampilan, Suara } from './tampilan.js'
import { Misi, Latihan, Pencatat, LATIHAN, LAMA, PERJALANAN, jam, undi, lebihTinggi } from './misi.js'
import { Pembantu, arah, miring, jepit, putar } from './terbang.js'
import { Perekam } from './betaflight.js'
import { pasangBengkel } from './bengkel.js'
import { Pemetaan, Sambungan } from './sambungan.js'
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], koma = (v, n = 1) => v.toFixed(n).replace('.', ','), aman = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
/** Simpan berkas. Di halaman yang dihosting di claude.ai, unduhan biasa diblokir: berkas dititipkan ke claude.ai, yang tidak menerima akhiran .bbl. */
export const unduh = async (nama, isi, jenis = 'application/json') => {
  if (window.claude?.use) { const b = document.activeElement; try { await (await claude.use('downloads')).save({ filename: nama.replace(/\.bbl$/, '.txt'), data: new Blob([isi], { type: jenis }) }) } catch (e) { if (e?.code !== 'declined') b.textContent = 'Tidak bisa menyimpan dari link ini' } return }
  const a = Object.assign(document.createElement('a'), { download: nama, href: URL.createObjectURL(new Blob([isi], { type: jenis })) }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

// ---------------------------------------------------------------- setelan yang disimpan di laptop
const BAWAAN = { versi: 2, mode: 'bebas', arena: 'buku', benih: 1, kejutan: false, pesanan: null, isi: 100, kebal: false, mutu: 'otomatis', tunda: 0, suara: 50, osd: true, stik: true, buzzer: true, radio: {}, drone: {}, denah: {}, catatan: {} }
let atur = { ...structuredClone(BAWAAN) }; try { const s = JSON.parse(localStorage.getItem('safmc-simulator') ?? '{}'); if (!s.versi) for (const [k, v] of [['angle_limit', 60], ['angle_feedforward', 50]]) if (s.drone?.fc?.[k] === v) delete s.drone.fc[k]; Object.assign(atur, s, { versi: 2 }) } catch { }          // versi 1 bisa menyimpan salinan setelan tim yang lama (60 dan 50); sejak versi 2 hanya bedanya yang disimpan
const simpan = () => { try { localStorage.setItem('safmc-simulator', JSON.stringify(atur)) } catch { } }
const gabung = (a, b) => { for (const k in b) a[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] ? gabung(a[k], b[k]) : b[k]; return a }
/** Bagian a yang berbeda dari b. Setelan drone disimpan begini, supaya angka bawaan yang baru tidak tertutup salinan lama. */
const beda = (a, b) => Object.fromEntries(Object.entries(a).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(b?.[k])).map(([k, v]) => [k, v && typeof v === 'object' && !Array.isArray(v) ? beda(v, b?.[k]) : v]))
if (window.PICKUP) { const { lensa, tunduk, tinggi } = window.PICKUP; Object.assign(DRONE.kamera, { lensa, tunduk }); DRONE.kamera.posisi[2] = tinggi + DASAR }          // disambung ke program pickup: kameranya disamakan dengan config.json di sana
let cfg = gabung(structuredClone(DRONE), atur.drone)

// ---------------------------------------------------------------- radio
const FUNGSI = [['roll', 'Roll', 'Dorong stik kanan ke KANAN penuh, lalu lepas'], ['pitch', 'Pitch', 'Dorong stik kanan ke DEPAN penuh, lalu lepas'], ['gas', 'Gas', 'Naikkan stik gas ke ATAS penuh, lalu turunkan'], ['yaw', 'Yaw', 'Dorong stik kiri ke KANAN penuh, lalu lepas'], ['arm', 'Arm', 'Pindahkan saklar arm ke posisi MENYALA'], ['maju', 'Roda maju', 'Gerakkan kendali roda ke arah MAJU'], ['belok', 'Roda belok', 'Gerakkan kendali roda ke arah KANAN'], ['kiri', 'Magnet kiri', 'Pindahkan saklar magnet kiri ke posisi LEPAS'], ['kanan', 'Magnet kanan', 'Pindahkan saklar magnet kanan ke posisi LEPAS']]
/** Fungsi tambahan untuk saklar yang tersisa: berjalan sekali setiap saklarnya dinyalakan, sama dengan tombol keyboard C, R, B, dan Esc. */
const SAKLAR = [['kamera', 'Ganti kamera'], ['ulang', 'Ulang dari awal'], ['baterai', 'Ganti baterai di pantry'], ['jeda', 'Jeda, lanjut']]
const NAMA_FUNGSI = Object.fromEntries([...FUNGSI, ...SAKLAR]), DIAM = { gas: -1, arm: -1, kiri: -1, kanan: -1 }          // DIAM: nilai fungsi yang tidak punya kanal. Lainnya 0
const kanalUntuk = n => ({ roll: 1, pitch: 2, gas: 3, yaw: 4, arm: cfg.fc.arm[0], maju: cfg.fc.servo[0][3], belok: cfg.fc.servo[1][3], kiri: cfg.fc.servo[2][3], kanan: cfg.fc.servo[3][3] })[n]
/** Peta radio: fungsi -> { a: sumbu } atau { b: tombol }, s: arah. null = tidak punya kanal. */
const petaBawaan = () => Object.fromEntries(FUNGSI.map(([n]) => { const c = kanalUntuk(n); return [n, { ...(c <= 8 ? { a: c - 1 } : { b: c - 9 }), s: 1 }] }))          // USB joystick EdgeTX: CH1-8 menjadi sumbu, CH9 ke atas menjadi tombol
const bolehRadio = (() => { try { navigator.getGamepads(); return true } catch { return false } })()          // halaman yang ditanam di halaman lain bisa dilarang membaca radio
const pad = () => bolehRadio ? [...navigator.getGamepads()].find(g => g?.connected && g.axes.length >= 4) : undefined, peta = g => ({ ...petaBawaan(), ...atur.radio[g?.id] })
const baca = (g, p, n) => !p ? DIAM[n] ?? 0 : p.a != null ? (g.axes[p.a] ?? 0) * p.s : (g.buttons[p.b]?.value > .5 ? 1 : -1) * p.s
const sumber = q => q ? q.a != null ? 'a' + q.a : 'b' + q.b : '', namaKanal = v => 'CH' + (+v.slice(1) + (v[0] === 'a' ? 1 : 9))
const pulsa = v => 1500 + 512 * jepit(v, -1, 1)

// ---------------------------------------------------------------- keyboard: diterbangkan lewat pembantu, supaya bisa dipakai tanpa radio
const TOMBOL = [['Spasi', 'arm, tekan lagi untuk mati'], ['W S', 'naik, turun'], ['A D', 'putar kiri, kanan'], ['Panah', 'maju, mundur, geser. Ketuk untuk bergeser sedikit'], ['I K J L', 'roda maju, mundur, belok. Di lantai motor ikut mati'], ['Q E', 'lepas atau tahan magnet kiri, kanan']], UMUM = [['C', 'ganti kamera'], ['R', 'ulang dari awal'], ['B', 'ganti baterai di pantry'], ['Esc', 'jeda']]
const tekan = new Set(), kb = { arm: false, z: 0, kiri: false, kanan: false, bantu: null, h: 0 }, ada = (...k) => k.some(c => tekan.has(c)) ? 1 : 0
/** Tiap tombol sama dengan stik penuh. Yang dibantu: mengerem saat tombol dilepas, menahan tinggi, dan berhenti naik 10 cm di bawah tinggi dinding. */
function stikKeyboard(dt) {
  const { k, dilantai } = dunia, ch = Array(16).fill(1500), naik = ada('KeyW') - ada('KeyS'); kb.h = arah(k.q); ch[2] = 1000; kb.bantu ??= new Pembantu(cfg.fc)
  if (kb.arm && dunia.D.fc.arm) {
    if (dilantai && naik <= 0) { kb.terbang = false; Object.assign(kb.bantu, { i: -.12, ig: [0, 0], z: null, jempol: null }) } else if (naik > 0) kb.terbang = true
    if (kb.terbang) kb.bantu.tombol(dt, k, { maju: ada('ArrowUp') - ada('ArrowDown'), kiri: ada('ArrowLeft') - ada('ArrowRight'), naik, putar: ada('KeyA') - ada('KeyD'), sisa: TINGGI - .1 - PUNCAK - k.o[2], dasar: k.o[2] + DASAR }).forEach((v, i) => ch[i] = v)
  }
  if (kb.arm && dilantai && !kb.terbang && (ada('KeyI', 'KeyK', 'KeyJ', 'KeyL') || sambung?.aktif)) { kb.arm = false; kini.pesan.unshift({ w: performance.now(), jenis: 'info', teks: 'Motor dimatikan supaya roda tidak selip' }) }          // pilot aslinya juga mematikan motor sebelum menggelinding
  return isiKanal(ch, { arm: kb.arm ? 1 : -1, maju: ada('KeyI') - ada('KeyK'), belok: ada('KeyL') - ada('KeyJ'), kiri: kb.kiri ? 1 : -1, kanan: kb.kanan ? 1 : -1 })
}
function isiKanal(ch, v) { let { maju, belok } = v; if (!cfg.roda.campur) [maju, belok] = [jepit(maju + belok, -1, 1), jepit(maju - belok, -1, 1)]; const s = cfg.fc.servo; ch[cfg.fc.arm[0] - 1] = pulsa(v.arm); ch[s[0][3] - 1] = pulsa(maju); ch[s[1][3] - 1] = pulsa(belok); ch[s[2][3] - 1] = pulsa(v.kiri); ch[s[3][3] - 1] = pulsa(v.kanan); return ch }
function stikRadio(g) { const p = peta(g), ch = Array(16).fill(1500); FUNGSI.forEach(([n]) => ch[kanalUntuk(n) - 1] = pulsa(baca(g, p[n], n))); return ch }
/** Saklar dengan fungsi tambahan. Yang sudah menyala saat pertama terbaca tidak dihitung, jadi penerbangan tidak terulang sendiri. */
let saklarLalu = {}
function saklarRadio(g) { if (!g || kb.paksa) { saklarLalu = {}; return } const p = peta(g); for (const [n] of SAKLAR) { const nyala = p[n] ? baca(g, p[n], n) > .3 : undefined, baru = nyala && saklarLalu[n] === false; saklarLalu[n] = nyala; if (baru && kini.terbang && (n === 'jeda' || !kini.jeda)) AKSI[n]() } }

// ---------------------------------------------------------------- memulai penerbangan
let dunia, tampil, wasit, kini = { terbang: false, jeda: false, kamera: 'fpv', selesai: false, lalu: 0, sisa: 0, hud: 0, lambat: 0 }, ch = Array(16).fill(1500), rekam = null, rekamLalu = null
const suara = new Suara(), sambung = window.PICKUP ? new Sambungan(() => dunia, (jenis, teks) => kini.pesan.unshift({ w: performance.now(), jenis, teks })) : null
const siar = sambung ?? (window.PETA ? new Pemetaan() : null); if (sambung) UMUM.unshift(['1 … 9', 'ambil payload di kotak nomor itu'], ['Enter', 'ambil yang disarankan'], ['X', 'batalkan pickup. Tombol roda juga membatalkannya'])
// Kejutan: labirin dan drop baru setiap terbang, dan tidak ada yang membocorkannya sebelum penerbangan selesai. Di menu yang terlihat hanya lapangan latihan.
const bisaKejutan = m => { const L = LATIHAN.find(l => l.id === m); return !L || !!L.kejutan }, kunci = m => atur.kejutan && bisaKejutan(m) ? m + '-kejutan' : m, rahasia = () => kunci(atur.mode) !== atur.mode
/** ulangi: nomor labirin kejutan yang sudah dibuka petanya, untuk diterbangi lagi. */
const buatKejutan = ulangi => { const n = ulangi ?? 1 + Math.floor(Math.random() * 9999), A = LATIHAN.find(l => l.id === atur.mode)?.arena === 'lapangan' ? lapangan('beanbag', n) : acakArena(n); return Object.assign(A, { nama: 'Kejutan no. ' + n, rahasia: ulangi == null }) }
const buatArena = () => { const m = atur.mode, L = LATIHAN.find(l => l.id === m), a = L?.arena === 'lapangan' ? 'lapangan' : atur.arena === 'lapangan' && m === 'misi' ? 'buku' : atur.arena; try { return a === 'lapangan' ? lapangan(L?.jenis) : a === 'arena1' ? dariDenah(ARENA1, 'Arena 1, 2026') : a === 'arena2' ? dariDenah(ARENA2, 'Arena 2, 2026') : a === 'acak' ? acakArena(atur.benih) : atur.denah[a] ? dariDenah(atur.denah[a], a) : buku() } catch { return buku() } }
/** Pesanan meja: 'awal' = diberi tahu sebelum terbang, 'lihat' = dibaca sendiri dari warna meja. Sebelum dipilih, mengikuti mode kejutan. */
const pesanan = () => atur.pesanan ?? (rahasia() ? 'lihat' : 'awal')
function siapkan(terbang = false, ulangi) {
  sambung?.batal(); dunia?.tutup(); const L = LATIHAN.find(l => l.id === atur.mode); dunia = new Dunia(cfg, !rahasia() ? buatArena() : terbang ? buatKejutan(ulangi) : lapangan(), { benih: 1 + Math.floor(Math.random() * 1e6), isi: L?.isi ?? atur.isi / 100, kebal: atur.kebal })
  const undian = Math.floor(Math.random() * 1e6), misi = terbang && atur.mode === 'misi'; if (terbang && !misi && !dunia.arena.drop.some(k => k.minta)) undi(dunia.arena, undian)          // di menu mejanya polos: pesanannya memang belum diundi
  wasit = L ? new Latihan(dunia, L.id) : misi ? new Misi(dunia, { benih: undian, umumkan: pesanan() === 'awal' }) : null; tampil.bangun(dunia); tampil.halus = null; kini.selesai = false; kini.sisa = 0; kini.jatuh = 0; kb.arm = kb.kiri = kb.kanan = kb.terbang = false; kb.bantu = null; ch = Array(16).fill(1500); ch[2] = ch[4] = 1000; kini.catat = wasit ? null : new Pencatat(dunia); kini.lepas = []; kini.jejak = []; if (rekam?.ada) rekamLalu = rekam; rekam = new Perekam(dunia)
}
function mulai(ulangi) { Object.assign(cekFps, { n: 0, t: 0, buruk: 0 }); suara.mulai(); siapkan(true, ulangi); kini.terbang = true; kini.kamera = 'fpv'; kini.gambarJeda = null; kini.pesan = []; document.body.className = 'terbang'; tutupKotak(); if (wasit instanceof Misi) arahan() }
/** Satu meja: nomornya dan isi yang diminta, sewarna mejanya di arena. */
const ISI = { bola: '●', kubus: '■' }, isiMeja = (j, teks = `${ISI[j]} ${j}`) => `<i class="${WARNA_ISI[j]}">${teks}</i>`
const kartuMeja = M => `<div class="meja">${M.map((e, i) => `<span class="${e.isi ? 'penuh' : ''}"><b>${i + 1}</b>${e.isi ? `<i class="sudah">✓ ${e.minta}</i>` : e.tahu ? isiMeja(e.minta) : '<i>?</i>'}</span>`).join('')}</div>`
/** Arahan sebelum misi: apa saja yang diambil dan ke meja mana, atau pesan bahwa pilot harus melihatnya sendiri dulu. Jam misi baru berjalan sesudah ditutup. */
function arahan() {
  const M = wasit.meja, bahan = '<p>Mulailah dari beanbag di pantry: 6 hijau ke kotak hijau besar, 6 merah ke kotak merah besar.</p>', baris = (j, zona, bahan) => { const n = M.filter(e => e.minta === j).length; return `<tr><td>${isiMeja(j)}</td><td>${n} buah, dari area ${zona}</td><td>perlu ${n} beanbag ${bahan} masuk dulu</td></tr>` }; kini.jeda = true
  bukaKotak(`<h2>Misi drop</h2>${!M.length ? `<p>Arena rekaman ini hanya punya beanbag, jadi meja saji tidak dipakai.</p>${bahan}` : M[0].tahu ? `<p>Isi keenam meja saji di ujung labirin, satu payload untuk tiap meja. Warna mejanya sama dengan di sini.</p>${kartuMeja(M)}${bahan}<table>${baris('bola', 'es krim', 'hijau')}${baris('kubus', 'oven', 'merah')}</table>` : `<p>Pesanan meja belum diketahui. Terbanglah dulu ke meja saji di ujung labirin dan lihat warnanya. Tiap meja minta satu payload.</p><table><tr><td>${isiMeja('bola', '● merah')}</td><td>bola</td></tr><tr><td>${isiMeja('kubus', '■ hijau')}</td><td>kubus</td></tr></table><p>Meja yang sudah terlihat kamera tercatat di kiri atas layar.</p>${bahan}`}<button class="tombol utama" data-aksi="lanjut">Mulai</button><p class="kecil">Waktunya 15 menit, paling banyak ${PERJALANAN} kali keluar pantry, dan drone tidak boleh lebih tinggi dari dinding.${M.length ? ' Misi berakhir begitu keenam meja terisi, jadi masukkan sisa beanbag sebelum meja terakhir.' : ''}</p>`)
}
function keMenu() { kini.terbang = false; suara.diam(); tutupKotak(); siapkan(); buka(hal) }
const bukaKotak = isi => { $('#kotakIsi').innerHTML = isi; $('#kotak').classList.add('buka'); document.body.style.cursor = 'default'; $('#kotakIsi button')?.focus({ preventScroll: true }) }, tutupKotak = () => { $('#kotak').classList.remove('buka'); document.body.style.cursor = ''; kini.jeda = false }
function jeda() { if (!kini.terbang || kini.jeda) return; kini.jeda = true; suara.diam(); const M = wasit instanceof Misi; bukaKotak(`<h2>Jeda</h2>${wasit?.L ? `<p>${wasit.petunjuk}</p>` : ''}<dl class="tuts">${daftarTombol()}</dl><div class="baris"><button class="tombol utama" data-aksi="lanjut">Lanjut</button>${dunia.arena.rahasia ? '<button class="tombol" data-aksi="buka">Selesai, buka peta</button>' : `<button class="tombol" data-aksi="ulang">${rahasia() ? 'Kejutan baru' : 'Ulang dari awal'}</button>`}${rekam.ada ? '<button class="tombol" data-aksi="log">Simpan log penerbangan</button>' : ''}<button class="tombol" data-aksi="menu">Ke menu</button></div>${M ? '<p class="kecil">Di lomba asli waktu tidak bisa dijeda.</p>' : ''}`) }
const daftarTombol = () => [...(pad() ? [] : TOMBOL), ...UMUM].map(([k, a]) => `<dt>${k.split(' ').map(t => `<kbd>${t}</kbd>`).join(' ')}</dt><dd>${a}</dd>`).join('')
/** Denah untuk sesudah terbang: dinding, zona, pesanan meja, dan jalur yang dilewati. */
function denah() {
  const A = dunia.arena, [x0, y0, x1, y1] = A.batas, W = { hijau: 'var(--hijau)', merah: 'var(--merah)', saji: '#fff' }, M = wasit instanceof Misi, ruas = (S, g) => `<path d="${S.map(([a, b, c, d]) => `M${a} ${-b}L${c} ${-d}`).join('')}" ${g}/>`, [lx, ly, mx, my] = A.launchpad, minta = A.drop.filter(k => k.minta).sort((a, b) => a.no - b.no)
  return `<svg viewBox="${x0 - .3} ${-y1 - .3} ${x1 - x0 + .6} ${y1 - y0 + .6}" role="img" aria-label="Denah dan jalur terbang">${ruas(A.jaring, 'stroke="#98958a" stroke-width=".07" stroke-dasharray=".3 .2"')}<rect x="${lx}" y="${-my}" width="${mx - lx}" height="${my - ly}" fill="none" stroke="#f0c419" stroke-width=".14"/>${A.pickup.map(z => `<circle cx="${z.x}" cy="${-z.y}" r=".75" fill="none" stroke="#5f5d57" stroke-width=".08"/>`).join('')}${A.drop.map(k => `<rect x="${k.x - k.s / 2}" y="${-k.y - k.s / 2}" width="${k.s}" height="${k.s}" fill="${W[WARNA_ISI[k.minta] ?? k.terima]}" stroke="#151515" stroke-width=".05"/>${k.no ? `<text x="${k.x}" y="${.2 - k.y}" font-size=".56" text-anchor="middle" fill="#fff" stroke="#151515" stroke-width=".12" paint-order="stroke">${k.no}</text>` : ''}`).join('')}${ruas(A.dinding, 'stroke="#151515" stroke-width=".16"')}<polyline points="${kini.jejak.map(([x, y]) => `${x.toFixed(2)},${(-y).toFixed(2)}`).join(' ')}" fill="none" stroke="#1c6fd6" stroke-width=".12"/></svg><p class="kecil">${A.nama}. Garis biru jalur drone, lingkaran tempat mengambil payload, kotak bernomor meja saji${minta.length ? ', merah untuk bola dan hijau untuk kubus' : ''}.${M && minta.length ? ` Pesanan meja: ${minta.map(k => `${k.no} ${k.minta}`).join(', ')}.` : ''}</p>`
}
const lagi = () => `<button class="tombol utama" data-aksi="ulang">${rahasia() ? 'Kejutan baru' : 'Ulangi'}</button>${rahasia() && dunia.arena.id !== 'lapangan' ? '<button class="tombol" data-aksi="sama">Ulangi labirin ini</button>' : ''}${rekam.ada ? '<button class="tombol" data-aksi="log">Simpan log penerbangan</button>' : ''}<button class="tombol" data-aksi="menu">Ke menu</button>`
/** Pilot berhenti sendiri di mode kejutan: penerbangannya ditutup dulu, baru petanya dibuka. */
function bukaPeta() { if (wasit instanceof Misi) { wasit.akhiri('Misi dihentikan'); return selesai(wasit.selesai) } kini.selesai = true; bukaKotak(`<h2>Peta kejutan</h2>${denah()}<div class="baris">${lagi()}</div>`) }
function selesai(h) {
  kini.selesai = true; kini.jeda = true; suara.diam(); const C = atur.catatan[atur.mode + (dunia.arena.rahasia ? '-kejutan' : '')] ??= [], M = wasit instanceof Misi, nilai = M ? h.poin : h.nilai, lama = C.length ? Math.max(...C.map(c => c.nilai)) : null; C.push({ waktu: new Date().toISOString(), nilai, rincian: M ? `${h.meja} meja, ${h.pelanggaran} pelanggaran, pesanan ${wasit.umumkan ? 'diberi tahu' : 'dilihat sendiri'}` : h.rincian, arena: dunia.arena.nama }); if (C.length > 200) C.shift(); simpan(); gambarMode()
  bukaKotak(`<div class="dua"><div><h2>${M ? h.sebab : wasit.L.nama}</h2><p class="angka">${nilai}${M ? ' poin' : '<span style="font-size:24px"> dari 100</span>'}</p><p>${lama == null ? 'Catatan pertama.' : nilai > lama ? `Rekor baru. Sebelumnya ${lama}.` : `Terbaik sejauh ini ${lama}.`}</p>${M ? `<table><tr><td>Beanbag masuk</td><td>${h.hijau} hijau, ${h.merah} merah</td></tr>${wasit.meja.length ? `<tr><td>Meja saji lengkap</td><td>${h.meja} dari ${wasit.meja.length}</td></tr>` : ''}<tr><td>Perjalanan keluar pantry</td><td>${h.perjalanan} dari ${PERJALANAN}</td></tr><tr><td>Poin terakhir pada</td><td>${jam(h.poinAkhir)}</td></tr><tr><td>Pelanggaran</td><td>${h.pelanggaran}</td></tr></table>${wasit.pesan.filter(p => p.jenis !== 'info').length ? `<details><summary>Catatan wasit</summary><table>${wasit.pesan.map(p => `<tr><td>${jam(p.t)}</td><td>${aman(p.teks)}</td></tr>`).join('')}</table></details>` : ''}` : `<p>${aman(h.rincian)}</p>`}</div>${rahasia() ? `<div>${denah()}</div>` : ''}</div><div class="baris">${lagi()}</div>`)
}
$('#kotak').addEventListener('click', e => { const a = e.target.dataset.aksi; if (a === 'lanjut') { tutupKotak(); suara.mulai() } if (a === 'ulang') mulai(); if (a === 'sama') mulai(dunia.arena.benih); if (a === 'buka') bukaPeta(); if (a === 'menu') keMenu(); if (a === 'log') { const { nama, isi } = rekam.berkas(); unduh(nama, isi, 'application/octet-stream') } })

// ---------------------------------------------------------------- putaran utama
let mutuOto = 'sedang', fps = 60, cekFps = { n: 0, t: 0, buruk: 0 }
const mutuPakai = () => atur.mutu === 'otomatis' ? mutuOto : atur.mutu
function bingkai(t) {
  requestAnimationFrame(bingkai); const dt = Math.min(.25, (t - kini.lalu) / 1000); kini.lalu = t; if (!dunia || document.hidden) return; const g = pad(); saklarRadio(g)
  if (kini.terbang && !kini.jeda) {
    kini.sisa += dt; let n = Math.floor(kini.sisa / DT); kini.sisa -= n * DT; if (n > 60) { kini.lambat = Math.min(1, kini.lambat + .1); n = 60 } else kini.lambat = Math.max(0, kini.lambat - .02)      // laptop tertinggal: waktu melambat, bukan meloncat
    const radio = g && !kb.paksa && stikRadio(g); for (let i = 0; i < n; i++) { ch = radio ? [...radio] : stikKeyboard(DT); langkah() }
  } else if (!kini.terbang) { tampil.orbit.a += dt * .12 }
  const lihat = kini.terbang ? { mode: kini.kamera, tunda: atur.tunda, sasaran: dunia.arena.rahasia ? null : wasit?.kini?.tuju } : { mode: hal === 'terbang' && atur.lihatAtas && !rahasia() ? 'atas' : 'luar' }
  if (siar && kini.terbang && !kini.jeda) siar.gambar(tampil, dunia, dt, lihat); else if (!(kini.terbang && kini.jeda && kini.gambarJeda === kini.kamera)) tampil.gambar(dunia, dt, lihat); kini.gambarJeda = kini.jeda ? kini.kamera : null
  if (kini.terbang && !kini.jeda) { const D = dunia.D, sel = D.bat.V / cfg.baterai.sel * 100, w = t / 1000, bip = atur.buzzer && D.fc.arm && (sel < cfg.fc.vbat_min_cell_voltage ? w % .25 < .12 : sel < cfg.fc.vbat_warning_cell_voltage && w % 1 < .12); suara.keras = atur.suara / 100; suara.langkah(D.w, D.T.reduce((a, b) => a + b), D.kacau, bip) }
  if (t - kini.hud > 100) { kini.hud = t; kini.terbang ? gambarHud(g) : hal === 'radio' ? gambarRadio(g) : hal === 'terbang' && gambarStatus(g) } if (kini.terbang && atur.stik) gambarStik()
  // --- mutu gambar menyesuaikan laptop
  cekFps.n++; cekFps.t += dt; if (cekFps.t > 1.5) { fps = cekFps.n / cekFps.t; if (atur.mutu === 'otomatis' && kini.terbang && !kini.jeda) { cekFps.buruk = fps < 50 ? cekFps.buruk + 1 : 0; if (cekFps.buruk >= 2 && mutuOto !== 'rendah') { mutuOto = 'rendah'; tampil.pasangMutu('rendah'); cekFps.buruk = 0 } } cekFps.n = cekFps.t = 0 }
}
function langkah() {
  sambung?.roda(ch, dunia.D.fc.arm); dunia.langkah(ch); kini.no = (kini.no ?? 0) + 1; rekam.langkah(ch); if (kini.no % 10) return; if (kini.no % 250 === 0) kini.jejak.push(dunia.k.o)
  if (wasit) { wasit.langkah(.01); const h = wasit.selesai ?? wasit.hasil; if (h && !kini.selesai) { kini.selesai = true; setTimeout(() => kini.terbang && selesai(h), 900) } } else kini.catat.langkah(.01, (apa, m, i) => { if (apa === 'diam' && i.s.dariUdara) kini.pesan.unshift({ w: performance.now(), jenis: i.kotak ? 'poin' : 'meleset', teks: i.kotak ? 'Payload masuk kotak' : 'Payload jatuh di luar kotak' }) })
  for (const m of dunia.dekat) { if (m.sisi !== null && m.sisiLalu == null) suara.bunyi(3200, .07, .5, 3); m.sisiLalu = m.sisi }
  const v = Math.hypot(...dunia.k.v), kena = dunia.sentuhLain || (dunia.sentuhBadan ? 'lantai' : ''); if (kena && !kini.kena && v > .3) suara.bunyi(220, .25, Math.min(1, v * .6), .7); kini.kena = kena; const rusak = dunia.D.utuh.filter(u => u < 1).length; if (rusak > (kini.rusak ?? 0)) suara.bunyi(1400, .3, .9, .6); kini.rusak = rusak
}

// ---------------------------------------------------------------- tulisan di atas gambar
const NAMA_KAMERA = { fpv: 'FPV', luar: 'Luar', atas: 'Atas' }
function gambarHud(g) {
  const D = dunia.D, M = wasit instanceof Misi, bat = D.bat, sel = bat.V / cfg.baterai.sel, kelas = sel * 100 < cfg.fc.vbat_min_cell_voltage ? 'buruk' : sel * 100 < cfg.fc.vbat_warning_cell_voltage ? 'awas' : ''
  $('#bawahKiri').innerHTML = atur.osd ? `<div class="besar ${kelas}">${koma(bat.V)} V</div><div class="${kelas}">${koma(sel, 2)} V per sel</div><div>${koma(bat.I, 0)} A, ${bat.mah.toFixed(0)} mAh</div>` : ''
  if (M) { const m = wasit; $('#atasKiri').innerHTML = `<div class="besar">${jam(Math.max(0, LAMA - m.t))}</div><div>${m.poin} poin, perjalanan ${m.perjalanan} dari ${PERJALANAN}</div>${kartuMeja(m.meja)}` }
  else if (wasit) $('#atasKiri').innerHTML = `<div class="besar">${wasit.L.nama}</div><div>${wasit.mulai ? koma(wasit.u.t) + ' detik' : ''}</div><div id="maju"><i style="width:${100 * jepit(wasit.kini.maju ?? 0, 0, 1)}%"></i></div>`; else $('#atasKiri').innerHTML = `<div class="besar">Latihan bebas</div><div>${dunia.arena.rahasia ? 'Arena kejutan' : dunia.arena.nama}</div>`
  $('#atasKanan').innerHTML = `Kamera ${NAMA_KAMERA[kini.kamera]}<br>${fps.toFixed(0)} gambar per detik${kini.lambat > .3 ? '<br><b>Laptop tertinggal, waktu berjalan lebih pelan</b>' : ''}${sambung ? `<br>Program pickup ${sambung.d.fps} gambar per detik` : ''}`
  const P = [], jatuh = !D.fc.arm && D.fc.alasan === '' ? null : D.fc.alasan; if (D.utuh.some(u => u < 1)) P.push(['langgar', `Baling-baling patah. ${M ? 'Tunggu, wasit sedang mencatat.' : '<kbd style="color:#000">R</kbd> untuk mengulang.'}`]); else if (jatuh) P.push(['langgar', `Tidak bisa arm: ${jatuh}`]); else if (!D.fc.arm) P.push(['', wasit?.kini?.roda ? g ? 'Motor mati. Jalan dengan kendali roda di radio' : 'Motor mati. Roda: I maju, K mundur, J dan L belok' : g ? 'Turunkan gas, lalu nyalakan saklar arm' : 'Tekan spasi untuk arm, lalu tahan W untuk naik']); else if (dunia.dilantai && [0, 1].some(i => Math.abs(dunia.servo(ch, i) - 1500) > 40)) P.push(['langgar', 'Motor masih menyala, jadi roda selip. Matikan arm dulu, baru jalan.'])
  const atas = lebihTinggi(dunia); if (atas > -.15) P.push(atas > 0 ? ['langgar', 'Lebih tinggi dari dinding. Turun!'] : ['meleset', 'Hampir setinggi dinding'])
  const kabar = siar?.kabar ?? []; if (wasit?.kini && !wasit.hasil && !kabar.length) P.push(['', aman(wasit.mulai ? wasit.kini.teks : wasit.petunjuk)]); if (M) for (const p of m5(wasit)) P.push([p.jenis, aman(p.teks)]); for (const [k, t] of kabar) P.push([k, aman(t)]); for (const p of kini.pesan.filter(p => performance.now() - p.w < 3500).slice(0, 2)) P.push([p.jenis, aman(p.teks)])
  const h = kini.jeda ? '' : P.map(([k, t]) => `<p class="${k}">${t}</p>`).join(''); if (h !== kini.tengah) $('#tengah').innerHTML = kini.tengah = h; $('#stik').hidden = !atur.stik
}
const m5 = m => m.pesan.filter(p => m.t - p.t < 5).slice(0, 3)
function gambarStik() { const c = $('#stik').getContext('2d'); c.clearRect(0, 0, 300, 130); const f = i => jepit((ch[i] - 1500) / 512, -1, 1), kotak = (x, a, b) => { c.strokeStyle = 'rgba(255,255,255,.75)'; c.fillStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.fillRect(x, 5, 120, 120); c.strokeRect(x, 5, 120, 120); c.beginPath(); c.moveTo(x + 60, 5); c.lineTo(x + 60, 125); c.moveTo(x, 65); c.lineTo(x + 120, 65); c.strokeStyle = 'rgba(255,255,255,.25)'; c.stroke(); c.fillStyle = '#f0c419'; c.beginPath(); c.arc(x + 60 + 55 * a, 65 - 55 * b, 8, 0, 7); c.fill() }; kotak(5, f(3), f(2)); kotak(175, f(0), f(1)); const s = cfg.fc.servo; c.fillStyle = '#fff'; c.font = '13px sans-serif'; c.textAlign = 'center'; for (const [i, y] of [[2, 40], [3, 90]]) { c.fillStyle = ch[s[i][3] - 1] > 1500 ? '#ff5a5f' : '#58d98a'; c.fillRect(136, y - 15, 28, 22); c.fillStyle = '#000'; c.fillText(i === 2 ? 'Ki' : 'Ka', 150, y + 1) } }

// ---------------------------------------------------------------- menu
let hal = 'terbang'
function buka(h) { hal = h; document.body.className = 'menu' + (['pid', 'log'].includes(h) ? ' luas' : ''); $$('[data-isi]').forEach(s => s.hidden = s.dataset.isi !== h); $$('nav button').forEach(b => b.dataset.hal === h ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); $('main').scrollTop = 0; $('footer').hidden = ['pid', 'log'].includes(h); if (h === 'layar') gambarLayar(); if (h === 'radio') gambarRadio(pad()); if (h === 'drone') gambarDrone(); bengkel?.buka(h) }
$$('nav button').forEach(b => b.onclick = () => buka(b.dataset.hal))
const PESANAN = [['awal', 'Diberi tahu di awal', 'Daftar yang harus diambil dan mejanya muncul sebelum terbang, seperti di lomba.'], ['lihat', 'Lihat dulu di ujung labirin', 'Pilot harus terbang ke meja saji dan membaca warnanya, baru tahu apa yang harus diambil.']]
function gambarMode() {
  const terbaik = m => { const C = atur.catatan[kunci(m)]; return C?.length ? `terbaik ${Math.max(...C.map(c => c.nilai))}` : '' }, D = [['bebas', 'Latihan bebas', 'Tanpa wasit dan tanpa batas waktu.'], ['misi', 'Misi 15 menit', 'Aturan buku 2027 lengkap dengan wasit dan poin.'], ...LATIHAN.map(l => [l.id, l.nama, ''])]
  const baris = (nama, id, n, k, ya, nilai = '') => `<label class="pilih"><input type="radio" name="${nama}" value="${id}" ${ya ? 'checked' : ''}><span><b>${n}</b>${k ? `<br><span class="kecil">${k}</span>` : ''}</span>${nilai}</label>`
  $('#daftarMode').innerHTML = D.map(([id, n, k]) => baris('mode', id, n, k, id === atur.mode, `<span class="nilai">${terbaik(id)}</span>`) + (id === 'misi' && atur.mode === id ? `<div id="pilihPesanan" role="radiogroup" aria-label="Pesanan meja saji">${PESANAN.map(([v, n, k]) => baris('pesanan', v, n, k, v === pesanan())).join('')}</div>` : '')).join('')
}
function gambarArena() { const L = LATIHAN.find(l => l.id === atur.mode), R = rahasia(), kecil = L?.arena === 'lapangan'; $('#pilihArena').hidden = kecil && !L.kejutan; $('#barisKejutan').hidden = !bisaKejutan(atur.mode); $('#arenaBiasa').hidden = R || kecil; $('#arena').innerHTML = [['buku', 'Buku aturan 2027'], ['acak', `Acak, nomor ${atur.benih}`], ['arena1', 'Arena 1, dari rekaman 2026'], ['arena2', 'Arena 2, dari rekaman 2026'], ...(atur.mode === 'misi' ? [] : [['lapangan', 'Lapangan latihan kecil']]), ...Object.keys(atur.denah).map(n => [n, n])].map(([v, n]) => `<option value="${aman(v)}" ${v === atur.arena ? 'selected' : ''}>${aman(n)}</option>`).join(''); $('#acakLagi').hidden = atur.arena !== 'acak'; $('#isi').disabled = !!L?.isi; $('#isi').value = L?.isi ? L.isi * 100 : atur.isi; $('#isiAngka').textContent = `${L?.isi ? koma(L.isi * 100) : atur.isi}%`; const s = (L?.isi ?? atur.isi / 100); $('#isiArti').textContent = L?.isi ? 'Latihan ini memang mulai dengan baterai hampir habis.' : s < .12 ? 'Hampir habis: tenaga jauh berkurang.' : s < .3 ? 'Mulai lemah: gas harus lebih tinggi.' : 'Terbang sampai sekitar 20 menit dari penuh.' }
const AWAS_RF = '<br><b>Cabut baterai drone asli.</b> <span class="kecil">Radio tetap memancar, jadi saklar arm di sini juga sampai ke drone.</span>'
const TANPA_IZIN = 'Radio tidak bisa dipakai di link ini karena dilarang browser. Terbang dengan keyboard, atau minta berkas SIMULATOR.html dan buka di laptop: di sana radio terbaca.'
function gambarStatus(g) { const e = $('#statusRadio'), t = g ? `Radio terhubung: ${aman(g.id.replace(/\s*\(.*/, ''))}${AWAS_RF}` : bolehRadio ? 'Radio belum terbaca. Caranya ada di halaman Radio. Tanpa radio, terbang dengan keyboard.' : TANPA_IZIN; if (e.innerHTML !== t) { e.innerHTML = t; e.className = 'kabar ' + (g ? 'baik' : '') } }
const pilihan = () => { simpan(); gambarMode(); gambarArena(); siapkan() }
$('#daftarMode').addEventListener('change', e => { if (e.target.name === 'pesanan') { atur.pesanan = e.target.value; return simpan() } atur.mode = e.target.value; if (atur.mode === 'misi' && atur.arena === 'lapangan') atur.arena = 'buku'; pilihan() }); $('#arena').onchange = e => { atur.arena = e.target.value; pilihan() }; $('#acakLagi').onclick = () => { atur.benih = 1 + Math.floor(Math.random() * 9999); pilihan() }
$('#lihatAtas').onclick = e => { atur.lihatAtas = !atur.lihatAtas; e.target.setAttribute('aria-pressed', atur.lihatAtas); e.target.textContent = atur.lihatAtas ? 'Lihat drone' : 'Lihat peta' }
$('#isi').oninput = e => { atur.isi = +e.target.value; gambarArena(); simpan() }
$('#bukaDenah').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = JSON.parse(await f.text()), n = f.name.replace(/\.json$/i, ''); dariDenah(d, n); atur.denah[n] = d; atur.arena = n; pilihan() } catch (x) { bukaKotak(`<h2>Denah tidak bisa dibuka</h2><p>${aman(x.message)}</p><button class="tombol utama" data-aksi="lanjut">Tutup</button>`) } }
$$('[data-atur]').forEach(i => { i.checked = atur[i.dataset.atur]; i.onchange = () => { atur[i.dataset.atur] = i.checked; i.dataset.atur === 'kejutan' ? pilihan() : simpan() } }); $('#terbang').onclick = () => mulai()

// --- halaman radio
let kenali = null
const gerak = {}          // kanal -> [nilai terakhir, kapan bergerak], supaya baris yang digerakkan menyala
const PILIHAN = [['', 'Tidak dipakai'], ...FUNGSI, ['kiri+kanan', 'Dua magnet sekaligus'], ...SAKLAR]
function gambarRadio(g) {
  const p = peta(g), k = $('#radioKabar'), T = $('#tabelRadio tbody'), t = performance.now(); k.innerHTML = g ? `${aman(g.id)}<br><span class="kecil">${g.axes.length} sumbu, ${g.buttons.length} tombol</span>${AWAS_RF}<br><span class="kecil">Lebih aman: gandakan model drone di radio, lalu matikan Internal RF dan External RF di salinannya. Kanalnya tetap sama.</span>` : bolehRadio ? 'Radio belum terbaca. Colok RadioMaster Pocket lewat USB, pilih USB Joystick di layarnya, lalu gerakkan salah satu stik.' : TANPA_IZIN; k.className = 'kabar ' + (g ? 'baik' : ''); $('#aturKanal').hidden = !g; if (!g) return
  const isi = {}; for (const n in p) if (p[n]) (isi[sumber(p[n])] ??= []).push(n)
  if (T.dataset.id !== g.id) { T.dataset.id = g.id; T.innerHTML = ''; $('#kanalKabar').hidden = true; for (const v in gerak) delete gerak[v] }
  for (const v of [...g.axes.map((_, i) => 'a' + i), ...g.buttons.map((_, i) => 'b' + i)]) {
    const nilai = baca(g, { [v[0]]: +v.slice(1), s: 1 }), G = gerak[v] ??= [nilai, -1e9]; if (Math.abs(nilai - G[0]) > .08) { G[0] = nilai; G[1] = t }
    let r = T.querySelector(`[data-v=${v}]`), F = isi[v] ?? [], f = F.join('+')
    if (!r) { if (v[0] === 'b' && +v.slice(1) >= 8 && !f && G[1] < 0) continue; const c = namaKanal(v); r = document.createElement('tr'); r.dataset.v = v; r.innerHTML = `<td><b>${c}</b></td><td><select aria-label="Fungsi ${c}">${PILIHAN.map(([n, l]) => `<option value="${n}">${l}</option>`).join('')}</select></td><td style="width:30%"><div class="batang"><i></i></div></td><td><input type="checkbox" aria-label="Balik ${c}"></td>`; T.insertBefore(r, [...T.children].find(e => +namaKanal(e.dataset.v).slice(2) > +c.slice(2)) ?? null) }          // CH17 ke atas baru muncul sesudah digerakkan atau diberi fungsi
    const s = r.querySelector('select'), b = r.querySelector('input'), i = r.querySelector('i'), n = nilai * (F.length ? p[F[0]].s : 1); if (![...s.options].some(o => o.value === f)) s.add(new Option(F.map(n => NAMA_FUNGSI[n]).join(' + '), f)); if (document.activeElement !== s) s.value = f
    b.checked = F.length > 0 && p[F[0]].s < 0; b.disabled = !F.length; i.style.left = `${50 + 50 * Math.min(0, n)}%`; i.style.width = `${50 * Math.abs(n)}%`; r.className = t - G[1] < 700 ? 'gerak' : ''
  }
  const kosong = FUNGSI.filter(([n]) => !p[n]).map(([, l]) => l), e = $('#kanalKosong'); e.hidden = !kosong.length; e.textContent = `Belum punya kanal: ${kosong.join(', ')}.`
  if (kenali) langkahKenali(g)
}
/** Memberi fungsi F (daftar) ke kanal v. Tiap fungsi hanya di satu kanal: fungsi lama kanal ini bertukar ke kanal yang ditinggalkan F, atau dilepas kalau tidak ada. Hasil: fungsi yang tergeser dan kanal barunya. */
function pasangFungsi(p, v, F) {
  const di = v => Object.keys(p).filter(n => sumber(p[n]) === v), asal = F.map(n => p[n]).find(q => q && sumber(q) !== v), lama = di(v), s = p[lama[0]]?.s ?? 1, geser = lama.filter(n => !F.includes(n)); for (const n of [...lama, ...F]) p[n] = null; for (const n of F) p[n] = { [v[0]]: +v.slice(1), s }
  const ke = asal && geser.length && !di(sumber(asal)).length ? asal : null; if (ke) for (const n of geser) p[n] = { ...ke }; return { geser, ke: ke && sumber(ke) }
}
$('#tabelRadio').addEventListener('change', e => {
  const g = pad(), v = e.target.closest('tr')?.dataset.v; if (!g || !v) return; const p = peta(g), K = $('#kanalKabar')
  if (e.target.type === 'checkbox') { for (const n in p) if (sumber(p[n]) === v) p[n] = { ...p[n], s: e.target.checked ? -1 : 1 } }
  else { const { geser, ke } = pasangFungsi(p, v, e.target.value.split('+').filter(Boolean)), nama = geser.map(n => NAMA_FUNGSI[n]).join(' dan '); K.hidden = !ke; K.textContent = ke ? `${nama} pindah ke ${namaKanal(ke)}.` : '' }
  atur.radio[g.id] = p; saklarLalu = {}; simpan(); gambarRadio(g)
})
$('#radioBawaan').onclick = () => { const g = pad(); if (g) { delete atur.radio[g.id]; $('#kanalKabar').hidden = true; simpan() } }; $('#kenali').onclick = () => { kenali = kenali ? null : { i: 0, t: performance.now(), dasar: null, p: {} }; $('#kenaliTeks').hidden = !kenali; $('#kenali').textContent = kenali ? 'Batal' : 'Kenali stik satu per satu' }
function langkahKenali(g) {
  const K = kenali, F = FUNGSI[K.i], kini = [...g.axes, ...g.buttons.map(b => b.value * 2 - 1)], t = performance.now(); $('#kenaliTeks').textContent = `${K.i + 1} dari ${FUNGSI.length}. ${F[2]}.${K.tunggu ? ' Terbaca, lanjut sebentar lagi.' : ''}`
  if (K.tunggu) { if (t > K.tunggu) { K.tunggu = 0; K.dasar = null; K.t = t; if (++K.i === FUNGSI.length) { const p = peta(g), pakai = Object.values(K.p).map(sumber); for (const [n] of SAKLAR) if (p[n] && !pakai.includes(sumber(p[n]))) K.p[n] = p[n]; atur.radio[g.id] = K.p; simpan(); kenali = null; $('#kenaliTeks').textContent = 'Selesai. Coba gerakkan tiap stik dan lihat batangnya.'; $('#kenali').textContent = 'Kenali stik satu per satu' } } return }
  if (!K.dasar) { if (t - K.t > 350) K.dasar = kini; return } const d = kini.map((v, i) => v - K.dasar[i]), pakai = Object.values(K.p).map(q => q.a ?? g.axes.length + q.b); let m = -1; d.forEach((v, i) => { if (!pakai.includes(i) && Math.abs(v) > .55 && (m < 0 || Math.abs(v) > Math.abs(d[m]))) m = i }); if (m < 0) return
  K.p[F[0]] = { ...(m < g.axes.length ? { a: m } : { b: m - g.axes.length }), s: Math.sign(d[m]) }; K.tunggu = t + 1300
}
$('#tuts').innerHTML = [...TOMBOL, ...UMUM].map(([k, a]) => `<dt>${k.split(' ').map(t => `<kbd>${t}</kbd>`).join(' ')}</dt><dd>${a}</dd>`).join('')

// --- halaman drone
const ANGKA = [['berat.total', 'Berat siap terbang tanpa payload', 'g', 1e3, 'perkiraan'], ['berat.baterai', 'Berat baterai', 'g', 1e3, 'perkiraan'], ['payload.beanbag', 'Beanbag dengan clip, tanpa tatakan', 'g', 1e3, 'perkiraan'], ['payload.bola', 'Bola dengan clip, tanpa tatakan', 'g', 1e3, 'perkiraan'], ['payload.kubus', 'Kubus dengan clip, tanpa tatakan', 'g', 1e3, 'perkiraan'], ['baterai.ah', 'Kapasitas baterai', 'mAh', 1e3, 'dari tim'], ['baterai.hambatan', 'Hambatan baterai', 'mΩ', 1e3, 'perkiraan'], ['baterai.umur', 'Kesehatan baterai', '%', 100, 'perkiraan'], ['motor.skala_dorong', 'Pengali gaya dorong motor', '%', 100, 'tabel motor'], ['berat.skala_inersia', 'Pengali kelembaman putar', '%', 100, 'perkiraan'], ['udara.goyang', 'Goyangan udara', '%', 100, 'terukur'], ['udara.hambat', 'Hambatan udara', '1/s', 1, 'terukur'], ['magnet.gesek', 'Gesekan clip ke dinding', '', 1, 'perkiraan'], ['magnet.kuat', 'Pengali gaya magnet', '%', 100, 'hitungan N52'], ['roda.maju', 'Laju roda maju', 'mm/s', 1e3, 'rekaman drone lama'], ['roda.putar', 'Laju putar di roda', 'derajat/s', 1, 'rekaman drone lama'], ['kamera.tunduk', 'Kamera menunduk', 'derajat', 1, 'terukur']]
const ambil = (o, p) => p.split('.').reduce((a, k) => a[k], o), taruh = (o, p, v) => { const K = p.split('.'), a = K.pop(); let q = o; for (const k of K) q = q[k] ??= {}; q[a] = v }
function gambarDrone() { $('#tabelDrone tbody').innerHTML = ANGKA.map(([p, n, s, x, a]) => { const v = ambil(cfg, p), b = ambil(DRONE, p), ubah = Math.abs(v - b) > 1e-9; return `<tr><td>${n}<br><span class="label ${['terukur', 'dari tim'].includes(a) && !ubah ? 'terukur' : ''}">${ubah ? `bawaan ${+(b * x).toFixed(3)}` : a}</span></td><td class="angka"><input type="number" step="any" data-p="${p}" data-x="${x}" value="${+(v * x).toFixed(3)}" aria-label="${n}"> <span class="kecil">${s}</span></td></tr>` }).join('') + `<tr><td>Isi servo roda</td><td><select id="campur" aria-label="Isi servo roda"><option value="1">servo 1 maju, servo 2 belok</option><option value="0">servo 1 roda kiri, servo 2 roda kanan</option></select></td></tr>`; $('#campur').value = cfg.roda.campur ? 1 : 0 }
export function terapkan(ubah) { atur.drone = beda(gabung(atur.drone, ubah), DRONE); cfg = gabung(structuredClone(DRONE), atur.drone); simpan(); if (tampil) { tampil.cfg = cfg; siapkan() } }
$('#tabelDrone').addEventListener('change', e => { if (e.target.id === 'campur') { terapkan({ roda: { campur: +e.target.value === 1 } }); return } const v = parseFloat(e.target.value) / e.target.dataset.x, p = e.target.dataset.p; if (!Number.isFinite(v) || v < 0 || (v === 0 && !['udara.goyang', 'kamera.tunduk', 'udara.hambat'].includes(p)) || (p === 'berat.baterai' && v > .8 * cfg.berat.total) || (p === 'berat.total' && v < cfg.berat.baterai * 1.2)) return gambarDrone(); const u = {}; taruh(u, p, v); terapkan(u); gambarDrone() })
$('#droneSimpan').onclick = () => unduh('drone-simulator.json', JSON.stringify(atur.drone, null, 1)); $('#droneBawaan').onclick = () => { atur.drone = {}; terapkan({}); gambarDrone(); bengkel.buka('pid') }
const cocok = (a, b) => Object.entries(b).every(([k, v]) => k in a && (Array.isArray(a[k]) ? Array.isArray(v) : typeof v === typeof a[k] && (typeof v !== 'object' || cocok(a[k], v))))
$('#droneBuka').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = JSON.parse(await f.text()); if (!cocok(DRONE, d)) throw Error('Berkas ini bukan simpanan dari halaman Drone.'); atur.drone = d; terapkan({}); gambarDrone() } catch (x) { bukaKotak(`<h2>Berkas tidak bisa dibuka</h2><p>${aman(x.message)}</p><button class="tombol utama" data-aksi="lanjut">Tutup</button>`) } }

// --- halaman layar
function gambarLayar() { $('#mutu').value = atur.mutu; $('#tunda').value = atur.tunda; $('#tundaAngka').textContent = atur.tunda + ' ms'; $('#suara').value = atur.suara; $('#suaraAngka').textContent = atur.suara + '%'; $('#cekLaptop').textContent = `Sekarang ${fps.toFixed(0)} gambar per detik dengan ${tampil.gpu.replace(/^ANGLE \((.*)\)$/, '$1').split(',').slice(0, 2).join(',')}. Targetnya 60.`; const n = Object.values(atur.catatan).reduce((s, c) => s + c.length, 0); $('#catatanTeks').textContent = n ? `${n} latihan tersimpan di laptop ini.` : 'Belum ada latihan yang tersimpan.'; $('#catatanSimpan').disabled = $('#catatanHapus').disabled = !n }
$('#mutu').onchange = e => { atur.mutu = e.target.value; mutuOto = 'sedang'; tampil.pasangMutu(mutuPakai()); simpan() }; for (const k of ['tunda', 'suara']) $('#' + k).oninput = e => { atur[k] = +e.target.value; simpan(); gambarLayar() }
$('#catatanSimpan').onclick = () => unduh('catatan-latihan.csv', '\ufefflatihan;waktu;nilai;arena;rincian\n' + Object.entries(atur.catatan).flatMap(([m, C]) => C.map(c => [m, c.waktu, c.nilai, c.arena, c.rincian].map(v => `"${String(v ?? '').replaceAll('"', '""')}"`).join(';'))).join('\n'), 'text/csv'); $('#catatanHapus').onclick = e => { const b = e.target; if (b.dataset.yakin) { atur.catatan = {}; simpan(); gambarMode(); gambarLayar(); b.textContent = 'Hapus catatan'; delete b.dataset.yakin } else { b.dataset.yakin = 1; b.textContent = 'Tekan lagi untuk menghapus'; setTimeout(() => { b.textContent = 'Hapus catatan'; delete b.dataset.yakin }, 4000) } }

// ---------------------------------------------------------------- tombol dan tetikus
const AKSI = {
  jeda() { if (kini.jeda && !kini.selesai) { tutupKotak(); suara.mulai() } else jeda() },
  ulang() { mulai() },
  kamera() { const tutup = dunia.arena.rahasia ? 'Mode kejutan hanya memakai kamera FPV' : wasit instanceof Misi && wasit.meja.some(m => !m.tahu) ? 'Kamera lain terbuka sesudah semua pesanan terlihat' : ''; if (tutup) kini.pesan.unshift({ w: performance.now(), jenis: 'meleset', teks: tutup }); else kini.kamera = { fpv: 'luar', luar: 'atas', atas: 'fpv' }[kini.kamera] },
  baterai() { if (!(wasit instanceof Misi)) return; const p = wasit.gantiBaterai(); if (p) wasit.kabar(p, 'meleset') }
}
addEventListener('keydown', e => {
  if (!kini.terbang) return; if (e.code === 'Escape') return AKSI.jeda(); if (kini.jeda) return; if (e.ctrlKey || e.metaKey) return; if (/^(Space|Arrow|Key)/.test(e.code)) e.preventDefault(); if (e.repeat) return; tekan.add(e.code); sambung?.tombol(e)
  if (e.code === 'KeyR') AKSI.ulang(); if (e.code === 'KeyC') AKSI.kamera(); if (e.code === 'KeyB') AKSI.baterai(); if (pad() && !kb.paksa) return
  if (e.code === 'Space') { sambung?.batal(); kb.arm = !kb.arm; kb.bantu = null; kb.terbang = false } if (e.code === 'KeyQ') kb.kiri = !kb.kiri; if (e.code === 'KeyE') kb.kanan = !kb.kanan
}); addEventListener('keyup', e => tekan.delete(e.code)); addEventListener('blur', () => { tekan.clear(); if (!siar) jeda() }); document.addEventListener('visibilitychange', () => { if (document.hidden) jeda() })
let geser = null; $('#layar').addEventListener('pointerdown', e => geser = [e.clientX, e.clientY]); addEventListener('pointerup', () => geser = null); addEventListener('pointermove', e => { if (!geser || !tampil) return; tampil.orbit.a -= (e.clientX - geser[0]) * .006; tampil.orbit.e = jepit(tampil.orbit.e + (e.clientY - geser[1]) * .004, -.1, 1.45); geser = [e.clientX, e.clientY] }); $('#layar').addEventListener('wheel', e => { if (tampil) tampil.orbit.r = jepit(tampil.orbit.r * Math.exp(e.deltaY * .001), .35, 12) }, { passive: true })

// ---------------------------------------------------------------- mulai
let bengkel = null
async function awal() {
  await siap; tampil = new Tampilan($('#layar'), cfg); tampil.pasangMutu(mutuPakai()); if (!LATIHAN.some(l => l.id === atur.mode) && !['bebas', 'misi'].includes(atur.mode)) atur.mode = 'bebas'; gambarMode(); gambarArena(); siapkan(); bengkel = pasangBengkel({ cfg: () => cfg, bawaan: DRONE, terapkan, unduh, dunia: () => dunia, rekaman: () => rekam?.ada ? rekam : rekamLalu }); buka('terbang'); requestAnimationFrame(t => { kini.lalu = t; bingkai(t) })
  window.SIM = { kini, kb, atur, tekan, mulai, keMenu, buka, terapkan, get dunia() { return dunia }, get wasit() { return wasit }, get tampil() { return tampil }, get ch() { return ch }, get cfg() { return cfg }, get fps() { return fps }, siapkan, pilihan, sambung }          // dipakai uji.mjs
}
awal().catch(e => { document.body.className = 'menu'; $('main').innerHTML = `<p class="kabar buruk">Simulator tidak bisa mulai: ${aman(e.message)}. Pakai Chrome atau Edge versi baru dan pastikan akselerasi grafis menyala di setelan browser.</p>`; console.error(e) })
