// Sambungan ke program pickup semi-otonom. Hanya dipakai bila halaman ini dibuka lewat `pickup.py --simulator`, yang mengisi window.PICKUP.
// Gambar FPV dikirim ke program itu. Jawabannya denyut kanal 6 dan 7, sama dengan yang dibuat ESP32 di drone asli, dan kotak di sekeliling tiap clip yang dilihatnya.
const KOSONG = { kotak: [], kanal: [1500, 1500], bay: { kiri: false, kanan: false }, langkah: 'SIAGA', pesan: '', fps: 0 }, elemen = (nama, isi) => Object.assign(document.createElement(nama), isi)
const kirim = (jalur, isi) => fetch('/' + jalur, { method: 'POST', headers: { 'X-Pickup': '1' }, body: isi instanceof Blob ? isi : JSON.stringify(isi) }), perintah = (jalur, isi = {}) => kirim(jalur, isi).catch(() => { })

/** Menggambar layar. foto: FPV-nya juga dipotret, tanpa tiang sasaran latihan, dan juga saat pilot melihat dari kamera lain. */
const gambarFoto = (tampil, dunia, dt, lihat, foto) => {
  const polos = lihat.mode === 'fpv' && !lihat.sasaran; if (foto && !polos) { tampil.gambar(dunia, 0, { mode: 'fpv', tunda: lihat.tunda }); foto(tampil.kanvas) }
  tampil.gambar(dunia, dt, lihat); if (foto && polos) foto(tampil.kanvas)
}

/** Isi benang kerja yang mengubah gambar ke JPEG lalu mengirimnya. canvas.toBlob di halaman menunggu browser menganggur; di laptop yang sibuk itu 0,15 sampai 0,3 detik. */
const PENGIRIM = `const c = new OffscreenCanvas(960, 540), k = c.getContext('2d'); onmessage = async ({ data: [g, t, ke] }) => { k.drawImage(g, 0, 0, 960, 540); g.close(); let r; try { r = await fetch(ke, { method: 'POST', headers: { 'X-Waktu': t }, body: await c.convertToBlob({ type: 'image/jpeg', quality: .85 }) }) } catch { } postMessage(!!r?.ok) }`

/** Program pemetaan labirin, `langsung.py --simulator`, yang mengisi window.PETA. FPV dikirim 30 kali per detik beserta waktunya di simulator; tidak ada yang kembali ke sini. */
export class Pemetaan {
  constructor() {
    this.t = -1; this.n = 0; this.kabar = []; this.kerja = new Worker(URL.createObjectURL(new Blob([PENGIRIM]))); this.kerja.onmessage = e => { this.n--; this.kabar = e.data ? [] : [['langgar', 'Program pemetaan tidak menjawab']] }
    document.querySelector('#statusRadio').before(elemen('div', { className: 'kabar baik', textContent: 'Tersambung ke program pemetaan. Selama Anda terbang, denahnya tergambar di jendela "Memetakan".' }))
  }
  gambar(tampil, dunia, dt, lihat) { const t = dunia.t; gambarFoto(tampil, dunia, dt, lihat, (t < this.t || t - this.t > .0325) && this.n < 4 && (kanvas => this.potret(kanvas, t))) }          // lebih dari 4 menunggu: programnya kewalahan, gambar ini dilewati
  async potret(kanvas, t) { this.t = t; this.n++; const g = await createImageBitmap(kanvas); this.kerja.postMessage([g, t, location.origin + '/foto'], [g]) }
}

export class Sambungan {
  /** dunia: fungsi yang memberi dunia sekarang. kabari(jenis, teks): tulisan sebentar di tengah layar. */
  constructor(dunia, kabari) {
    Object.assign(this, { dunia, kabari, d: KOSONG, t: -1e9, sibuk: 0, putus: false, jalan: false, diambil: false, arm: false, K: new Map() }); document.documentElement.classList.add('sambung')
    this.batalkan = elemen('button', { className: 'tombol utama', textContent: 'Batal (X)', hidden: true, onclick: () => this.batal() }); this.layar = elemen('div', { id: 'pickup', onmousedown: e => e.preventDefault() }); this.layar.append(this.batalkan); document.querySelector('#hud').append(this.layar)          // preventDefault: tombol yang diklik tidak difokus, jadi spasi tetap untuk arm
    document.querySelector('#statusRadio').before(elemen('div', { className: 'kabar baik', textContent: 'Tersambung ke program pickup. Mendarat di dekat payload, lalu klik kotaknya: program itu yang mengemudikan roda.' }))
  }
  /** Program sedang mengemudikan roda dan pilot belum mengambil alih. */
  get aktif() { return this.jalan && !this.diambil && performance.now() - this.t < 1000 }

  // ------------------------------------------------------------ gambar ke program, jawabannya kembali
  gambar(tampil, dunia, dt, lihat) { this.mode = lihat.mode; gambarFoto(tampil, dunia, dt, lihat, !this.sibuk && (kanvas => this.potret(kanvas))) }
  potret(kanvas) {
    this.sibuk = performance.now(); kanvas.toBlob(async b => {
      try { const r = await kirim('simulator', b); if (!r.ok) throw Error(r.status); this.terima(await r.json()) } catch { this.putus = true; await new Promise(o => setTimeout(o, 500)) }
      this.sibuk = 0
    }, 'image/jpeg', .8)
  }
  terima(d) {
    const lama = this.d.pesan; if (d.pesan === 'Video tidak masuk') d.pesan = lama; this.d = d = { ...KOSONG, ...d }; this.t = performance.now(); this.putus = false          // "Video tidak masuk": keadaan dari sebelum gambar ini, misalnya selama jeda
    this.jalan = d.langkah !== 'SIAGA' || /^Kalibrasi (roda|bay)/.test(d.pesan); if (!this.jalan) this.diambil = false
    if (!this.jalan && d.pesan !== lama && !['', 'Pilih clip'].includes(d.pesan)) this.kabari(d.pesan.startsWith('Berhasil') ? 'poin' : 'meleset', 'Pickup: ' + d.pesan)
    if (!this.jalan) ['kiri', 'kanan'].forEach((sisi, s) => { const isi = this.dunia().muat.some(m => m.sisi === s); if (d.bay[sisi] !== isi) perintah('bay', { sisi, isi }) })          // di drone asli operator yang menandai bay sudah kosong
    this.batalkan.hidden = !this.aktif; this.kotak()
  }
  kotak() {
    const ada = new Set(); for (const k of this.mode === 'fpv' ? this.d.kotak : []) {
      ada.add(k.id); let b = this.K.get(k.id); if (!b) { b = elemen('button', { onpointerdown: () => this.pilih(k.id), tabIndex: -1 }); b.append(elemen('span')); this.K.set(k.id, b); this.layar.append(b) }          // tombol dipakai ulang per nomor supaya klik tidak hilang saat gambar berganti
      b.className = 'k' + (k.pilih ? ' dipilih' : k.saran ? ' saran' : '') + (k.depan ? '' : ' samping'); b.style.cssText = `left:${k.x / 12.8}%;top:${k.y / 7.2}%;width:${k.w / 12.8}%;height:${k.h / 7.2}%`; b.firstChild.textContent = `${k.id} · ${k.warna} · ${Math.round(k.jarak / 10)} cm`
    }
    for (const [id, b] of this.K) if (!ada.has(id)) { b.remove(); this.K.delete(id) }
  }

  // ------------------------------------------------------------ pilot
  pilih(id) { this.dunia().dilantai ? perintah('pilih', { id }) : this.kabari('meleset', 'Mendarat dulu, baru pilih payload') }
  batal() { if (!this.aktif) return; this.diambil = true; this.batalkan.hidden = true; perintah('batal') }
  tombol(e) { const id = e.key === 'Enter' ? this.d.kotak.find(k => k.saran)?.id : +e.key; if (e.code === 'KeyX') this.batal(); else if (this.d.kotak.some(k => k.id === id)) this.pilih(id) }
  /** Tiap langkah fisika. Selama program mengemudi, kanal roda miliknya. Pilot yang menyentuh kendali roda atau menyalakan motor langsung mengambil alih; di drone asli: mematikan sakelar trainer. */
  roda(ch, arm) {
    const naik = arm && !this.arm; this.arm = arm; if (!this.aktif) return; if (naik || Math.abs(ch[5] - 1500) > 60 || Math.abs(ch[6] - 1500) > 60) return this.batal();
    [ch[5], ch[6]] = performance.now() - this.t < 250 ? this.d.kanal : [1500, 1500]
  }
  /** Tulisan di tengah layar: [kelas, teks]. Bila ada, menggantikan petunjuk latihan supaya payload di depan drone tidak tertutup tulisan. */
  get kabar() {
    if (this.putus || (this.sibuk && performance.now() - this.sibuk > 1500)) return [['langgar', 'Program pickup tidak menjawab']]
    if (this.aktif) return [['', 'Pickup: ' + this.d.pesan]]; return this.mode === 'fpv' && this.dunia().dilantai && this.d.kotak.length && !(this.d.bay.kiri && this.d.bay.kanan) ? [['', 'Klik kotak payload atau tekan nomornya untuk mengambilnya']] : []
  }
}
