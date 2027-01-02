// Bahasa Betaflight: perintah CLI (dump, diff), kepala log, dan berkas Blackbox (.BBL). Nama, urutan, dan sandinya dari sumber Betaflight 2026.6.2, versi yang dipakai FC tim.
import { G, jepit } from './terbang.js'
const SUMBU = ['roll', 'pitch', 'yaw'], tiga = a => SUMBU.map(n => a.replace('*', n))

// ---------------------------------------------------------------- setelan
/** Setelan yang tidak ditiru simulator: [nilai di dump tim, nilai yang sama di kepala log]. Kalau suatu saat diubah, pemakai diberi tahu. */
const TAK_DITIRU = { rates_type: ['ACTUAL', 3], thrust_linear: ['0', 0], vbat_sag_compensation: ['0', 0], motor_output_limit: ['100', 100], throttle_limit_type: ['OFF', 0], deadband: ['0', 0], yaw_deadband: ['0', 0], thr_expo: ['0', 0], d_max_gain: ['0', 0], iterm_relax: ['RP', 1], iterm_relax_type: ['SETPOINT', 1], use_integrated_yaw: ['OFF', 0], tpa_mode: ['D', 1], dyn_idle_min_rpm: ['0', 0], acc_limit: ['0', 0], acc_limit_yaw: ['0', 0], dterm_notch_hz: ['0', 0], feedforward_transition: ['0', 0] }
/** Menyaring ke setelan yang dikenal simulator. mentah: {nama: teks}, letak: 0 = CLI, 1 = kepala log. */
function saring(mentah, acuan, letak) {
  for (const j of ['gyro_lpf1', 'dterm_lpf1']) if (+mentah[j + '_dyn_min_hz'] === 0 && mentah[j + '_static_hz'] != null) mentah[j + '_dyn_min_hz'] = mentah[j + '_dyn_max_hz'] = mentah[j + '_static_hz']          // saringan dinamis dimatikan: yang dipakai angka tetapnya
  const isi = {}; for (const k in mentah) if (k in acuan) { const v = mentah[k]; if (Array.isArray(acuan[k])) isi[k] = v; else if (v !== '' && Number.isFinite(+v)) isi[k] = +v }
  return { isi, asing: Object.entries(TAK_DITIRU).filter(([k, v]) => mentah[k] != null && String(mentah[k]).toUpperCase() !== String(v[letak])).map(([k]) => `${k} = ${mentah[k]}`) }
}
/** Membaca dump, diff, atau beberapa baris set. Yang dipakai adalah profile dan rateprofile yang terakhir dipilih di teks itu. */
export function bacaCLI(teks, acuan) {
  const S = { '': {} }, aktif = {}, servo = []; let di = '', m
  for (const b of teks.split(/\r?\n/).map(b => b.trim())) {
    if (m = b.match(/^(rate|battery_)?profile (\d)$/)) aktif[m[1] ?? ''] = di = b
    else if (m = b.match(/^set (\w+) *= *(.*)$/)) (S[di] ??= {})[m[1]] = m[2]
    else if ((m = b.match(/^aux \d+ ([01]) (\d+) (\d+) (\d+)/)) && +m[3] < +m[4]) S[''][m[1] === '1' ? 'angle' : 'arm'] ??= [+m[2] + 5, +m[3], +m[4]]
    else if (m = b.match(/^servo ([0-3]) (\d+) (\d+) (\d+) -?\d+ (\d+)/)) servo[m[1]] = [+m[2], +m[3], +m[4], +m[5] + 1]
    else if (m = b.match(/^feature (-?)AIRMODE$/)) S[''].airmode = m[1] ? 0 : 1
  }
  const s = { ...S[''], ...S[aktif.battery_], ...S[aktif['']], ...S[aktif.rate] }; if (servo.length) s.servo = acuan.servo.map((v, i) => servo[i] ?? v)
  for (const [k, n] of [['', 'profile'], ['rate', 'rateprofile']]) if (aktif[k]) s[n] = aktif[k].slice(-1); return saring(s, acuan, 0)
}
const BERTIGA = { ff_weight: tiga('f_*'), rc_rates: tiga('*_rc_rate'), rates: tiga('*_srate'), rc_expo: tiga('*_expo'), levelPID: ['angle_p_gain'], dterm_lpf1_dyn_hz: ['dterm_lpf1_dyn_min_hz', 'dterm_lpf1_dyn_max_hz'], gyro_lpf1_dyn_hz: ['gyro_lpf1_dyn_min_hz', 'gyro_lpf1_dyn_max_hz'], vbatcellvoltage: ['vbat_min_cell_voltage', 'vbat_warning_cell_voltage'], airmode_activate_throttle: ['airmode_start_throttle_percent'], ...Object.fromEntries(SUMBU.map(n => [n + 'PID', ['p_' + n, 'i_' + n, 'd_' + n]])) }
export function bacaKepala(K, acuan) { const s = { ...K }; for (const k in BERTIGA) (K[k] ?? '').split(',').forEach((v, i) => { if (v !== '' && BERTIGA[k][i]) s[BERTIGA[k][i]] = v }); if (K.features) s.airmode = K.features >> 22 & 1; return saring(s, acuan, 1) }
/** Perintah CLI yang membuat FC sama dengan simulator, untuk setelan di daftar kunci. */
export const tulisCLI = (s, kunci) => { const rates = k => /_(rc_rate|srate|expo)$/.test(k), set = k => `set ${k} = ${s[k]}`; return [`profile ${s.profile}`, ...kunci.filter(k => !rates(k)).map(set), `rateprofile ${s.rateprofile}`, ...kunci.filter(rates).map(set), 'save'].join('\n') }

// ---------------------------------------------------------------- membaca Blackbox
const TANDA = 'H Product:Blackbox flight data recorder', teks = (u, a, b) => String.fromCharCode.apply(null, u.subarray(a, b)), luas = (v, n) => v << 32 - n >> 32 - n
/** Satu berkas bisa berisi banyak log, satu untuk tiap kali arm. */
export function daftarLog(u) { const A = []; for (let i = u.indexOf(72); i >= 0; i = u.indexOf(72, i + 1)) if (u[i + 2] === 80 && teks(u, i, i + TANDA.length) === TANDA) A.push(i); return A.map((a, i) => ({ awal: a, akhir: A[i + 1] ?? u.length })) }
/** Hasil: {kepala, nama, lebar, n, data (Int32Array n x lebar), rusak, angle (bagian waktu dalam mode angle)} */
export function bacaLog(u, { awal = 0, akhir = u.length } = {}) {
  let p = awal, m; const kepala = {}, D = {}
  while (u[p] === 72 && u[p + 1] === 32) { let e = u.indexOf(10, p); if (e < 0 || e > akhir) e = akhir; const b = teks(u, p + 2, e).replace(/\r$/, ''), t = b.indexOf(':'), v = b.slice(t + 1); p = e + 1; if (m = b.slice(0, t).match(/^Field ([IPSGH]) (\w+)$/)) (D[m[1]] ??= {})[m[2]] = m[2] === 'name' ? v.split(',') : v.split(',').map(Number); else kepala[b.slice(0, t)] = v }
  const nama = D.I?.name, lebar = nama?.length, iT = nama?.indexOf('time') ?? -1; if (iT < 0 || D.I.encoding?.length !== lebar || D.I.predictor?.length !== lebar || D.P?.encoding?.length !== lebar || D.P?.predictor?.length !== lebar) throw Error('Kepala log ini rusak atau terpotong.')
  const uvb = () => { let r = 0, s = 0, b; do { b = u[p++]; r |= (b & 127) << s; s += 7 } while (b > 127 && s < 35); return r >>> 0 }, svb = () => { const v = uvb(); return v >>> 1 ^ -(v & 1) }
  function sisa(E, r) {                                                                                                   // sandi tiap kolom, hasilnya selisih dari ramalan
    for (let i = 0; i < E.length;) switch (E[i]) {
      case 0: r[i++] = svb(); break
      case 1: r[i++] = uvb(); break
      case 3: r[i++] = -luas(uvb(), 14); break
      case 6: { let g = 1; while (g < 8 && E[i + g] === 6) g++; if (g === 1) r[i++] = svb(); else for (let h = u[p++]; g--; h >>= 1) r[i++] = h & 1 ? svb() : 0; break }
      case 7: {
        const h = u[p++]; if (h >> 6 === 0) { r[i++] = luas(h >> 4, 2); r[i++] = luas(h >> 2, 2); r[i++] = luas(h, 2) } else if (h >> 6 === 1) { const b = u[p++]; r[i++] = luas(h, 4); r[i++] = luas(b >> 4, 4); r[i++] = luas(b, 4) } else if (h >> 6 === 2) { r[i++] = luas(h, 6); r[i++] = luas(u[p++], 6); r[i++] = luas(u[p++], 6) }
        else for (let j = 0; j < 3; j++) { const n = (h >> 2 * j & 3) + 1; let v = 0; for (let k = 0; k < n; k++) v |= u[p++] << 8 * k; r[i++] = luas(v, 8 * n) } break }
      case 8: { let h = u[p++], b = -1; const nib = () => { if (b >= 0) { const v = b; b = -1; return v } b = u[p++]; const v = b >> 4; b &= 15; return v }; for (let j = 0; j < 4; j++, h >>= 2) { const n = [0, 1, 2, 4][h & 3]; let v = 0; for (let k = 0; k < n; k++) v = v << 4 | nib(); r[i++] = n ? luas(v, 4 * n) : 0 } break }
      case 9: r[i++] = 0; break
      case 10: {
        const h = u[p++]; if (h >> 6 === 0) { r[i++] = luas(h >> 4, 2); r[i++] = luas(h >> 2, 2); r[i++] = luas(h, 2) } else if (h >> 6 === 1) { const b = u[p++]; r[i++] = luas(h >> 1, 5); r[i++] = luas((h & 1) << 4 | b >> 4, 5); r[i++] = luas(b, 4) } else if (h >> 6 === 2) { const b = u[p++], c = u[p++]; r[i++] = luas((h & 63) << 2 | b >> 6, 8); r[i++] = luas((b & 63) << 1 | c >> 7, 7); r[i++] = luas(c, 7) }
        else for (let j = 0; j < 3; j++) { const n = (h >> 2 * j & 3) + 1; let v = 0; for (let k = 0; k < n; k++) v |= u[p++] << 8 * k; r[i++] = luas(v, 8 * n) } break }
      default: throw Error(`Sandi ${E[i]} di log ini belum dikenal.`)
    }
  }
  let tamat = false; const acara = () => { switch (u[p++]) { case 0: case 15: uvb(); return true; case 13: if (u[p++] > 127) p += 4; else svb(); return true; case 14: case 30: uvb(); uvb(); return true; case 255: if (teks(u, p, p + 10) !== 'End of log') return false; p += 11; return tamat = true } return false }
  const J = { 73: D.I, 80: D.P, 83: D.S, 71: D.G, 72: D.H, 69: {} }, m0 = nama.indexOf('motor[0]'), rendah = parseInt(kepala.motorOutput) || 0, vref = +kepala.vbatref || 0, gas0 = +kepala.minthrottle || 1000, Iv = +kepala['I interval'] || 1, sela = (kepala['P interval'] ?? '1').split('/').map(Number), Pn = sela[1] ? sela[0] : 1, Pd = sela.at(-1) || 1
  const lompat = i => { let n = 1; while (((i + n) % Iv + Pn - 1) % Pd >= Pn && n < 1000) n++; return n }
  let r = new Int32Array(lebar), a = new Int32Array(lebar), b = new Int32Array(lebar), data = new Int32Array(lebar * 4096), n = 0, sah = false, rusak = 0, mode = 0, angle = 0
  while (p < akhir && !tamat) {
    const q = p, t = u[p++], d = J[t]; let baik = !!d; if (t === 69) baik = acara(); else if (d) sisa(d.encoding, r)
    if (!baik || p > akhir || p - q > 512 || !(tamat || p === akhir || J[u[p]])) { p = q + 1; if (sah) rusak++; sah = tamat = false; continue }                     // bingkai cacat: cari awal bingkai berikutnya, dan tunggu bingkai I
    if (t === 83) mode = r[0]; if (t !== 73 && (t !== 80 || !sah)) continue
    const P = d.predictor; for (let i = 0; i < lebar; i++) switch (P[i]) { case 0: break; case 1: r[i] += a[i]; break; case 2: r[i] += 2 * a[i] - b[i]; break; case 3: r[i] += (a[i] + b[i]) / 2 | 0; break; case 4: r[i] += gas0; break; case 5: r[i] += r[m0]; break; case 6: r[i] = a[i] + lompat(a[i]); break; case 8: r[i] += 1500; break; case 9: r[i] += vref; break; case 11: r[i] += rendah; break; default: throw Error(`Ramalan ${P[i]} di log ini belum dikenal.`) }
    const dt = r[iT] - a[iT] | 0; if (n && (dt < 0 || dt > 1e7)) { rusak++; sah = false; continue }
    if (n * lebar === data.length) { const x = new Int32Array(data.length * 2); x.set(data); data = x } data.set(r, n++ * lebar); angle += mode >> 1 & 1; sah = true
    if (t === 73) { a.set(r); b.set(r) } else { const x = b; b = a; a = r; r = x }
  }
  return { kepala, nama, lebar, n, data: data.subarray(0, n * lebar), rusak, angle: n ? angle / n : 0 }
}

// ---------------------------------------------------------------- menulis Blackbox: penerbangan di simulator bisa dibuka di Blackbox Explorer
/** [nama, jumlah, bertanda, ramalan I, sandi I, ramalan P, sandi P], sama dengan tabel di firmware. */
const KOLOM = [['loopIteration', 0, 0, 0, 1, 6, 9], ['time', 0, 0, 0, 1, 2, 0], ['axisP', 3, 1, 0, 0, 1, 0], ['axisI', 3, 1, 0, 0, 1, 7], ['axisD', 3, 1, 0, 0, 1, 0], ['axisF', 3, 1, 0, 0, 1, 0], ['rcCommand', 3, 1, 0, 0, 1, 8], ['rcCommand[3]', 0, 0, 0, 1, 1, 8], ['setpoint', 4, 1, 0, 0, 1, 8], ['vbatLatest', 0, 0, 9, 3, 1, 6], ['amperageLatest', 0, 1, 0, 0, 1, 6], ['baroAlt', 0, 1, 0, 0, 1, 6], ['gyroADC', 3, 1, 0, 0, 3, 0], ['accSmooth', 3, 1, 0, 0, 3, 0], ['imuQuaternion', 3, 1, 0, 0, 3, 0], ['motor[0]', 0, 0, 11, 1, 3, 0], ['motor[1]', 0, 0, 5, 0, 3, 0], ['motor[2]', 0, 0, 5, 0, 3, 0], ['motor[3]', 0, 0, 5, 0, 3, 0], ['servo', 8, 0, 8, 6, 1, 6]]
  .flatMap(([n, j, ...s]) => j ? Array.from({ length: j }, (_, i) => [`${n}[${i}]`, ...s]) : [[n, ...s]]), M0 = KOLOM.findIndex(k => k[0] === 'motor[0]'), SELA_I = 32, SELA_P = 2
export class TulisLog {
  constructor() { this.u = new Uint8Array(1 << 18); this.n = 0; this.r = new Int32Array(KOLOM.length); this.a = new Int32Array(KOLOM.length); this.b = new Int32Array(KOLOM.length) }
  k(v) { if (this.n === this.u.length) { const x = new Uint8Array(2 * this.n); x.set(this.u); this.u = x } this.u[this.n++] = v }
  uvb(v) { for (v >>>= 0; v > 127; v >>>= 7) this.k(v & 127 | 128); this.k(v) } svb(v) { this.uvb(v << 1 ^ v >> 31) } teks(s) { for (let i = 0; i < s.length; i++) this.k(s.charCodeAt(i)) }
  mulai(cfg, tanggal = new Date().toISOString().slice(0, 23)) {
    const s = cfg.fc, rendah = this.rendah = 48 + Math.round(1999 * s.motor_idle / 1e4), kol = i => KOLOM.map(k => k[i]).join(',')
    const H = { Product: 'Blackbox flight data recorder by Nicholas Sherlock', 'Data version': 2, 'I interval': SELA_I, 'P interval': SELA_P, 'P ratio': SELA_I / SELA_P, 'Field I name': kol(0), 'Field I signed': kol(1), 'Field I predictor': kol(2), 'Field I encoding': kol(3), 'Field P predictor': kol(4), 'Field P encoding': kol(5), 'Field S name': 'flightModeFlags,stateFlags,failsafePhase,rxSignalReceived,rxFlightChannelsValid', 'Field S signed': '0,0,0,0,0', 'Field S predictor': '0,0,0,0,0', 'Field S encoding': '1,1,7,7,7', 'Firmware type': 'Betaflight', 'Firmware revision': 'Betaflight 2026.6.2 (simulator) SAFMC2027', 'Log start datetime': tanggal, 'Craft name': 'Simulator SAFMC 2027', minthrottle: 1070, maxthrottle: 2000, gyro_scale: '0x3f800000', motorOutput: `${rendah},2047`, acc_1G: 2048, vbat_scale: 110, vbatref: this.vref = Math.round(420 * cfg.baterai.sel), looptime: 1000, gyro_sync_denom: 1, pid_process_denom: 1, features: s.airmode << 22, rates_type: 3, motor_pwm_protocol: 7, debug_mode: 0, fields_disabled_mask: 0, blackbox_high_resolution: 0 }
    for (const k in BERTIGA) { const v = BERTIGA[k].map(n => s[n]); if (k === 'levelPID') v.push(50, 75); if (k === 'vbatcellvoltage') v.push(430); H[k] = v.join(',') } const sudah = Object.values(BERTIGA).flat(); for (const k in s) if (typeof s[k] === 'number' && !sudah.includes(k) && !['airmode', 'profile', 'rateprofile', 'min_check', 'imu_dcm_kp', 'small_angle'].includes(k)) H[k] = s[k]
    for (const k in H) this.teks(`H ${k}:${H[k]}\n`)
  }
  lambat(mode) { this.k(83); this.uvb(mode); this.uvb(0); this.k(5) }                                                   // S: mode, keadaan, lalu 0,1,1 = sinyal radio diterima
  tamat() { this.teks('E'); this.k(15); this.uvb(1); this.teks('E'); this.k(255); this.teks('End of log'); this.k(0) }
  /** v: Int32Array sepanjang KOLOM; v[0] nomor putaran, kelipatan SELA_P. */
  bingkai(v) {
    const I = v[0] % SELA_I === 0, { a, b, r } = this, E = i => KOLOM[i]?.[I ? 3 : 5]; this.k(I ? 73 : 80)
    for (let i = 0; i < v.length; i++) switch (KOLOM[i][I ? 2 : 4]) { case 0: r[i] = v[i]; break; case 1: r[i] = v[i] - a[i]; break; case 2: r[i] = v[i] - 2 * a[i] + b[i]; break; case 3: r[i] = v[i] - ((a[i] + b[i]) / 2 | 0); break; case 5: r[i] = v[i] - v[M0]; break; case 8: r[i] = v[i] - 1500; break; case 9: r[i] = v[i] - this.vref; break; case 11: r[i] = v[i] - this.rendah; break }
    for (let i = 0; i < v.length;) switch (E(i)) {
      case 0: this.svb(r[i++]); break
      case 1: this.uvb(r[i++]); break
      case 3: this.uvb(-r[i++] & 0x3fff); break
      case 6: { let g = 1, h = 0; while (g < 8 && E(i + g) === 6) g++; for (let j = 0; j < g; j++) if (r[i + j]) h |= 1 << j; this.k(h); for (; g--; i++) if (r[i]) this.svb(r[i]); break }
      case 7: { const x = [r[i++], r[i++], r[i++]], muat = n => x.every(e => e < 1 << n - 1 && e >= -(1 << n - 1)); if (muat(2)) this.k((x[0] & 3) << 4 | (x[1] & 3) << 2 | x[2] & 3); else if (muat(4)) { this.k(64 | x[0] & 15); this.k((x[1] & 15) << 4 | x[2] & 15) } else if (muat(6)) { this.k(128 | x[0] & 63); this.k(x[1]); this.k(x[2]) } else { const B = x.map(e => e < 128 && e >= -128 ? 1 : e < 32768 && e >= -32768 ? 2 : e < 8388608 && e >= -8388608 ? 3 : 4); this.k(192 | B[0] - 1 | B[1] - 1 << 2 | B[2] - 1 << 4); x.forEach((e, j) => { for (let k = 0; k < B[j]; k++) this.k(e >> 8 * k) }) } break }
      case 8: { const x = [r[i++], r[i++], r[i++], r[i++]], S = x.map(e => e === 0 ? 0 : e < 8 && e >= -8 ? 1 : e < 128 && e >= -128 ? 2 : 3), nib = x.flatMap((e, j) => [[], [e], [e >> 4, e], [e >> 12, e >> 8, e >> 4, e]][S[j]].map(n => n & 15)); this.k(S[0] | S[1] << 2 | S[2] << 4 | S[3] << 6); for (let j = 0; j < nib.length; j += 2) this.k(nib[j] << 4 | (nib[j + 1] ?? 0)); break }
      default: i++
    }
    if (I) { a.set(v); b.set(v) } else { b.set(a); a.set(v) }
  }
  get isi() { return this.u.slice(0, this.n) }
}
/** Merekam penerbangan simulator, 500 kali per detik. Seperti aslinya: hanya saat arm, dan tiap arm menjadi log baru. */
export class Perekam {
  constructor(d) { this.d = d; this.T = null; this.v = new Int32Array(KOLOM.length) }
  langkah(ch) {
    const { D, k, cfg } = this.d, f = D.fc, v = this.v; if (!f.arm) { if (this.jalan) this.T.tamat(); this.jalan = false; return } if (!this.jalan) { this.jalan = true; this.i = 0; this.T ??= new TulisLog(); this.T.mulai(cfg) }
    if (this.i++ % SELA_P) return; let n = 0; const isi = (...a) => { for (const x of a) v[n++] = Math.round(x) }, st = x => jepit(x, -500, 500), q = k.q, s = q[3] < 0 ? -32767 : 32767
    isi(this.i - 1, this.d.t * 1e6); for (let j = 0; j < 4; j++) isi(f.pid[0][j], f.pid[1][j], f.pid[2][j]); isi(st(ch[0] - 1500), st(ch[1] - 1500), st(1500 - ch[3]), 1000 + 1000 * jepit((ch[2] - cfg.fc.min_check) / (2000 - cfg.fc.min_check), 0, 1), ...f.sp, 1000 * f.gas, 100 * D.bat.V, 100 * D.bat.I, 100 * k.o[2])
    isi(...f.sG.map(g => g[1].s[0]), ...D.acc.map(a => a / G * 2048), q[0] * s, q[1] * s, q[2] * s, ...f.d.map(d => 48 + 1999 * d)); for (let i = 0; i < 8; i++) isi(i < this.d.cfg.fc.servo.length ? this.d.servo(ch, i) : 1500); this.T.bingkai(v); if (this.i === 1) this.T.lambat(3)
  }
  get ada() { return !!this.T }
  berkas() { return { nama: `simulator-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.bbl`, isi: this.T?.isi ?? new Uint8Array() } }
}
