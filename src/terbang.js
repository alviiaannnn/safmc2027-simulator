// Mesin terbang: baterai, motor, udara, dan flight controller. Murni hitungan, dipakai di browser dan di uji.mjs.
// Sumbu badan: x depan, y kiri, z atas (meter), asal di pelat atas mekanisme. Tanda putar sama dengan Betaflight: roll kanan +, pitch menunduk +, yaw ke kiri +.
export const G = 9.81, RHO = 1.2, DER = Math.PI / 180
export const jepit = (v, a, b) => v < a ? a : v > b ? b : v
export function acak(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
export const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())
export const putar = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a] }
export const balik = q => [-q[0], -q[1], -q[2], q[3]]
export const arah = q => Math.atan2(2 * (q[3] * q[2] + q[0] * q[1]), 1 - 2 * (q[1] * q[1] + q[2] * q[2]))
export const miring = q => { const u = putar(balik(q), [0, 0, 1]); return [Math.atan2(u[1], u[2]) / DER, Math.asin(jepit(-u[0], -1, 1)) / DER] }     // roll, pitch (derajat)

/** Berat, titik berat, dan inersia dari daftar bagian. Bagian selain baterai diskalakan supaya totalnya sama dengan hasil timbangan. */
export function sifatMassa({ total, baterai, bagian, skala_inersia = 1 }) {
  const lain = bagian.slice(1).reduce((s, b) => s + b[1], 0), B = bagian.map((b, i) => ({ m: i ? b[1] * (total - baterai) / lain : baterai, p: b[2], u: b[3] }))
  const c = [0, 1, 2].map(k => B.reduce((s, b) => s + b.m * b.p[k], 0) / total)
  const I = [0, 1, 2].map(k => { const [i, j] = [0, 1, 2].filter(v => v !== k); return skala_inersia * B.reduce((s, b) => s + b.m * ((b.u[i] ** 2 + b.u[j] ** 2) / 12 + (b.p[i] - c[i]) ** 2 + (b.p[j] - c[j]) ** 2), 0) })
  return { m: total, c, I }
}

export class Baterai {
  constructor(c, isi = 1) { this.c = c; this.isi = isi; this.pol = 0; this.V = this.kosong(); this.I = 0; this.mah = 0 }
  kosong() { const K = this.c.kurva, s = this.isi; if (s <= 0) return this.c.sel * (K[0][1] + s * 30); let i = 1; while (i < K.length - 1 && K[i][0] < s) i++; const [a, u] = K[i - 1], [b, v] = K[i]; return this.c.sel * (u + (Math.min(s, 1) - a) / (b - a) * (v - u)) }
  hambatan() { return this.c.hambatan * (2 - this.c.umur) ** 2 * (1 + Math.max(0, .2 - this.isi) / .2) }
  /** d: perintah motor 0..1, w: putaran rad/s. Rumus tertutup, karena menghitung bolak-balik antara arus dan tegangan tidak stabil. */
  langkah(dt, d, w, M) {
    const R = this.hambatan(), R0 = .64 * R, R1 = .36 * R; let a = 0, b = 0
    for (let i = 0; i < d.length; i++) { a += d[i] * M.ke * w[i] / M.r; b += d[i] * d[i] / M.r }
    this.V = Math.max(0, (this.kosong() - this.pol - R0 * this.c.alat_a + R0 * a) / (1 + R0 * b)); this.I = this.V * b - a + this.c.alat_a
    this.pol += dt / 20 * (R1 * this.I - this.pol); this.isi -= this.I * dt / 3600 / (this.c.ah * (.5 + .5 * this.c.umur)); this.mah += this.I * dt / 3.6
    return this.V
  }
}

/** Saringan PT1..PT3 seperti Betaflight. Frekuensi 0 = saringan mati. */
const KOREKSI = [0, 1, 1.553773974, 1.961459177]
export class Saring {
  constructor(n, f, awal = 0) { this.n = n; this.f = f; this.s = [awal, awal, awal] }
  pakai(x, dt) { if (!(this.f > 0)) return x; const w = 2 * Math.PI * this.f * KOREKSI[this.n] * dt, k = w / (w + 1), s = this.s; for (let i = 0; i < this.n; i++) x = s[i] += k * (x - s[i]); return x }
}
const SUMBU = ['roll', 'pitch', 'yaw'], CAMPUR = [[-1, 1, -1], [-1, -1, 1], [1, 1, 1], [1, -1, -1]]
const RATES = SUMBU.map(n => ['_rc_rate', '_srate', '_expo'].map(k => n + k))                                               // nama disiapkan sekali, fungsi ini dipanggil ribuan kali per detik
export const laju = (s, n, x) => { const k = RATES[n], c = s[k[0]] * 10, e = s[k[2]] / 100, a = Math.abs(x), p = x * x; return x * c + Math.max(0, s[k[1]] * 10 - c) * a * x * (p * p * e + 1 - e) }     // rates ACTUAL, derajat/s
/** Letak stik (-1..1) yang menghasilkan laju r derajat/s. */
export const stikLaju = (s, n, r) => { let a = 0, b = 1; const t = Math.abs(r); if (t >= laju(s, n, 1)) return Math.sign(r); for (let i = 0; i < 20; i++) { const c = (a + b) / 2; laju(s, n, c) < t ? a = c : b = c } return Math.sign(r) * a }
export const stikSudut = (s, n, der) => stikLaju(s, n, der / s.angle_limit * laju(s, n, 1))

/** Flight controller: hitungan Betaflight yang dirasakan pilot. Nama setelan sama dengan CLI Betaflight.
 *  ponytail: notch dinamis, D Max (d_max_gain = 0 di FC tim), yaw hold, dan RC smoothing otomatis tidak ditiru; pakai SITL kalau suatu saat rasanya masih berbeda. */
export class FC {
  constructor(s) { this.s = s; this.naik = [0, 0, 1]; this.paksa = null; this.kunci(); this.mulai() }
  kunci() { this.arm = false; this.siap = false; this.alasan = 'saklar arm masih menyala. Matikan dulu' }          // baterai baru dicolok: saklar harus dimatikan dulu, seperti di FC asli
  mulai() {
    const s = this.s, tiga = f => [0, 1, 2].map(f)
    this.I = [0, 0, 0]; this.spLama = [0, 0, 0]; this.gdLama = [0, 0, 0]; this.target = [0, 0]; this.rentang = 0; this.airmode = false; this.gasLama = 0; this.d = [0, 0, 0, 0]; this.sp = [0, 0, 0]; this.pid = tiga(() => [0, 0, 0, 0]); this.gas = 0
    this.sRc = [0, 1, 2, 3].map(() => new Saring(3, 25)); this.sG = tiga(() => [new Saring(1, 350), new Saring(1, s.gyro_lpf2_static_hz)]); this.sD = tiga(() => [new Saring(1, 100), new Saring(1, s.dterm_lpf2_static_hz)])
    this.sYaw = new Saring(1, s.yaw_lowpass_hz); this.sRelaks = tiga(() => new Saring(1, s.iterm_relax_cutoff)); this.sAff = tiga(() => new Saring(3, 1000 / (2 * Math.PI * s.angle_feedforward_smoothing_ms))); this.sSikap = tiga(() => new Saring(3, 50))
    this.sBoost = new Saring(1, s.throttle_boost_cutoff); this.sAg = new Saring(2, s.anti_gravity_cutoff_hz); this.sAcc = tiga(k => new Saring(2, 25, k === 2 ? G : 0))
  }
  sudut() { const u = this.naik; return [Math.atan2(u[1], u[2]) / DER, Math.asin(jepit(-u[0], -1, 1)) / DER] }
  /** ch: kanal 1..16 dalam us (ch[0] = roll). gyro derajat/s, acc m/s2 di sumbu badan (diam = [0,0,g]). Hasil: perintah motor 0..1. */
  langkah(dt, ch, gyro, acc) {
    const s = this.s, u = this.naik, di = r => { const v = ch[r[0] - 1]; return v >= r[1] && v <= r[2] }
    // --- sikap: gyro dikoreksi pelan oleh accelerometer (Mahony), hanya saat bacaannya sekitar 1 g. Akibatnya sudut ikut melenceng sesudah manuver panjang, sama seperti aslinya
    const a = acc.map((v, k) => this.sAcc[k].pakai(v, dt)), n = Math.hypot(...a), kp = n > .9 * G && n < 1.1 * G ? s.imu_dcm_kp / 1e4 * (this.arm ? 1 : 10) : 0
    const w = gyro.map((v, k) => v * DER + (n ? kp * (a[(k + 1) % 3] * u[(k + 2) % 3] - a[(k + 2) % 3] * u[(k + 1) % 3]) / n : 0))
    const b = [u[0] + dt * (u[1] * w[2] - u[2] * w[1]), u[1] + dt * (u[2] * w[0] - u[0] * w[2]), u[2] + dt * (u[0] * w[1] - u[1] * w[0])], l = Math.hypot(...b); this.naik = b.map(v => v / l)
    // --- stik
    const x = [jepit((ch[0] - 1500) / 500, -1, 1), jepit((ch[1] - 1500) / 500, -1, 1), -jepit((ch[3] - 1500) / 500, -1, 1)].map((v, k) => this.sRc[k].pakai(v, dt)), rendah = ch[2] < s.min_check
    let gas = this.sRc[3].pakai(jepit((ch[2] - s.min_check) / (2000 - s.min_check), 0, 1), dt)
    // --- arm
    if (!di(s.arm)) { this.arm = false; this.siap = true; this.alasan = '' }
    else if (!this.arm && this.siap) { const a = !rendah ? 'gas belum di bawah' : this.naik[2] < Math.cos(s.small_angle * DER) ? 'drone terlalu miring' : ''; if (a) { this.siap = false; this.alasan = a + '. Matikan saklar arm, lalu ulangi' } else { this.mulai(); this.arm = true } }
    if (!this.arm) { this.d.fill(0); this.I.fill(0); this.gas = 0; return this.d }
    this.airmode ||= s.airmode && gas * 100 > s.airmode_start_throttle_percent
    // --- laju yang diminta
    const sp = x.map((v, k) => this.paksa ? this.paksa[k] : laju(s, k, v)), dsp = sp.map((v, k) => { const h = (v - this.spLama[k]) / dt; this.spLama[k] = v; return h }), angle = !this.paksa && di(s.angle)
    if (angle) {
      const S = this.sudut()
      for (const k of [0, 1]) {
        const M = laju(s, k, 1), t = s.angle_limit * sp[k] / M, ff = this.sAff[k].pakai(s.angle_limit * dsp[k] / M * s.angle_feedforward / 100, dt)
        sp[k] = this.sSikap[k].pakai((t - S[k]) * s.angle_p_gain / 10 + ff + sp[2] * Math.sin(this.target[1 - k] * DER) * (k ? 1 : -1) * s.angle_earth_ref / 100, dt); this.target[k] = t; dsp[k] = 0
      }
    }
    // --- penguat I saat gas berubah cepat (anti gravity), dan pengurang D di gas tinggi (TPA)
    let dg = Math.abs(gas - this.gasLama) / dt * (1 - gas) ** 2; if (gas > this.gasLama) dg *= (1 - gas) * .5; this.gasLama = gas; const ag = this.sAg.pakai(dg, dt) * s.anti_gravity_gain
    const bp = (s.tpa_breakpoint - 1000) / 1000, tpa = 1 - s.tpa_rate / 100 * jepit((gas - bp) / (1 - bp), 0, 1), fdyn = (a, b, e) => a + (b - a) * (gas * (1 - gas) * e / 10 + gas), cI = jepit((1 - this.rentang) / (1 - s.iterm_windup / 100), 0, 1)
    const P = sp.map((r, k) => {
      const nm = SUMBU[k]; this.sG[k][0].f = fdyn(s.gyro_lpf1_dyn_min_hz, s.gyro_lpf1_dyn_max_hz, 5); this.sD[k][0].f = fdyn(s.dterm_lpf1_dyn_min_hz, s.dterm_lpf1_dyn_max_hz, s.dterm_lpf1_dyn_expo)
      const g = this.sG[k][1].pakai(this.sG[k][0].pakai(gyro[k], dt), dt), e = r - g, gd = this.sD[k][1].pakai(this.sD[k][0].pakai(g, dt), dt), relaks = k < 2 ? Math.max(0, 1 - Math.abs(r - this.sRelaks[k].pakai(r, dt)) / 40) : 1
      let p = .032029 * s['p_' + nm] * e; if (k < 2) p *= 1 + .0034 * s.anti_gravity_p_gain / 100 * ag / Math.max(1, Math.abs(r) / 50); else p = this.sYaw.pakai(p, dt)
      this.I[k] = rendah && !this.airmode ? 0 : jepit(this.I[k] + (.244381 * s['i_' + nm] * (k < 2 ? 1 : 2.5) + (k < 2 ? .34 * ag : 0)) * e * relaks * cI * dt, -400, 400)
      const D = -.000529 * s['d_' + nm] * (gd - this.gdLama[k]) / dt * tpa, F = .00013754 * s['f_' + nm] * dsp[k], L = k < 2 ? s.pidsum_limit : s.pidsum_limit_yaw; this.gdLama[k] = gd; this.pid[k] = [p, this.I[k], D, F]; this.sp[k] = r
      return jepit(p + this.I[k] + D + F, -L, L) / 1000
    })
    // --- pencampur motor (mixer_type LEGACY)
    gas = jepit(gas + s.throttle_boost / 10 * (gas - this.sBoost.pakai(gas, dt)), 0, 1)
    const m = CAMPUR.map(c => P[0] * c[0] + P[1] * c[1] - P[2] * c[2]); let lo = Math.min(...m), hi = Math.max(...m); this.rentang = hi - lo
    let sk = !this.airmode && gas < .5 ? .5 + gas : 1; if (this.rentang > 1) sk /= this.rentang
    gas = jepit(gas, -lo * sk, 1 - hi * sk); this.gas = gas; const idle = s.motor_idle / 1e4
    for (let i = 0; i < 4; i++) this.d[i] = idle + (1 - idle) * jepit(m[i] * sk + gas, 0, 1)
    return this.d
  }
}

const ARAH = [1, -1, -1, 1]                                       // torsi balik ke badan: M1 dan M4 berputar searah jarum jam
/** Drone tanpa benda padatnya: menerima keadaan badan dan kanal radio, mengembalikan gaya F (N) dan torsi M terhadap titik berat (N m), di sumbu badan. */
export class Drone {
  constructor(cfg, benih = 1, isi = 1) { this.cfg = cfg; this.massa = sifatMassa(cfg.berat); this.bat = new Baterai(cfg.baterai, isi); this.fc = new FC(cfg.fc); this.r = acak(benih); this.w = [0, 0, 0, 0]; this.hirup = [0, 0, 0, 0]; this.angin = [0, 0]; this.utuh = [1, 1, 1, 1]; this.T = [0, 0, 0, 0]; this.F = [0, 0, 0]; this.M = [0, 0, 0]; this.kacau = 0; this.acc = [0, 0, G]; this.dinding = [9, 9, 9, 9]; this.t = 0
    const o = cfg.udara.salah_datar, c = Math.cos(o[1] * DER), d = Math.sin(o[1] * DER), e = Math.cos(o[0] * DER), f = Math.sin(o[0] * DER); this.pasang = a => { const z = -d * a[0] + c * a[2], x = c * a[0] + d * a[2]; return [x, e * a[1] + f * z, -f * a[1] + e * z] } }      // accelerometer tidak dipasang persis rata
  /** k: {p, v dunia, q, w badan rad/s, a percepatan dunia langkah sebelumnya}; alam: {tanah(x, y), dinding(x, y) -> jarak} */
  langkah(dt, k, ch, alam) {
    const { motor: M, udara: U } = this.cfg, { c, m } = this.massa, qi = balik(k.q), sf = putar(qi, [k.a[0], k.a[1], k.a[2] + G]); this.acc = sf
    const d = this.fc.langkah(dt, ch, k.w.map(v => v / DER), this.pasang(sf)), V = this.bat.langkah(dt, d, this.w, M), cepat = this.t++ % 10 === 0
    const angin = [k.v[0] - this.angin[0], k.v[1] - this.angin[1], k.v[2]], vb = putar(qi, angin), F = [0, 0, 0], T = [0, 0, 0], akar = Math.sqrt(dt); let kacau = 0
    for (let i = 0; i < 4; i++) {
      const p = M.posisi[i], r = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], w = this.w[i], Im = (d[i] * V - M.ke * w) / M.r, nq = w * w * M.kq * (this.utuh[i] < 1 ? .5 : 1), q = nq + (w > 1 ? M.ke * M.i0 : 0), dw = (M.ke * Im - q) / M.inersia
      this.w[i] = Math.max(0, w + dw * dt)
      const vx = vb[0] + k.w[1] * r[2] - k.w[2] * r[1], vy = vb[1] + k.w[2] * r[0] - k.w[0] * r[2], vz = vb[2] + k.w[0] * r[1] - k.w[1] * r[0], pd = putar(k.q, r), x = k.p[0] + pd[0], y = k.p[1] + pd[1], h = Math.max(k.p[2] + pd[2] - alam.tanah(x, y), .03)
      const vi = Math.sqrt(Math.max(this.T[i], .3) / (2 * RHO * Math.PI * M.jari ** 2)), turun = jepit((-vz / vi - .1) / .4, 0, 1) * Math.exp(-(vx * vx + vy * vy) / (.5 * vi * vi))      // masuk ke semburannya sendiri saat turun lurus. Mulai sekitar 0,7 m/s: di rekaman 2026, turun 0,45-0,9 m/s belum menambah goyangan (0,95 kali, rentang 0,79-1,13)
      if (cepat) this.dinding[i] = alam.dinding(x, y)
      const dekat = Math.exp(-Math.max(0, this.dinding[i] - M.jari) / .15), lantai = Math.exp(-h / .3), sig = U.goyang * (.75 + 2.6 * turun + 1 * lantai + 1.4 * dekat); kacau += sig / 4
      this.hirup[i] += -this.hirup[i] * dt / .15 + sig * Math.sqrt(2 / .15) * akar * gauss(this.r)
      const z = h, D2 = .046, B2 = .09, R2 = M.jari ** 2, tb = 1 / Math.max(.7, 1 - R2 / (16 * z * z) - R2 * z / (D2 + 4 * z * z) ** 1.5 - R2 / 2 * z / (2 * D2 + 4 * z * z) ** 1.5 - 4 * R2 * z / (B2 + 4 * z * z) ** 1.5)      // bantalan lantai (Sanchez-Cuevas 2017)
      const f = w * w * M.kt * M.skala_dorong * tb * jepit(1 - (vz + this.hirup[i]) / (.02405 * w + 1), 0, 1.6) * (1 - .12 * turun) * (1 - .05 * dekat) * (this.utuh[i] < 1 ? .3 : 1), hb = -U.hambat * 1.3 / 4 / 814 * w; this.T[i] = f
      const fx = hb * vx, fy = hb * vy, z0 = ARAH[i] * (nq + M.inersia * dw); F[0] += fx; F[1] += fy; F[2] += f; T[0] += r[1] * f - r[2] * fy; T[1] += r[2] * fx - r[0] * f; T[2] += r[0] * fy - r[1] * fx + z0
    }
    this.kacau = kacau
    for (const j of [0, 1]) this.angin[j] += -this.angin[j] * dt / 2 + U.goyang * .2 * akar * gauss(this.r)                                                     // udara ruangan yang teraduk baling-baling sendiri
    const l = .5 * RHO * U.cda * Math.hypot(...vb), hz = -.035 - c[2]; for (let j = 0; j < 3; j++) F[j] -= l * vb[j]; T[0] += hz * l * vb[1]; T[1] -= hz * l * vb[0]
    this.F = F; this.M = T; this.m = m; return this
  }
}

/** Benda bebas di udara, untuk halaman PID, pemutar ulang log, dan uji tanpa Rapier. beban: [{m, r}] payload yang menempel (r dari asal badan). */
export class Badan {
  constructor(massa, p = [0, 0, 1.5]) { this.massa = massa; this.p = p; this.v = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.w = [0, 0, 0]; this.a = [0, 0, 0]; this.beban = [] }
  langkah(dt, F, M) {
    const { m, c, I } = this.massa; let mt = m, cx = [0, 0, 0]; for (const b of this.beban) { mt += b.m; for (let k = 0; k < 3; k++) cx[k] += b.m * (b.r[k] - c[k]) } cx = cx.map(v => v / mt)       // titik berat gabungan terhadap titik berat drone
    const J = I.map((v, k) => { const [i, j] = [0, 1, 2].filter(n => n !== k); let s = v + m * (cx[i] ** 2 + cx[j] ** 2); for (const b of this.beban) s += b.m * ((b.r[i] - c[i] - cx[i]) ** 2 + (b.r[j] - c[j] - cx[j]) ** 2); return s }), w = this.w
    const T = [M[0] - (cx[1] * F[2] - cx[2] * F[1]), M[1] - (cx[2] * F[0] - cx[0] * F[2]), M[2] - (cx[0] * F[1] - cx[1] * F[0])]
    this.w = w.map((v, k) => { const i = (k + 1) % 3, j = (k + 2) % 3; return v + dt * (T[k] - (J[j] - J[i]) * w[i] * w[j]) / J[k] })
    const f = putar(this.q, F); this.a = [f[0] / mt, f[1] / mt, f[2] / mt - G]; this.v = this.v.map((v, k) => v + dt * this.a[k]); this.p = this.p.map((v, k) => v + dt * this.v[k])
    const [x, y, z, s] = this.q, [a, b, g] = this.w.map(v => v * dt / 2), q = [x + s * a + y * g - z * b, y + s * b + z * a - x * g, z + s * g + x * b - y * a, s - x * a - y * b - z * g], n = Math.hypot(...q); this.q = q.map(v => v / n)
  }
}
export const LUAS = { tanah: () => 0, dinding: () => 9 }

/** Tangan pembantu: mengubah tujuan menjadi gerakan stik. Dipakai mode keyboard dan pilot otomatis di uji. tuju: {vx, vy dunia m/s, z meter atau vz, arah rad} */
export class Pembantu {
  constructor(fc) { this.s = fc; this.i = 0; this.ig = [0, 0] }
  stik(dt, k, t) {
    const h = arah(k.q), c = Math.cos(h), n = Math.sin(h), ex = t.vx - k.v[0], ey = t.vy - k.v[1]; this.ig = [jepit(this.ig[0] + ex * dt * .5, -.6, .6), jepit(this.ig[1] + ey * dt * .5, -.6, .6)]
    const g = t.sigap ?? 1.8, a = g / .6, ax = jepit(g * ex + this.ig[0], -a, a), ay = jepit(g * ey + this.ig[1], -a, a), maks = t.maks ?? 18, pit = jepit(Math.atan((c * ax + n * ay) / G) / DER, -maks, maks), rol = jepit(-Math.atan((-n * ax + c * ay) / G) / DER, -maks, maks)
    const vz = t.vz ?? jepit(1.6 * (t.z - k.p[2]), -.7, .9), e = vz - k.v[2]; this.i = jepit(this.i + e * dt * .12, -.35, .6)
    let gas = (.33 + this.i + .22 * e) / Math.max(.6, putar(k.q, [0, 0, 1])[2]), y = t.putar ?? jepit(2.5 * (((t.arah - h) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) / DER, -120, 120)
    return [1500 + 500 * stikSudut(this.s, 0, rol), 1500 + 500 * stikSudut(this.s, 1, pit), 1050 + 950 * jepit(gas, .02, 1), 1500 - 500 * stikLaju(this.s, 2, y)]
  }
  /** Keyboard: tombol yang ditekan sama dengan stik penuh, dicapai dalam 0,2 detik seperti jempol. Yang dilepas dipegang pembantu: mengerem sampai diam dan menahan tinggi.
   *  maju, kiri, naik, putar: -1, 0, atau 1. sisa: meter sampai batas atas, dasar: meter di atas lantai; naik dan turun melambat sendiri di dekat keduanya. */
  tombol(dt, k, { maju, kiri, naik, putar: belok, sisa, dasar }) {
    const h = arah(k.q), c = Math.cos(h), n = Math.sin(h), [vx, vy, vz] = k.v, z = k.p[2], vm = maju ? c * vx + n * vy : 0, vk = kiri ? c * vy - n * vx : 0, ig = this.ig, redam = 1 + Math.abs(k.w[2]) / 2                 // sambil berputar cepat, rem yang keras membuat drone menggoyang dirinya sendiri sampai naik
    this.jempol = [maju, kiri, belok].map((v, i) => { const u = this.jempol?.[i] ?? 0, d = dt / (i < 2 ? .2 : v && v * u >= 0 ? .4 : .2); return i < 2 && v * u < 0 ? 0 : u + jepit(v - u, -d, d) })          // putar lebih pelan: disentak penuh, airmode menaikkan semua motor dan drone meloncat ke atas dinding
    if (naik || this.z == null) this.z = z + jepit(vz * Math.abs(vz) / 10, -dasar, sisa)                                                                // tinggi tempat drone berhenti kalau tombol dilepas sekarang
    const s = this.stik(dt, k, { vx: c * vm - n * vk - .15 * k.a[0], vy: n * vm + c * vk - .15 * k.a[1], sigap: 4 / redam, maks: this.s.angle_limit / redam, putar: 0, ...(naik ? { vz: naik > 0 ? Math.min(2.5, 2.5 * sisa) : -Math.min(2.5, .3 + 2 * dasar) } : { z: this.z }) })
    if (Math.hypot(vx, vy) > .3) this.ig = ig                                                                                                                // kalau ikut menjumlah selama mengerem, drone mundur lagi sesudah berhenti
    if (kiri) s[0] = 1500 - 500 * this.jempol[1]; if (maju) s[1] = 1500 + 500 * this.jempol[0]; s[3] = 1500 - 500 * this.jempol[2]; return s
  }
}
