// Wasit misi 15 menit menurut buku aturan 2027 (bagian 3.3-3.4), dan latihan pendek. Dipanggil tiap 10 ms sesudah Dunia maju.
import { KOTAK, PUNCAK } from './dunia.js'
import { TINGGI, didalam, silang } from './arena.js'
import { acak, miring, arah, putar, DER } from './terbang.js'
const NAMA = { beanbag: p => 'Beanbag ' + p.warna, bola: () => 'Bola', kubus: () => 'Kubus' }, KELUAR = ['beanbag', 'bola', 'kubus'], jam = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
export { jam }
export const LAMA = 900, PERJALANAN = 6, GANTI_BATERAI = 45
/** Berapa meter bagian teratas drone melewati tinggi dinding. Buku aturan 3.3.3 nomor 5: drone tidak boleh terbang di atas dinding. */
export const lebihTinggi = d => d.k.o[2] + PUNCAK - TINGGI
/** Undian pesanan: tiap meja saji minta satu payload, bola atau kubus, dan keduanya pasti ada. Meja lalu diwarnai menurut pesanannya. */
export function undi(A, benih) {
  const r = acak(benih * 101 + 5), M = A.drop.filter(k => k.no).sort((a, b) => a.no - b.no), I = M.map((_, i) => ['bola', 'kubus'][i] ?? (r() < .5 ? 'bola' : 'kubus')); for (let i = M.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [I[i], I[j]] = [I[j], I[i]] }
  return M.map((k, i) => k.minta = I[i])
}

/** Mengikuti nasib setiap payload: diambil, dilepas, lalu berhenti di mana. Dipakai misi dan latihan. */
export class Pencatat {
  constructor(d) { this.d = d; this.S = new Map(d.muat.map(m => [m.id, { m, status: 'awal', diam: 0 }])); this.lepasAkhir = -9; this.udara = 0 }
  dalamKotak(p) { return this.d.arena.drop.find(k => Math.abs(p.x - k.x) < k.s / 2 && Math.abs(p.y - k.y) < k.s / 2 && p.z > KOTAK.alas - .02 && p.z < KOTAK.alas + KOTAK.sisi) }
  langkah(dt, lapor) {
    const { d } = this; this.udara = d.dilantai ? 0 : this.udara + dt
    for (const s of this.S.values()) {
      const { m } = s; if (s.status === 'awal' && m.sisi === null) continue; if (['masuk', 'gugur'].includes(s.status) && m.sisi === null) continue
      const t = m.B.worldCom(), v = m.B.linvel(), laju = Math.hypot(v.x, v.y, v.z)
      if (m.sisi !== null) { s.lepas = 0; if (s.status !== 'dibawa' && this.udara > .15 && t.z > .06) { const dari = s.status; s.status = 'dibawa'; s.sisi = m.sisi; lapor('ambil', m, { dari, x: t.x, y: t.y }) } s.posisi = t; continue }
      if (s.status === 'dibawa') { s.lepas += dt; if (s.lepas > .06) { s.status = 'jatuh'; s.diam = 0; s.bareng = d.t - this.lepasAkhir < .3; this.lepasAkhir = d.t; s.dariUdara = this.udara > .1; s.tinggiLepas = d.k.o[2]; lapor('lepas', m, { udara: s.dariUdara, bareng: s.bareng, x: t.x, y: t.y }) } continue }
      if (s.status === 'jatuh') { s.diam = laju < .04 ? s.diam + dt : 0; if (s.diam > .5) { const k = this.dalamKotak(t); s.status = k ? 'masuk' : 'tergeletak'; s.kotak = k; lapor('diam', m, { kotak: k, x: t.x, y: t.y, s }) } }
    }
  }
}

export class Misi {
  /** umumkan: pesanan meja diberitahukan sejak awal, seperti di lomba. Kalau tidak, pilot harus melihat warna mejanya dulu, dan pesanan baru tercatat sesudah terlihat kamera. */
  constructor(d, { benih = 1, cadangan = 3, umumkan = !d.arena.rahasia } = {}) {
    this.d = d; this.umumkan = umumkan; this.catat = new Pencatat(d); this.t = 0; this.perjalanan = 0; this.drone = 1; this.cadangan = cadangan; this.pesan = []; this.pelanggaran = 0; this.selesai = null; this.lalu = {}; this.keluar = { bola: 0, kubus: 0 }; this.masuk = { hijau: 0, merah: 0 }; this.poinAkhir = 0
    this.meja = ['bola', 'kubus'].every(j => d.arena.pickup.some(z => z.jenis === j)) ? undi(d.arena, benih).map(minta => ({ minta, isi: false, tahu: umumkan, lihat: 0 })) : []; if (this.meja.length && !umumkan) this.kabar('Lihat dulu warna meja di ujung labirin: merah = bola, hijau = kubus'); this.sisiGaris = this.diPantry(); this.jatuh = 0          // arena rekaman 2026 hanya punya beanbag, jadi tanpa pesanan
  }
  diPantry() { const g = this.d.arena.garis; return g == null || this.d.k.p[1] < g }
  kabar(teks, jenis = 'info') { this.pesan.unshift({ t: this.t, teks, jenis }); if (this.pesan.length > 40) this.pesan.pop() }
  sekali(kunci, teks, ada) { const w = this.lalu[kunci] ?? 0; this.lalu[kunci] = ada ? w + .01 : Math.max(0, Math.min(w, .3) - .01); if (ada && w <= .2 && w + .01 > .2) { this.pelanggaran++; this.kabar(teks, 'langgar') } }      // satu kejadian = satu catatan, harus bertahan 0,2 detik
  /** Warna meja k terbaca kamera: dekat, di tengah pandangan, tidak terlalu miring, dan tidak terhalang dinding. */
  tampak(k) { const { k: { o, q }, cfg: { kamera: K }, arena } = this.d, m = putar(q, K.posisi), v = putar(q, [Math.cos(K.tunduk * DER), 0, -Math.sin(K.tunduk * DER)]), x = o[0] + m[0], y = o[1] + m[1], e = [k.x - x, k.y - y, KOTAK.alas - o[2] - m[2]], n = Math.hypot(...e); return n < 4 && -e[2] > .2 * n && e[0] * v[0] + e[1] * v[1] + e[2] * v[2] > .7 * n && !arena.dinding.some(s => silang(s, x, y, k.x, k.y)) }
  get terisi() { return this.meja.filter(m => m.isi).length }
  /** Tiap beanbag 1. Tiap meja 4: 2 untuk payloadnya dan 2 karena pesanannya lengkap. */
  get poin() { return this.masuk.hijau + this.masuk.merah + 4 * this.terisi }
  langkah(dt = .01) {
    if (this.selesai) return; const { d } = this, A = d.arena, [x, y] = d.k.p, dalam = this.diPantry(); this.t += dt
    if (dalam !== this.sisiGaris && Math.abs(y - A.garis) > .12) { this.sisiGaris = dalam; if (!dalam) { this.perjalanan++; this.kabar(this.perjalanan > PERJALANAN ? 'Perjalanan ke-7 tidak boleh. Misi berakhir.' : `Keluar pantry, perjalanan ${this.perjalanan} dari ${PERJALANAN}`, this.perjalanan > PERJALANAN ? 'langgar' : 'info'); if (this.perjalanan > PERJALANAN) return this.akhiri('Jatah 6 perjalanan habis') } }
    this.catat.langkah(dt, (apa, m, i) => this.payload(apa, m, i)); for (const k of A.drop) { const e = k.no && this.meja[k.no - 1]; if (e && !e.tahu) { e.lihat = this.tampak(k) ? e.lihat + dt : 0; if (e.tahu = e.lihat > .3) this.kabar(`Meja ${k.no} minta ${e.minta}${this.meja.every(m => m.tahu) ? '. Semua pesanan sudah terlihat' : ''}`) } }
    for (const [jenis, dr, bahan] of [['bola', 'eskrim', 'hijau'], ['kubus', 'oven', 'merah']]) {
      const di = didalam(A.daerah[dr], x, y); if (this.lalu['di' + dr] && !di) for (const s of this.catat.S.values()) if (s.status === 'dibawa' && s.m.jenis === jenis && !s.keluar) { s.keluar = true; if (++this.keluar[jenis] > this.masuk[bahan]) { s.lebih = true; this.pelanggaran++; this.kabar(`${NAMA[jenis]()} ke-${this.keluar[jenis]} dibawa keluar, padahal baru ${this.masuk[bahan]} beanbag ${bahan} masuk. Tidak dihitung.`, 'langgar') } } this.lalu['di' + dr] = di
    }
    const zona = didalam(A.launchpad, x, y) || A.pickup.some(z => Math.abs(x - z.x) < 1.15 && Math.abs(y - z.y) < 1.15)
    this.sekali('lantai', 'Drone menyentuh lantai di luar launchpad dan zona pickup', d.dilantai && !zona)
    this.sekali('atas', 'Drone lebih tinggi dari dinding', lebihTinggi(d) > 0)
    this.sekali('seret', 'Payload diseret di luar zona pickup', d.dilantai && !zona && d.dekat.some(m => m.sisi !== null) && Math.hypot(d.k.v[0], d.k.v[1]) > .05)
    const rusak = d.D.utuh.some(u => u < 1) || miring(d.k.q).some(m => Math.abs(m) > 100), berhenti = Math.hypot(...d.k.v) < .1 && (d.dilantai || rusak); this.jatuh = rusak && berhenti ? this.jatuh + dt : 0
    if (this.jatuh > 1.5) { if (dalam) this.kabar('Drone jatuh di pantry. Boleh diambil dan diperbaiki, lalu mulai lagi dari launchpad.', 'langgar'); else this.kabar(`Drone jatuh di luar pantry dan tidak boleh diambil sampai misi selesai.`, 'langgar'); if (!dalam && ++this.drone > this.cadangan) return this.akhiri('Semua drone jatuh'); if (dalam) this.t += GANTI_BATERAI; this.ulang(1); if (!dalam) this.kabar(`Memakai drone ke-${this.drone} dari ${this.cadangan}`) }
    if (this.meja.length ? this.terisi === this.meja.length : this.masuk.hijau + this.masuk.merah === 12) return this.akhiri(this.meja.length ? 'Semua meja saji lengkap' : 'Semua beanbag masuk')
    if (this.t >= LAMA) this.akhiri('Waktu 15 menit habis')
  }
  payload(apa, m, i) {
    const n = NAMA[m.jenis](m), s = this.catat.S.get(m.id)
    if (apa === 'ambil') { const z = this.d.arena.pickup.some(z => z.jenis === m.jenis && Math.abs(i.x - z.x) < 1.15 && Math.abs(i.y - z.y) < 1.15); if (!z) { s.luar = true; this.pelanggaran++; this.kabar(`${n} diambil di luar zona pickup. Tidak dihitung.`, 'langgar') } else this.kabar(`${n} terambil di sisi ${m.sisi ? 'kanan' : 'kiri'}${this.d.seret?.(m) > 0 ? ', tapi duduknya terlalu rendah: akan terseret di lantai saat mendarat. Dorong lurus sampai mentok sebelum naik' : ''}`) }
    if (apa === 'lepas') { if (!i.udara) this.kabar(`${n} dilepas saat drone di lantai. Tidak dihitung.`, 'langgar'); else if (i.bareng) this.kabar('Dua payload lepas bersamaan. Yang kedua tidak dihitung.', 'langgar') }
    if (apa !== 'diam') return
    const k = i.kotak, sah = s.dariUdara && !s.bareng && !s.luar && !s.lebih; if (!k) { if (s.dariUdara && !this.d.arena.pickup.some(z => Math.abs(i.x - z.x) < 1.15 && Math.abs(i.y - z.y) < 1.15)) this.kabar(`${n} jatuh di luar kotak`, 'meleset'); return }
    if (!sah) return this.kabar(`${n} masuk kotak, tetapi tidak dihitung`, 'meleset')
    if (m.jenis === 'beanbag') { if (k.terima !== m.warna) return this.kabar(`${n} masuk kotak yang salah`, 'meleset'); this.masuk[m.warna]++; this.poinAkhir = this.t; return this.kabar(`${n} masuk, +1. Boleh mengambil ${this.masuk[m.warna]} ${m.warna === 'hijau' ? 'bola' : 'kubus'}.`, 'poin') }
    const e = k.no && this.meja[k.no - 1]; if (!e) return this.kabar(`${n} masuk kotak yang salah`, 'meleset')
    if (e.isi || e.minta !== m.jenis) return this.kabar(`Meja ${k.no} ${e.isi ? 'sudah terisi' : 'tidak meminta ' + m.jenis}`, 'meleset')
    e.isi = true; this.poinAkhir = this.t; this.kabar(`${n} di meja ${k.no}, +2. Pesanan meja lengkap, +2`, 'poin')
  }
  /** Baterai baru dari regu di pantry. Hanya bisa saat drone di lantai pantry dan motor mati; jam misi tetap berjalan. */
  gantiBaterai() { const { d } = this; if (this.selesai) return ''; if (!this.diPantry()) return 'Ganti baterai hanya bisa di pantry.'; if (!d.dilantai || d.D.fc.arm) return 'Mendarat dan matikan arm dulu.'; this.t += GANTI_BATERAI; this.ulang(1); this.kabar(`Baterai diganti, ${GANTI_BATERAI} detik terpakai`); return '' }
  ulang(isi) { this.d.taruh(...this.d.arena.mulai, { isi }); this.sisiGaris = this.diPantry(); this.jatuh = 0; for (const s of this.catat.S.values()) if (s.status === 'dibawa') s.status = 'gugur' }
  akhiri(sebab) { this.selesai = { sebab, poin: this.poin, waktu: Math.min(this.t, LAMA), poinAkhir: this.poinAkhir, perjalanan: Math.min(this.perjalanan, PERJALANAN), pelanggaran: this.pelanggaran, meja: this.terisi, hijau: this.masuk.hijau, merah: this.masuk.merah }; this.kabar(`Misi selesai: ${sebab}. ${this.poin} poin.`, 'poin') }
}

// ---------------------------------------------------------------- latihan pendek
const rata = a => a.reduce((s, v) => s + v, 0) / (a.length || 1), cm = v => `${Math.round(v * 100)} cm`, det = v => `${v.toFixed(1).replace('.', ',')} detik`
/** Menaruh payload langsung menempel di bay, hanya untuk latihan drop. */
export function isiBay(d, jenis, sisi, warna = 'hijau') {
  const h = arah(d.k.q), [x, y] = d.k.o, c = Math.cos(h), n = Math.sin(h), a = -.0277, b = (sisi ? -1 : 1) * .0505, m = d.buatPayload({ jenis, warna, x: 0, y: 0, arah: 0 }); for (const B of [m.B, m.C]) { B.setTranslation({ x: x + c * a - n * b, y: y + n * a + c * b, z: .001 }, true); B.setRotation({ x: 0, y: 0, z: Math.sin(h / 2), w: Math.cos(h / 2) }, true) } d.muat.push(m); return m
}
const baru = (d, u) => { u.catat = new Pencatat(d) }, cocok = (m, k) => m.jenis === 'beanbag' ? k.terima === m.warna : k.terima === 'saji' && (k.minta ?? m.jenis) === m.jenis
/** Mengambil dua payload sejenis, satu di tiap sisi. Teksnya mengikuti keadaan drone: langkah yang paling mudah terlewat adalah mematikan motor sebelum memakai roda. */
const ambil = (id, jenis, sebut, bidik) => ({
  id, jenis, nama: `Mengambil dua ${sebut}`, arena: 'lapangan', petunjuk: `Mendarat di tengah zona payload, lalu matikan arm supaya roda tidak selip. ${bidik} Maju dengan roda sampai berbunyi klik dan drone tertahan. Ambil dua, satu di tiap sisi, lalu arm lagi dan naik ke 0,5 m.`,
  mulai: baru, tiap(d, u, dt) {
    u.catat.langkah(dt, () => { }); const n = [...u.catat.S.values()].filter(s => s.m.sisi !== null).length, [x, y, z] = d.k.o, Z = d.arena.pickup[0], arm = d.D.fc.arm, dekat = Math.hypot(x - Z.x, y - Z.y) < 1.5, tiba = d.dilantai && dekat; u.t2 = n === 2 && z > .5 ? (u.t2 ?? 0) + dt : 0
    if (u.t2 > 2) return { selesai: true, nilai: Math.max(10, 100 - Math.max(0, u.t - 25) * .8), rincian: `Dua ${sebut} terangkat dalam ${det(u.t - 2)}` }
    return { teks: `${n} dari 2 menempel, ${n === 2 ? `${arm ? '' : 'arm lagi dan '}naik ke 0,5 m` : !tiba ? 'mendarat di tengah zona payload' : arm ? 'matikan arm dulu' : 'dorong clip ke magnet dengan roda'}`, roda: n < 2 && tiba && !arm, maju: n / 2, tuju: n === 2 || dekat ? null : Z }
  }
})
/** kejutan: petunjuk pengganti saat arenanya dirahasiakan. Latihan tanpa petunjuk itu tidak punya mode kejutan. */
export const LATIHAN = [
  { id: 'melayang', nama: 'Melayang dan mendarat', arena: 'lapangan', petunjuk: 'Naik, lalu diam 15 detik di atas tengah lingkaran payload setinggi 0,6 sampai 1,2 m. Sesudah itu mendarat tepat di tengah.',
    mulai: (d, u) => { u.tahan = u.v = u.vz = 0; u.J = [] },
    tiap(d, u, dt) {
      const [x, y, z] = d.k.o, r = Math.hypot(x, y), tinggi = z - .11
      if (u.tahan < 15) { if (r < .6 && tinggi > .5 && tinggi < 1.35) { u.tahan += dt; u.J.push(r) } else u.tahan = Math.max(0, u.tahan - dt * .5); return { teks: `Diam di tengah: ${u.tahan.toFixed(0)} dari 15 detik`, maju: u.tahan / 15 } }
      if (!d.dilantai) { u.v = d.k.v[2]; u.turun = 0; return { teks: 'Sekarang mendarat di tengah lingkaran', maju: 1 } }
      if (!u.turun) u.vz = Math.min(u.vz, u.v); u.turun = (u.turun ?? 0) + dt;                                             // sentuhan terkeras, supaya pantulan kecil sesudahnya tidak menghapusnya
      if (u.turun < 1) return { teks: 'Tahan', maju: 1 }
      const g = rata(u.J); return { selesai: true, nilai: Math.max(0, 100 - 60 * g - 80 * r - 15 * Math.max(0, -u.vz - .4)), rincian: `Rata-rata geser ${cm(g)}, mendarat ${cm(r)} dari tengah, laju turun ${(-u.vz).toFixed(1).replace('.', ',')} m/s` }
    } },
  ambil('ambil', 'beanbag', 'beanbag', 'Luruskan clip hitamnya dengan tengah bay.'),
  ambil('ambil-kubus', 'kubus', 'kubus', 'Luruskan clip hitamnya dengan tengah bay, bukan kubusnya.'),
  ambil('ambil-bola', 'bola', 'bola', 'Bola hampir selebar bay, jadi beri jarak yang sama di kiri dan kanannya.'),
  { id: 'drop', nama: 'Drop ke kotak 1,4 m dan 0,7 m', arena: 'lapangan', petunjuk: 'Bay sudah terisi. Jatuhkan beanbag di kiri ke kotak hijau besar dan bola di kanan ke meja kecil merah. Lakukan dua putaran; kembali ke launchpad untuk isi ulang.', kejutan: 'Isi bay dan letak kotak berganti. Isi bay disebut saat mulai, kotaknya cari sendiri: beanbag ke kotak besar yang sewarna, bola ke meja kecil merah, kubus ke meja kecil hijau. Dua putaran; kembali ke launchpad untuk isi ulang.',
    mulai(d, u) { u.putaran = 0; u.H = []; this.isiUlang(d, u) }, isiUlang(d, u) { d.susun([]); d.taruh(...d.arena.mulai); u.isi = (d.arena.rahasia ? [0, 1].map(() => [['beanbag', 'hijau'], ['beanbag', 'merah'], ['bola', 'putih'], ['kubus', 'putih']][Math.floor(d.r() * 4)]) : [['beanbag', 'hijau'], ['bola', 'putih']]).map(([j, w], s) => { const m = isiBay(d, j, s, w); return `${s ? 'kanan' : 'kiri'} ${NAMA[j](m).toLowerCase()}` }).join(', '); baru(d, u); u.jatuh = 0; u.kabar = null; u.putaran++ },          // isi bay tidak terlihat dari kamera FPV, jadi harus disebut
    tiap(d, u, dt) {
      u.catat.langkah(dt, (apa, m, i) => { if (apa !== 'diam') return; const T = d.arena.drop.filter(k => cocok(m, k)), e = Math.min(...T.map(k => Math.hypot(i.x - k.x, i.y - k.y))), ok = i.kotak && T.includes(i.kotak); u.H.push({ ok, e }); u.jatuh++; u.kabar = ok ? `Masuk, ${cm(e)} dari tengah` : i.kotak ? 'Salah kotak' : `Meleset, ${cm(e)} dari tengah kotak` })
      if (u.jatuh === 2) { if (u.putaran === 2) { const n = u.H.filter(h => h.ok).length; return { selesai: true, nilai: n * 25 - Math.min(20, rata(u.H.map(h => h.e)) * 20) + Math.max(0, 5 - (u.t - 60) / 12), rincian: `${n} dari 4 masuk, rata-rata ${cm(rata(u.H.map(h => h.e)))} dari tengah, ${det(u.t)}` } } if (d.dilantai && didalam(d.arena.launchpad, d.k.o[0], d.k.o[1])) this.isiUlang(d, u); return { teks: `${u.kabar}. Kembali ke launchpad dan mendarat.`, maju: .5 } }
      return { teks: d.arena.rahasia ? `${u.kabar ? u.kabar + '. Isi bay tadi: ' : `Putaran ${u.putaran} dari 2: `}${u.isi}` : u.kabar ?? `Putaran ${u.putaran} dari 2: kiri ke kotak hijau besar, kanan ke meja kecil merah`, maju: (u.H.length) / 4 }
    } },
  { id: 'drop-diam', nama: 'Drop satu sisi, lalu tahan diam', arena: 'lapangan', petunjuk: 'Satu beanbag menempel di sisi kiri. Naik ke 1 m di atas kotak hijau, lepaskan, lalu jaga drone tetap di tempat selama 4 detik. Drone akan naik dan bergoyang karena beratnya berubah.',
    mulai(d, u) { d.susun([]); u.A = isiBay(d, 'beanbag', 0, 'hijau'); baru(d, u) },
    tiap(d, u, dt) {
      u.catat.langkah(dt, (apa, m, i) => { if (apa === 'lepas') { u.p = [...d.k.o]; u.H = 0; u.G = 0; u.M = 0; u.s = 0; u.udara = i.udara } }); if (!u.p) return { teks: 'Bawa ke atas kotak hijau, lalu lepaskan', maju: 0 }
      if (d.dilantai && u.s < 4) return { selesai: true, nilai: 0, rincian: 'Drone menyentuh lantai sebelum 4 detik' }
      u.s += dt; u.H = Math.max(u.H, Math.abs(d.k.o[2] - u.p[2])); u.G = Math.max(u.G, Math.hypot(d.k.o[0] - u.p[0], d.k.o[1] - u.p[1])); u.M = Math.max(u.M, ...miring(d.k.q).map(Math.abs))
      if (u.s < 4) return { teks: `Tahan diam: ${u.s.toFixed(0)} dari 4 detik`, maju: u.s / 4 }
      const k = u.catat.dalamKotak(u.A.B.worldCom()); return { selesai: true, nilai: Math.max(0, 100 - 110 * u.H - 50 * u.G - (k ? 0 : 25)), rincian: `Berubah tinggi ${cm(u.H)}, bergeser ${cm(u.G)}, miring ${u.M.toFixed(0)} derajat, beanbag ${k ? 'masuk' : 'meleset'}` }
    } },
  { id: 'rute', nama: 'Rute labirin', arena: 'pilihan', petunjuk: 'Terbang dari launchpad ke semua kotak drop mengikuti urutan yang disebut, lalu kembali dan mendarat di launchpad. Menyentuh dinding menambah 10 detik.', kejutan: 'Labirinnya belum dikenal. Cari kotak hijau, kotak merah, dan meja saji, urutannya bebas, lalu kembali dan mendarat di launchpad. Menyentuh dinding menambah 10 detik.',
    mulai(d, u) { const A = d.arena, D = A.drop.filter(k => !k.no), S = A.drop.filter(k => k.no); u.titik = [...D.map(k => ({ x: k.x, y: k.y, r: 1.3, n: `kotak ${k.terima}` })), ...(S.length ? [{ x: rata(S.map(k => k.x)), y: rata(S.map(k => k.y)), r: 1.6, n: 'meja saji' }] : [])].slice(0, 4); if (!A.daerah.saji) u.titik.sort((a, b) => Math.hypot(a.x - A.mulai[0], a.y - A.mulai[1]) - Math.hypot(b.x - A.mulai[0], b.y - A.mulai[1])); u.i = 0; u.sentuh = 0; u.jeda = 0 },
    tiap(d, u, dt) {
      const [x, y] = d.k.o, A = d.arena, T = u.titik, R = A.rahasia; u.jeda = Math.max(0, u.jeda - dt); if (['dinding', 'jaring'].includes(d.sentuhLain) && !u.jeda) { u.sentuh++; u.jeda = 2 }
      const j = T.findIndex((p, j) => (R ? j >= u.i : j === u.i) && Math.hypot(x - p.x, y - p.y) < p.r && !A.dinding.some(s => silang(s, x, y, p.x, p.y))); if (j >= 0) { [T[u.i], T[j]] = [T[j], T[u.i]]; u.i++ }
      if (u.i < T.length) return { teks: R ? `${u.i} dari ${T.length} tempat drop ketemu${u.i ? ': ' + T.slice(0, u.i).map(p => p.n).join(', ') : ''}` : `${u.i + 1} dari ${T.length + 1}: menuju ${T[u.i].n}`, maju: u.i / (T.length + 1), tuju: T[u.i] }
      if (d.dilantai && didalam(d.arena.launchpad, x, y)) { const t = u.t + 10 * u.sentuh; return { selesai: true, nilai: Math.max(5, 100 - Math.max(0, t - 45) * (R ? .25 : .6)), rincian: `${det(u.t)}, menyentuh dinding ${u.sentuh} kali` } }
      return { teks: 'Kembali ke launchpad dan mendarat', maju: u.i / (T.length + 1), tuju: { x: A.mulai[0], y: A.mulai[1], n: 'launchpad' } }
    } },
  { id: 'baterai', nama: 'Pulang dengan baterai tinggal sedikit', arena: 'pilihan', isi: .07, petunjuk: 'Drone ada di daerah paling jauh dengan baterai hampir habis. Pulang ke launchpad dan mendarat. Tenaga makin lemah: naikkan gas pelan-pelan dan jangan terbang tinggi.',
    mulai(d, u) { const A = d.arena, k = A.drop.filter(k => k.no).at(-1) ?? A.drop.at(-1) ?? { x: 0, y: 0 }, S = A.daerah.saji, [dx, dy] = S ? [[0, -1.05], [0, 1.05], [1.05, 0], [-1.05, 0]].find(([u, v]) => didalam([S[0] + .4, S[1] + .4, S[2] - .4, S[3] - .4], k.x + u, k.y + v) && !A.drop.some(q => Math.max(Math.abs(q.x - k.x - u), Math.abs(q.y - k.y - v)) < .65)) ?? [0, -1.05] : [1.2, 0], x = k.x + dx, y = k.y + dy; d.taruh(x, y, Math.atan2(A.mulai[1] - y, A.mulai[0] - x), { isi: .07 }) },
    tiap(d, u) { const [x, y] = d.k.o, rumah = didalam(d.arena.launchpad, x, y); if (d.dilantai && rumah) return { selesai: true, nilai: Math.max(20, 60 + 40 * Math.max(-1, Math.min(1, d.D.bat.isi / .015)) - 10 * Math.max(0, -d.k.v[2] - 1)), rincian: `Sampai dalam ${det(u.t)}, sisa baterai ${Math.max(0, d.D.bat.isi * 100).toFixed(1).replace('.', ',')}%` }; if (d.dilantai && u.t > 3 && d.D.bat.isi < -.005) return { selesai: true, nilai: 0, rincian: 'Baterai habis sebelum sampai' }; return { teks: `${d.D.bat.V.toFixed(1).replace('.', ',')} volt. Pulang ke launchpad.`, maju: 0, tuju: { x: d.arena.mulai[0], y: d.arena.mulai[1], n: 'launchpad' } } } }
]
export class Latihan {
  constructor(d, id) { this.d = d; this.L = LATIHAN.find(l => l.id === id); this.u = { t: 0 }; this.L.mulai?.(d, this.u); this.mulai = false; this.hasil = null; this.petunjuk = d.arena.rahasia && this.L.kejutan || this.L.petunjuk; this.kini = { teks: this.petunjuk, maju: 0 }; this.rusak = 0; this.atas = 0 }
  langkah(dt = .01) {
    if (this.hasil) return; this.mulai ||= this.d.D.fc.arm; if (!this.mulai) return; this.u.t += dt; const k = this.kini = this.L.tiap(this.d, this.u, dt) ?? this.kini, h = lebihTinggi(this.d); if (h > 0 && !this.tinggi) this.atas++; this.tinggi = h > (this.tinggi ? -.1 : 0)
    if (k.selesai) { this.hasil = { nilai: Math.round(Math.min(100, Math.max(0, k.nilai - 10 * this.atas))), rincian: k.rincian + (this.atas ? `, ${this.atas} kali lebih tinggi dari dinding (dikurangi ${10 * this.atas})` : ''), waktu: this.u.t }; return }
    this.rusak = this.d.D.utuh.some(u => u < 1) || miring(this.d.k.q).some(m => Math.abs(m) > 100) ? this.rusak + dt : 0; if (this.rusak > 2) this.hasil = { nilai: 0, rincian: 'Drone jatuh', waktu: this.u.t }
  }
}
