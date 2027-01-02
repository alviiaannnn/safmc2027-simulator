// Sambungan ke program pickup semi-otonom. Hanya dipakai bila halaman ini dibuka lewat `pickup.py --simulator`, yang mengisi window.PICKUP.
// Gambar FPV dikirim ke program itu. Jawabannya denyut kanal 6 dan 7, sama dengan yang dibuat ESP32 di drone asli, dan kotak di sekeliling tiap clip yang dilihatnya.
import { DT, SISI } from './dunia.js'

const KOSONG = { kotak: [], kanal: [1500, 1500], bay: {}, langkah: 'SIAGA', pesan: '', fps: 0, oto: { arahan: '', awas: '' } }, elemen = (nama, isi) => Object.assign(document.createElement(nama), isi)
const perintah = (jalur, isi = {}) => fetch('/' + jalur, { method: 'POST', headers: { 'X-Pickup': '1' }, body: JSON.stringify(isi) }).catch(() => { })

/** Halaman milik program pickup untuk mengisi kombinasi meja saji dan melihat tahap misinya. Tingginya diatur halaman itu sendiri, dan tiap perubahan dikirim ke sini. */
export const SETELAN = '<iframe src="/atur" title="Misi ronda"></iframe>'

/** Menggambar layar. foto: FPV-nya juga dipotret, tanpa tiang sasaran latihan, dan juga saat pilot melihat dari kamera lain. */
const gambarFoto = (tampil, dunia, dt, lihat, foto) => {
  const polos = lihat.mode === 'fpv' && !lihat.sasaran; if (foto && !polos) { tampil.gambar(dunia, 0, { mode: 'fpv', tunda: lihat.tunda }); foto(tampil.kanvas) }
  tampil.gambar(dunia, dt, lihat); if (foto && polos) foto(tampil.kanvas)
}

/** Isi benang kerja yang mengubah gambar ke JPEG lalu mengirimnya bersama waktunya di simulator. canvas.toBlob di halaman menunggu browser menganggur; di laptop yang sibuk itu 0,15 sampai 0,3 detik. Kembalinya: jawaban program, 1 bila jawabannya kosong, 0 bila gagal. */
const PENGIRIM = `const c = new OffscreenCanvas(960, 540), k = c.getContext('2d'); onmessage = async ({ data: [g, t, ke] }) => { k.drawImage(g, 0, 0, 960, 540); g.close(); let r; try { r = await fetch(ke, { method: 'POST', headers: { 'X-Waktu': t, 'X-Pickup': '1' }, body: await c.convertToBlob({ type: 'image/jpeg', quality: .85 }) }); r = r.ok && await r.json().catch(() => 1) } catch { r = 0 } postMessage(r) }`
const pengirim = selesai => Object.assign(new Worker(URL.createObjectURL(new Blob([PENGIRIM]))), { onmessage: e => selesai(e.data) })
/** Selama program mengemudi, waktu di simulator paling banyak maju sekian detik per gambar. Laptop yang lambat membuat drone bergerak lebih pelan, bukan berjalan tanpa kendali. */
const MAJU = .12

/** Program pemetaan labirin, `langsung.py --simulator`, yang mengisi window.PETA. FPV dikirim 30 kali per detik beserta waktunya di simulator; tidak ada yang kembali ke sini. */
export class Pemetaan {
  constructor() {
    this.t = -1; this.n = 0; this.kabar = []; this.kerja = pengirim(d => { this.n--; this.kabar = d ? [] : [['langgar', 'Program pemetaan tidak menjawab']] })
    document.querySelector('#statusRadio').before(elemen('div', { className: 'kabar baik', textContent: 'Tersambung ke program pemetaan. Selama Anda terbang, denahnya tergambar di jendela "Memetakan".' }))
  }
  gambar(tampil, dunia, dt, lihat) { const t = dunia.t; gambarFoto(tampil, dunia, dt, lihat, (t < this.t || t - this.t > .0325) && this.n < 4 && (kanvas => this.potret(kanvas, t))) }          // lebih dari 4 menunggu: programnya kewalahan, gambar ini dilewati
  async potret(kanvas, t) { this.t = t; this.n++; const g = await createImageBitmap(kanvas); this.kerja.postMessage([g, t, location.origin + '/foto'], [g]) }
}

export class Sambungan {
  /** dunia: fungsi yang memberi dunia sekarang. kabari(jenis, teks): tulisan sebentar di tengah layar. */
  constructor(dunia, kabari) {
    Object.assign(this, { dunia, kabari, d: KOSONG, t: -1e9, sibuk: 0, w: Date.now() / 1000, putus: false, jalan: false, diambil: false, arm: false, menyala: false, K: new Map(), kerja: pengirim(d => this.jawab(d)) }); document.documentElement.classList.add('sambung')
    this.batalkan = elemen('button', { className: 'tombol utama', textContent: 'Batal (X)', hidden: true, onclick: () => this.batal() }); this.layar = elemen('div', { id: 'pickup', onmousedown: e => e.preventDefault() }); this.layar.append(this.batalkan); document.querySelector('#hud').append(this.layar)          // preventDefault: tombol yang diklik tidak difokus, jadi spasi tetap untuk arm
    document.querySelector('#statusRadio').before(elemen('div', { className: 'kabar baik', textContent: 'Tersambung ke program pickup. Kombinasi meja saji menjadi misinya. Di tiap zona pickup Anda cukup mendarat dan menekan T, atau menyalakan saklar trainer.' })); addEventListener('message', e => { if (e.origin === location.origin && e.data.oto) this.oto = e.data.oto })
    const b = elemen('button', { textContent: 'Pickup' }), h = elemen('section', { innerHTML: '<p class="kecil">Kombinasi meja saji yang diisi di sini, atau di arahan misi, terus dipakai sampai diganti. Kalau Kejutan mengacak meja saji, tiap misi mendapat kombinasi baru.</p>' + SETELAN, hidden: true }); b.dataset.hal = h.dataset.isi = 'pickup'; document.querySelector('nav button').after(b); document.querySelector('main').append(h)
  }
  /** Program sedang mengemudikan roda dan pilot belum mengambil alih. */
  get aktif() { return this.jalan && !this.diambil && performance.now() - this.t < 1500 }
  /** Langkah fisika yang masih boleh dijalankan sebelum jawabannya datang. */
  get jatah() { return this.aktif && this.sibuk ? Math.max(0, Math.round((this.wf + MAJU - this.w) / DT)) : 60 }

  // ------------------------------------------------------------ gambar ke program, jawabannya kembali
  gambar(tampil, dunia, dt, lihat) { this.mode = lihat.mode; gambarFoto(tampil, dunia, dt, lihat, !this.sibuk && (kanvas => this.potret(kanvas))) }
  /** w: waktu simulator, dari semua penerbangan. Mulainya dari jam laptop, jadi tidak pernah mundur walau halaman dimuat ulang. */
  potret(kanvas) { this.sibuk = performance.now(); this.wf = this.w; createImageBitmap(kanvas).then(g => this.kerja.postMessage([g, this.wf, location.origin + '/simulator'], [g]), () => this.jawab(0)) }
  async jawab(d) { if (d?.kanal) this.terima(d); else { this.putus = true; await new Promise(o => setTimeout(o, 500)) } this.sibuk = 0 }
  terima(d) {
    const lama = this.d.pesan; if (d.pesan === 'Video tidak masuk') d.pesan = lama; this.d = d = { ...KOSONG, ...d }; this.t = performance.now(); this.putus = false          // "Video tidak masuk": keadaan dari sebelum gambar ini, misalnya selama jeda
    this.jalan = d.langkah !== 'SIAGA' || /^Kalibrasi (roda|bay)/.test(d.pesan); if (!this.jalan) this.diambil = false
    if (!this.jalan && d.pesan !== lama && !['', 'Pilih clip'].includes(d.pesan)) this.kabari(d.pesan.startsWith('Berhasil') ? 'poin' : 'meleset', 'Pickup: ' + (d.oto.awas ? d.pesan.replace(d.oto.awas + '. ', '') : d.pesan))          // peringatan salah tempat sudah tertulis di layar
    if (!this.jalan) SISI.filter(n => n in d.bay).forEach((sisi, s) => { const D = this.dunia(), isi = D.tarik[s] < .5 && D.muat.some(m => m.sisi === s); if (d.bay[sisi] !== isi) perintah('bay', { sisi, isi, lantai: D.dilantai }) })          // di drone asli: dari sakelar magnet di radio yang tersambung USB, atau operator yang menandainya. Magnet yang ditarik tidak menahan apa pun, walau payload yang baru jatuh masih menyentuh dindingnya
    this.batalkan.hidden = !this.aktif; this.kotak()
  }
  kotak() {
    const ada = new Set(); for (const k of this.mode === 'fpv' ? this.d.kotak : []) {
      ada.add(k.id); let b = this.K.get(k.id); if (!b) { b = elemen('button', { onpointerdown: () => this.pilih(k.id), tabIndex: -1 }); b.append(elemen('span')); this.K.set(k.id, b); this.layar.append(b) }          // tombol dipakai ulang per nomor supaya klik tidak hilang saat gambar berganti
      b.className = 'k' + (k.pilih ? ' dipilih' : k.saran || k.urut ? ' saran' : '') + (k.depan ? '' : ' samping'); b.style.cssText = `left:${k.x / 12.8}%;top:${k.y / 7.2}%;width:${k.w / 12.8}%;height:${k.h / 7.2}%`; b.firstChild.textContent = (k.urut ? `${['pertama', 'kedua', 'ketiga'][k.urut[0] - 1]} ke ${k.urut[1]}\n` : '') + `${k.id} · ${k.warna} · ${Math.round(k.jarak / 10)} cm`
    }
    for (const [id, b] of this.K) if (!ada.has(id)) { b.remove(); this.K.delete(id) }
  }

  // ------------------------------------------------------------ pilot
  pilih(id) { this.dunia().dilantai ? perintah('pilih', { id }) : this.kabari('meleset', 'Mendarat dulu, baru pilih payload') }
  batal() { if (!this.aktif) return; this.diambil = true; this.batalkan.hidden = true; perintah('batal') }
  /** Tombol T: program mengambil yang diminta misi, paling banyak satu payload tiap bay. Ditekan lagi: berhenti. */
  trainer() { if (this.aktif) this.batal(); else if (this.dunia().dilantai) perintah('trainer', { nyala: true }); else this.kabari('meleset', 'Mendarat dulu, baru tekan trainer') }
  /** Saklar trainer di radio. Seperti di drone asli: baru berlaku sesudah motor mati, dan mematikannya berarti pilot mengambil alih. */
  saklar(nyala) { if (!nyala) { if (this.menyala) this.batal(); this.menyala = false } else if (!this.menyala && this.dunia().dilantai) { this.menyala = true; this.aktif || this.trainer() } }
  /** Penerbangan dimulai, atau kembali ke menu bila tanpa arena: misinya dari awal. meja: kombinasi warna meja saji, kosong selama pilot belum tahu. Di arena yang payloadnya hanya satu jenis, trainer selalu mengisi semua bay dengan itu. */
  ronda(arena, meja) { const bay = this.dunia().cfg.bay; const J = new Set(arena?.pickup.map(z => z.jenis)), [j] = J; perintah('ronda', { bay, latihan: J.size !== 1 ? null : (j === 'beanbag' ? ['merah', 'hijau', 'merah'] : [j, j, j]).slice(0, bay), ulang: true, ...(J.size > 1 && { meja }) }) }
  /** Drone di simulator berganti: programnya memakai sistem 2 atau 3 payload yang sesuai. */
  drone(bay) { perintah('ronda', { bay }) }
  /** Keenam meja baru saja terlihat kamera. */
  kombinasi(meja) { perintah('ronda', { latihan: null, meja }) }
  /** Warna meja tiap payload menurut panel itu. */
  get warna() { return this.oto && Object.fromEntries(Object.entries(this.oto.lanjut).map(([w, j]) => [j, w])) }
  tombol(e) { const id = e.key === 'Enter' ? this.d.kotak.find(k => k.saran)?.id : +e.key; if (e.code === 'KeyX') this.batal(); else if (e.code === 'KeyT') this.trainer(); else if (this.d.kotak.some(k => k.id === id)) this.pilih(id) }
  /** Tiap langkah fisika. Selama program mengemudi, kanal roda miliknya. Pilot yang menyentuh kendali roda atau menyalakan motor langsung mengambil alih; di drone asli: mematikan sakelar trainer. */
  roda(ch, arm) {
    this.w += DT; this.saklar(ch[9] > 1600 && !arm); const naik = arm && !this.arm; this.arm = arm; if (!this.aktif) return; if (naik || Math.abs(ch[5] - 1500) > 60 || Math.abs(ch[6] - 1500) > 60) return this.batal();
    [ch[5], ch[6]] = this.d.kanal
  }
  /** Tulisan di tengah layar: [kelas, teks]. Bila ada, menggantikan petunjuk latihan supaya payload di depan drone tidak tertutup tulisan. */
  get kabar() {
    if (this.putus || (this.sibuk && performance.now() - this.sibuk > 1500)) return [['langgar', 'Program pickup tidak menjawab']]
    const { arahan, awas } = this.d.oto; if (this.aktif) return [['', 'Pickup: ' + this.d.pesan]]; if (!this.dunia().dilantai || !this.d.kotak.length) return []
    return awas ? [['langgar', awas]] : this.mode === 'fpv' && /ambil/i.test(arahan) ? [['', `T atau saklar trainer: ${arahan}`]] : []
  }
}
