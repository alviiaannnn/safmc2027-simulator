// Tata letak arena. Meter, x ke kanan, y ke atas (menjauhi pantry). dinding dan jaring: [x1, y1, x2, y2]. daerah: [xmin, ymin, xmax, ymax].
import { acak } from './terbang.js'
export const TINGGI = 1.9, TINGGI_JARING = 4, PANEL = .99
/** Warna meja saji menurut payload yang dimintanya. Sama dengan warna beanbag yang harus masuk dulu: buku aturan 2027 halaman 10 dan 12, beanbag hijau membuka bola dan beanbag merah membuka kubus. Dipakai di arena, wasit, layar, dan peta. Bisa ditukar di panel misi program pickup. */
export const WARNA_ISI = { bola: 'hijau', kubus: 'merah' }
const DER = Math.PI / 180, bulat = v => Math.round(v * 100) / 100
/** Urutan acak. Bukan sort(() => r() - .5): banyaknya undian di situ tergantung versi browser, jadi nomor labirin yang sama bisa menjadi labirin yang berbeda. */
const kocok = (A, r) => A.map(v => [r(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1])

/** Letak payload di satu zona pickup 2 x 2 m menurut buku aturan halaman 16-17. arah = dari tengah ke luar, jadi clip menghadap tengah zona. */
export function isiZona({ jenis, x, y, putar = 0 }) {
  const L = jenis === 'beanbag' ? Array.from({ length: 12 }, (_, i) => [.75, 15 + 30 * i, i % 2 ? 'merah' : 'hijau']) : jenis === 'bola' ? Array.from({ length: 6 }, (_, i) => [.75, 60 * i, 'putih']) : [[-.75, .75], [0, .75], [.75, .75], [-.75, -.75], [0, -.75], [.75, -.75]].map(([a, b]) => [Math.hypot(a, b), Math.atan2(b, a) / DER, 'putih'])
  return L.map(([r, a, warna]) => ({ jenis, warna, x: x + r * Math.cos(a * DER + putar), y: y + r * Math.sin(a * DER + putar), arah: a * DER + putar }))
}

/** Arena bersusunan buku aturan 2027. p: letak sekat; bawaannya persis gambar halaman 11. */
function susun({ xa = -4.89, xb = 4.96, y2 = -.83, y3 = 3, y4 = 6.97, celah = -6, ujung2 = 1.27, ujung3 = -1, ujung4 = 5, tukar = false, cermin = false, nama, id, geser = () => 0 }) {
  const y1 = -4.86, [kiri, kanan] = tukar ? ['oven', 'eskrim'] : ['eskrim', 'oven'], isi = { eskrim: ['bola', WARNA_ISI.bola], oven: ['kubus', WARNA_ISI.kubus] }
  const dKiri = [-10, y3, xa, 10], dKanan = [xb, y1, 10, y3], tk = [(dKiri[0] + dKiri[2]) / 2, dKiri[1] + 4.55], tn = [(dKanan[0] + dKanan[2]) / 2, y1 + 2.55]
  const A = {
    id, nama, batas: [-10, -10, 10, 10],
    dinding: [[-10, 10, -10, y2], [10, 10, 10, y1], [xa, 10, xa, y3], [xb, y3, xb, y1], [xa, y4, ujung4, y4], [ujung3, y3, xb, y3], [-10, y2, ujung2, y2], [celah, y1, 10, y1]],
    launchpad: [5, -10, 10, -5], garis: y1, mulai: [7.5, -7.5, Math.PI],
    daerah: { pantry: [-10, -10, 10, y1], [kiri]: dKiri, [kanan]: dKanan, saji: [xa, y4, 10, 10] },
    pickup: [{ jenis: 'beanbag', x: geser(1.5), y: -7.45 }, { jenis: isi[kiri][0], x: tk[0] + geser(.4), y: tk[1] + geser(.3) }, { jenis: isi[kanan][0], x: tn[0] + geser(.4), y: tn[1] }],
    drop: [{ terima: isi[kiri][1], x: tk[0] + geser(.4), y: dKiri[1] + 1.3, s: 1.4 }, { terima: isi[kanan][1], x: tn[0] + geser(.4), y: dKanan[3] - 2.05, s: 1.4 }]
  }
  const x0 = Math.max(xa + .9, Math.min(-2.95 + geser(1.2), xb - 5)); for (let i = 0; i < 6; i++) A.drop.push({ terima: 'saji', no: i + 1, x: x0 + .765 * i, y: (y4 + 10) / 2 + .1, s: .7 })
  if (cermin) {
    const b = r => [-r[2], r[1], -r[0], r[3]]; A.dinding = A.dinding.map(([a, c, d, e]) => [-a, c, -d, e]); A.launchpad = b(A.launchpad); for (const k in A.daerah) A.daerah[k] = b(A.daerah[k]); A.mulai = [-A.mulai[0], A.mulai[1], 0]
    for (const z of [...A.pickup, ...A.drop]) z.x = -z.x; const s = A.drop.filter(d => d.no); s.forEach((d, i) => d.no = 6 - i)
  }
  A.jaring = [[-10, 10, 10, 10], [-10, -10, 10, -10], [-10, -10, -10, y2], [10, -10, 10, y1]].map(([a, c, d, e]) => cermin ? [-a, c, -d, e] : [a, c, d, e])
  return rapikan(A)
}
function rapikan(A) { for (const k of ['dinding', 'jaring']) A[k] = A[k].map(s => s.map(bulat)); for (const z of [...A.pickup, ...A.drop]) { z.x = bulat(z.x); z.y = bulat(z.y) } return A }

export const buku = () => susun({ id: 'buku', nama: 'Buku aturan 2027' })
/** Labirin acak di petak yang tidak sama besar, tiap petak minimal 3 panel (2,97 m). Dua petak digandeng menjadi satu ruang berpintu satu (es krim, oven, meja saji); sisanya lorong yang semuanya tersambung. tetap: ketiga ruang itu, payload, kotak, dan mejanya persis di tempat buku aturan, dan hanya sekat di sekelilingnya yang baru. */
function labirin(r, id, nama, tetap) {
  const y1 = -4.86, a = (lo, hi) => lo + r() * (hi - lo), n = k => Math.floor(r() * k), bagi = (lo, hi, k) => { const m = Math.round((hi - lo) / PANEL), P = Array(k).fill(3); for (let i = 3 * k; i < m; i++) P[n(k)]++; let p = (lo + hi - m * PANEL) / 2; return [lo, ...P.slice(1).map((_, i) => p += P[i] * PANEL), hi] }
  for (; ;) {
    const nx = tetap ? 4 : 4 + n(3), ny = tetap ? 4 : 3 + n(2), N = nx * ny, X = tetap ? [-10, -4.89, -4.89 + PANEL * (3 + n(4)), 4.96, 10] : bagi(-10, 10, nx), Y = tetap ? [y1, y1 + PANEL * (3 + n(2)), 3, 6.97, 10] : bagi(y1, 10, ny), milik = Array(N).fill(-1), R = [], E = [], buka = new Set(), lubang = a(.05, .4)
    if (tetap) for (const K of [[8, 12], [3, 7], [13, 14, 15]]) { for (const p of K) milik[p] = R.length; R.push([K[0], K.at(-1)]) }
    for (let c = 0; c < 99 && R.length < 3; c++) { const t = n(2), p = n(ny - t) * nx + n(nx - 1 + t), q = p + (t ? nx : 1); if (milik[p] < 0 && milik[q] < 0) { milik[p] = milik[q] = R.length; R.push([p, q, t]) } }
    for (let p = 0; p < N; p++) { if (p % nx < nx - 1) E.push([p, p + 1, 0, r()]); if (p + nx < N) E.push([p, p + nx, 1, r()]) } E.sort((p, q) => p[3] - q[3])                  // [petak, petak sebelahnya, 0 dinding tegak / 1 dinding datar, undian]
    const induk = milik.map((_, p) => p), akar = p => induk[p] === p ? p : akar(induk[p]); for (const e of E) { const [p, q] = e, u = milik[p], v = milik[q]; if (u >= 0 || v >= 0) { if (u === v) buka.add(e); continue } if (akar(p) !== akar(q)) { induk[akar(p)] = akar(q); buka.add(e) } else if (r() < lubang) buka.add(e) }
    const lorong = [...milik.keys()].filter(p => milik[p] < 0), pintu = R.map((_, m) => E.find(([p, q]) => Math.min(milik[p], milik[q]) < 0 && Math.max(milik[p], milik[q]) === m)), bawah = kocok(lorong.filter(p => p < nx), r).slice(0, r() < .3 ? 2 : 1)
    if (R.length < 3 || !bawah.length || pintu.includes(undefined) || lorong.some(p => akar(p) !== akar(lorong[0]))) continue; for (const e of pintu) buka.add(e)
    const petak = p => { const i = p % nx, j = p / nx | 0; return [X[i], Y[j], X[i + 1], Y[j + 1]] }, tengah = p => { const [u, v, w, z] = petak(p); return [(u + w) / 2, (v + z) / 2] }, jauh = Array(N).fill(99); for (const p of bawah) jauh[p] = 0
    for (let i = 0; i < N; i++) for (const [p, q] of buka) { const [x, y] = tengah(p), [u, v] = tengah(q), d = Math.abs(x - u) + Math.abs(y - v); jauh[p] = Math.min(jauh[p], jauh[q] + d); jauh[q] = Math.min(jauh[q], jauh[p] + d) }
    if (R.reduce((s, [p, q]) => s + Math.min(jauh[p], jauh[q]), 0) < 60) continue                                          // jalan dari pantry ke ketiga ruang, dijumlah: jangan terlalu gampang
    const tutup = new Set(E.filter(e => !buka.has(e)).map(([p, , t]) => t + ':' + p)), dinding = [], sambung = (k, ada, buat) => { for (let i = 0, m = -1; i <= k; i++) { const d = i < k && ada(i); if (d && m < 0) m = i; if (!d && m >= 0) { dinding.push(buat(m, i)); m = -1 } } }
    for (let i = 0; i < nx - 1; i++) sambung(ny, j => tutup.has(`0:${j * nx + i}`), (u, v) => [X[i + 1], Y[u], X[i + 1], Y[v]]); for (let j = -1; j < ny - 1; j++) sambung(nx, i => j < 0 ? !bawah.includes(i) : tutup.has(`1:${j * nx + i}`), (u, v) => [X[u], Y[j + 1], X[v], Y[j + 1]])
    for (const s of [[-10, y1, -10, 10], [10, y1, 10, 10], [-10, 10, 10, 10]]) if (r() < .6) dinding.push(s)
    const jaring = [[-10, 10, 10, 10], [-10, -10, 10, -10], [-10, -10, -10, 10], [10, -10, 10, 10]]; if (tetap) return rapikan({ ...buku(), id, nama, dinding, jaring })
    const c = r() < .5 ? 1 : -1, di = (p, tepi) => { const [u, v, w, z] = petak(p); return { x: a(u + tepi, w - tepi), y: a(v + tepi, z - tepi) } }, ruang = R.map(([p, q]) => [...petak(p).slice(0, 2), ...petak(q).slice(2)]), pickup = [{ jenis: 'beanbag', x: c * a(-6.5, 2.5), y: a(-7.8, -7.1) }], drop = []
    for (const [m, jenis] of ['bola', 'kubus'].entries()) { const [p, q] = r() < .5 ? R[m] : [R[m][1], R[m][0]]; pickup.push({ jenis, ...di(p, 1.3), putar: n(4) * Math.PI / 2 }); drop.push({ terima: WARNA_ISI[jenis], ...di(q, 1), s: 1.4 }) }
    // enam meja: sebaris, dua baris, atau dua kelompok; nomornya bisa mulai dari ujung mana saja
    const [u, v, w, z] = ruang[2], t = R[2][2], b = n(3), P = Array.from({ length: 6 }, (_, i) => b === 1 ? [(i % 3 - 1) * .765, ((i / 3 | 0) - .5) * .765] : [(i - 2.5) * .765 + (b === 2 ? i < 3 ? -.2 : .2 : 0), 0]), pj = Math.max(...P.map(q => q[0])) + .35, lb = b === 1 ? .74 : .35, g = r() < .5, [x, y] = [[u + w, w - u], [v + z, z - v]].map(([s, d], i) => s / 2 + a(-1, 1) * Math.max(0, d / 2 - .65 - (i === t ? pj : lb)))
    P.forEach(([l, s], i) => drop.push({ terima: 'saji', no: g ? 6 - i : i + 1, x: x + (t ? s : l), y: y + (t ? l : s), s: .7 }))
    return rapikan({ id, nama, batas: [-10, -10, 10, 10], dinding, jaring, launchpad: c > 0 ? [5, -10, 10, -5] : [-10, -10, -5, -5], garis: y1, mulai: [7.5 * c, -7.5, c > 0 ? Math.PI : 0], daerah: { pantry: [-10, -10, 10, y1], eskrim: ruang[0], oven: ruang[1], saji: ruang[2] }, pickup, drop })
  }
}
/** Arena acak bernomor: sepertiganya susunan buku aturan yang digeser, dibalik, dan ditukar, sisanya labirin dengan bentuk baru. Sekatnya selalu dari panel utuh 0,99 m seperti dinding aslinya, jadi "minimal 3 m" di buku aturan menjadi 3 panel, 2,97 m. */
export function acakArena(benih, tetap) {
  const r = acak(benih * 7919 + 13), id = 'acak-' + benih, nama = 'Acak no. ' + benih; if (tetap || benih % 3) return { ...labirin(r, id, nama, tetap), benih }
  const a = (lo, hi, o = 0) => { const m = Math.ceil((lo - o) / PANEL - .01); return o + PANEL * (m + Math.floor(r() * (Math.floor((hi - o) / PANEL + .01) - m + 1))) }, L = 3 * PANEL, y = (lo, hi) => a(lo, hi, -4.86), y2 = y(-1.9, -.45), y3 = y(Math.max(y2 + L, 2), 3.4), xa = a(-6, -3.9), xb = a(3.9, 6)          // a: garis panel acak antara lo dan hi
  return { ...susun({ id, nama, xa, xb, y2, y3, y4: y(Math.max(y3 + L, 6), 7.03), celah: a(-7, -4.9), ujung2: a(-1.5, xb - L), ujung3: a(xa + L, .99), ujung4: a(2.2, 7), tukar: r() < .5, cermin: r() < .5, geser: m => (2 * r() - 1) * m }), benih }
}

/** Drop yang diacak, dindingnya tetap. kotak: kedua kotak besar pindah ke tempat acak di dalam daerahnya, dan es krim bisa bertukar sisi dengan oven. meja: keenam meja saji pindah di dalam daerahnya, separuhnya menempel ke meja lain, jadi susunannya bisa deretan, gerombol, atau terpencar. Di arena rekaman 2026 kotak lampunya tetap di tempat, yang bertukar warnanya. */
export function acakDrop(A, benih, { kotak = true, meja = true } = {}) {
  const r = acak(benih * 4099 + 7), D = A.daerah, a = (lo, hi) => lo + r() * (hi - lo), P = []
  if (!D.saji) { if (kotak) { P.push(...kocok(A.drop.map(({ x, y }) => ({ x, y })), r)); A.drop.forEach((k, i) => Object.assign(k, P[i])) } return A }
  if (kotak && r() < .5) { [D.eskrim, D.oven] = [D.oven, D.eskrim]; for (const z of A.pickup) z.jenis = { bola: 'kubus', kubus: 'bola' }[z.jenis] ?? z.jenis }
  while (P.length < A.drop.length) {
    const k = A.drop[P.length], M = P.slice(2); if (!(k.no ? meja : kotak)) { P.push({ x: k.x, y: k.y, s: k.s }); continue }
    const [u, v, w, z] = k.no ? D.saji : k.terima === WARNA_ISI.bola ? D.eskrim : D.oven, S = [...A.pickup.map(q => ({ ...q, s: 2.6 })), ...P]; let q, c = 60          // S: yang sudah terisi, termasuk zona pickup dan 30 cm di sekelilingnya
    do { const m = r() < .5 && M[Math.floor(r() * M.length)], g = Math.floor(r() * 4) * Math.PI / 2; q = m ? { x: m.x + .765 * Math.cos(g), y: m.y + .765 * Math.sin(g), s: k.s } : { x: a(u + 1, w - 1), y: a(v + 1, z - 1), s: k.s } }
    while ((q.x < u + 1 || q.x > w - 1 || q.y < v + 1 || q.y > z - 1 || S.some(o => Math.max(Math.abs(o.x - q.x), Math.abs(o.y - q.y)) < (o.s + q.s) / 2 + .06)) && --c)          // paling sedikit 1 m dari dinding, dan tidak saling menindih
    c ? P.push(q) : P.length = 0                                  // buntu: ulangi dari awal
  }
  const t = D.saji[2] - D.saji[0] < D.saji[3] - D.saji[1] ? 'y' : 'x', M = P.splice(2); if (meja) M.sort((p, q) => p[t] - q[t]); [...P, ...M].forEach((q, i) => Object.assign(A.drop[i], q)); return rapikan(A)          // nomor meja tetap urut dari ujung ke ujung
}

/** Arena dari hasil peta-labirin/peta.py. Zona 2027 tidak ada di sana: payload ditaruh di lingkaran yang terekam, kotak lampu dipecah menjadi kotak 0,7 m. */
export function dariDenah(d, nama) {
  if (!Array.isArray(d?.dinding) || !d.dinding.length || !d.dinding.flat(2).every(Number.isFinite)) throw Error('Berkas ini bukan denah dari peta.py: daftar "dinding" tidak ada.')
  const S = [...d.dinding, ...(d.dugaan ?? [])].map(([a, b]) => [...a, ...b]), K = d.kotak ?? [], J = d.jaring ?? [], c = d.lingkaran ?? d.lintasan?.[0] ?? [0, 0], L = d.lintasan?.length ? d.lintasan : [c, c]
  const X = [...S.flatMap(s => [s[0], s[2]]), ...J.flatMap(r => [r[0][0], r[1][0]]), ...L.map(p => p[0]), c[0] - 1.6, c[0] + 1.6], Y = [...S.flatMap(s => [s[1], s[3]]), ...J.flatMap(r => [r[0][1], r[1][1]]), ...L.map(p => p[1]), c[1] - 1.6, c[1] + 1.6]
  const b = [Math.min(...X) - .4, Math.min(...Y) - .4, Math.max(...X) + .4, Math.max(...Y) + .4], drop = []
  for (const [[x0, y0], [x1, y1]] of K) { const lebar = x1 - x0 >= y1 - y0, p = lebar ? x1 - x0 : y1 - y0, n = Math.max(1, Math.round(p / .8)), urut = ['hijau', 'merah', 'saji']; for (let i = 0; i < n; i++) { const t = (i + .5 - n / 2) * .76; drop.push({ terima: urut[i % 3], no: urut[i % 3] === 'saji' ? drop.filter(q => q.no).length + 1 : undefined, x: (x0 + x1) / 2 + (lebar ? t : 0), y: (y0 + y1) / 2 + (lebar ? 0 : t), s: .7 }) } }
  const m = L[0], jauh = L.find(p => Math.hypot(p[0] - m[0], p[1] - m[1]) > .3) ?? c, dekat = Math.hypot(m[0] - c[0], m[1] - c[1]) < 1.1, awal = dekat ? [c[0] + (c[0] - b[0] > 3 ? -1.9 : 1.9), c[1]] : m
  return rapikan({
    id: 'denah-' + nama, nama, batas: b, dinding: S, jaring: [[b[0], b[1], b[2], b[1]], [b[0], b[3], b[2], b[3]], [b[0], b[1], b[0], b[3]], [b[2], b[1], b[2], b[3]]], launchpad: [awal[0] - .6, awal[1] - .6, awal[0] + .6, awal[1] + .6], garis: null,
    mulai: [awal[0], awal[1], dekat ? Math.atan2(c[1] - awal[1], c[0] - awal[0]) : Math.atan2(jauh[1] - m[1], jauh[0] - m[0])], daerah: {}, pickup: [{ jenis: 'beanbag', x: c[0], y: c[1] }], drop
  })
}

/** Lapangan latihan kecil tanpa sekat, untuk melayang, mengambil, dan menjatuhkan. Dengan benih: urutan dan letak kotaknya diacak, dan pesanan mejanya ditukar. */
export function lapangan(jenis = 'beanbag', benih) {
  let drop = [{ terima: 'hijau', x: 4, y: 2.6, s: 1.4 }, { terima: 'merah', x: 4, y: .6, s: 1.4 }, { terima: 'saji', no: 1, minta: 'bola', x: 4, y: -1.2, s: .7 }, { terima: 'saji', no: 2, minta: 'kubus', x: 4, y: -2.6, s: .7 }]
  if (benih != null) { const r = acak(benih * 6007 + 3), M = r() < .5 ? ['bola', 'kubus'] : ['kubus', 'bola']; let y = -4.3; for (const k of drop) if (k.no) k.minta = M[k.no - 1]; drop = kocok(drop, r); const sela = drop.map(() => .3 + r()), t = 4.1 / sela.reduce((a, b) => a + b); drop.forEach((k, i) => { y += i ? sela[i] * t : 0; k.y = y + k.s / 2; k.x = 2.7 + 1.9 * r(); y += k.s }) }
  return rapikan({ id: 'lapangan', nama: 'Lapangan latihan', batas: [-6, -5, 6, 5], dinding: [[-6, 5, 6, 5]], jaring: [[-6, -5, 6, -5], [-6, -5, -6, 5], [6, -5, 6, 5], [-6, 5, 6, 5]], launchpad: [-5.2, -1.2, -2.8, 1.2], garis: null, mulai: [-4, 0, 0], daerah: {}, pickup: [{ jenis, x: 0, y: 0 }], drop, benih })
}

export const jarakRuas = ([a, b, c, d], x, y) => { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); return Math.hypot(x - a - t * u, y - b - t * v) }
/** Apakah dinding menghalangi garis pandang dari (x, y) ke (u, v)? */
export const silang = ([a, b, c, d], x, y, u, v) => { const o = (p, q, r, s, e, f) => (r - p) * (f - q) - (s - q) * (e - p); return o(a, b, c, d, x, y) * o(a, b, c, d, u, v) < 0 && o(x, y, u, v, a, b) * o(x, y, u, v, c, d) < 0 }
export const didalam = (r, x, y) => r && x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]
