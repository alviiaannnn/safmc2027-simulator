// Benda padat di arena: lantai, dinding, kotak drop, payload, dan drone dengan roda serta magnetnya. Benturan dihitung Rapier, 1000 langkah per detik.
// Rapier sengaja 0.19.3: versi 0.20 dan 0.21 menambah puntiran palsu tiap kali drone berbelok membawa payload (dijaga uji 'dunia').
// Payload tidak pernah "ditempelkan": yang menahannya hanya gaya magnet dan gesekan, jadi bisa melorot atau lepas seperti aslinya.
import RAPIER from '@dimforge/rapier3d-simd-compat'
import MAG from './magnet.json' with { type: 'json' }
import { Drone, putar, balik, jepit, acak, gauss, G, DER, RHO } from './terbang.js'
import { TINGGI, TINGGI_JARING, isiZona, jarakRuas } from './arena.js'
export const DT = .001, siap = RAPIER.init(), KOTAK = { alas: .1, sisi: .25 }, DASAR = -.1097, PUNCAK = .0885                     // titik terbawah roda dan titik teratas baterai terhadap asal badan
const V = a => ({ x: a[0], y: a[1], z: a[2] }), A = v => [v.x, v.y, v.z], Q = q => [q.x, q.y, q.z, q.w], sumbuZ = a => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) })
const LANTAI = 1, DINDING = 2, JARING = 4, WADAH = 8, MUATAN = 16, DRONE = 32, grup = (a, s) => (a << 16 | s) >>> 0

/** Rangka drone, baterai, dan lengannya, di atas mekanisme. NAIK: seberapa lebih tinggi rangkanya di drone 3 payload: dudukannya setebal 18,6 mm dari pelat atas, di v19 6 mm. */
const NAIK = .0126, RANGKA = n => [[[0, 0, .024 + n], [.1, .03, .02]], [[-.01, 0, .067 + n], [.036, .032, .0215]], [[0, 0, .008 + n], [.15, .008, .004], .842], [[0, 0, .008 + n], [.15, .008, .004], -.842]]
/** Bentuk tiap drone dari CAD, sumbu badan: [tengah, setengah ukuran, putar z]. Dinding magnet terpisah karena gesekannya berbeda. pusat: letak payload yang pas di tiap bay. Kuncinya banyaknya bay: 2 = v19, 3 = pickup-safmc-2027-tiga-payload.step. */
export const DRONE_BENTUK = {
  2: { puncak: PUNCAK, pusat: [.0505, -.0505], dinding: [[-.03675, 0, -.0449], [.00905, .1, .0449]], badan: [...RANGKA(0), [[0, 0, 0], [.065, .1, .0024]], [[0, .098, -.0507], [.065, .002, .0507]], [[0, -.098, -.0507], [.065, .002, .0507]], [[.0155, 0, -.04], [.0475, .0012, .04]], [[-.0463, 0, -.047], [.0183, .1, .0025]],
    [[.1125, .0985, -.0385], [.0575, .0035, .0015]], [[.1125, 0, -.0385], [.0575, .0035, .0015]], [[.1125, -.0985, -.0385], [.0575, .0035, .0015]]] },
  3: { puncak: PUNCAK + NAIK, pusat: [.104, -.104, 0], dinding: [[-.03675, 0, -.0402], [.00905, .1515, .0295]], badan: [...RANGKA(NAIK), [[.0012, 0, 0], [.0608, .082, .0016]], [[-.033, 0, .0153], [.097, .0553, .0033]], ...[1, -1].flatMap(s => [
    [[.0172, s * .0495, -.0474], [.0479, .002, .0457]], [[.0172, s * .153, -.0467], [.0479, .0015, .042]], [[.0146, s * .1015, -.004], [.0404, .0498, .0008]], [[-.0426, s * .065, -.0514], [.0138, .0136, .0555]], [[.0925, s * .0514, -.022], [.0375, .0015, .0015]], [[.0925, s * .153, -.022], [.0375, .0015, .0015]]])] }
}
/** Letak samping magnet tiap bay. Urutannya di semua program: 0 kiri, 1 kanan, 2 tengah. */
export const SISI = ['kiri', 'kanan', 'tengah'], magnetY = c => [c.magnet.y, -c.magnet.y, 0].slice(0, c.bay)
/** Letak magnet dari tempatnya saat menahan, bila servonya sudah menarik sebanyak t (0-1): [ke depan, ke atas]. v19: rak lurus. 3 payload: lengan yang berputar seperempat putaran. ponytail: kutub magnet yang ikut berputar tidak dihitung, jadi sisa tarikannya sedikit terlalu besar. */
export const geserMagnet = ({ tarik, lengan }, t) => lengan ? [-lengan * (1 - Math.cos(t * Math.PI / 2)), lengan * Math.sin(t * Math.PI / 2)] : [-tarik * t, 0]
/** Kotak dari batas-batasnya. x = ke belakang muka clip, z dari lantai, meter. */
const K = (x0, x1, y0, y1, z0, z1) => ({ k: [[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]] }), sepasang = (x0, x1, y0, y1, z0, z1) => [K(x0, x1, y0, y1, z0, z1), K(x0, x1, -y1, -y0, z0, z1)]
/** Payload yang terbawa: isi, plastik, dan clip, tanpa tatakan. k: kotak [tengah, setengah ukuran, putar z], b: bola, p: prisma [titik, bawah, atas]. clip: [bawah, atas]. m = bagian dari berat, sisanya clip. alas = tinggi bagian bawahnya dari lantai. */
export const BENTUK = {
  beanbag: { clip: [.042, .092], alas: .003, pantul: .05, bagian: [{ ...K(.012, .1155, -.0135, .0135, .003, .102), m: .85 }] },                                             // lebar aslinya 31 mm, tetapi isinya lunak dan bisa terjepit 2 mm di tiap sisi
  bola: { clip: [.051, .102], kaku: true, alas: .002, pantul: .3, bagian: [{ b: [[.074, 0, .0465], .0445], m: .68 }, { ...K(.036, .088, -.016, .016, .002, .006), m: .02 }] },                  // telapak: pengganti gesekan kantong di mangkuk. Tanpa ini berat clip di depan menggulingkan bola begitu tersenggol sedikit
  kubus: { clip: [.03, .081], alas: .01, pantul: .1, bagian: [{ ...K(.0278, .0848, -.0285, .0285, .01, .065), m: .65 }] }                                             // puncak busa 69 mm, 4 mm teratasnya dianggap bisa tertekan, dan plastik longgar di atasnya tidak dihitung: batang penuntun lewat di 70 mm, jadi yang keras membuat kubus terpental begitu drone menunduk sedikit
}
/** Leher plastik kubus dan beanbag: clip menjepit ujung kantong, tidak menyatu dengan payload. Jadi clip bisa bergeser dan menoleh, lalu menempel rata ke magnet walau payload-nya miring. Sumbu payload, x ke belakang.
 *  redam harus lebih besar dari 0,375 x kekakuan x DT: Rapier membagi langkah menjadi 4, jadi pegas dari luar selalu terlambat dan tanpa peredam itu energinya bertambah sendiri (dijaga uji 'dunia').
 *  Di dalam batas main (m, rad) pegasnya lunak, di luarnya plastik sudah kencang. Ke bawah sengaja kaku, ke atas lunak, jadi payload yang dibawa tidak menopang drone di lantai. Clip bola tetap menyatu (kaku): kantongnya ketat, dan di rekaman 23 Desember dasar bola yang dibawa sejajar atau sedikit di atas roda. ponytail: angkanya ditaksir dari rekaman, bukan diukur; ukur dengan menarik clip pelan-pelan kalau perlu lebih tepat. */
const LEHER = { x: .016, geser: { lunak: [150, 150, 800], main: [[-.006, .008], [-.012, .012], [0, 0]], kencang: [3000, 3000, 3000], redam: [4, 4, 4] }, toleh: { lunak: [.1, .1, .03], main: [[-.2, .2], [0, .35], [-.45, .45]], kencang: [.5, 2.5, .5], redam: [8e-4, 2.2e-3, 8e-4] } }
/** Putaran clip terhadap payload, vektor radian di sumbu payload. */
const toleh = ([a, b, c, d], [e, f, g, h]) => { const x = d * e + a * h + b * g - c * f, y = d * f + b * h + c * e - a * g, z = d * g + c * h + a * f - b * e, w = d * h - a * e - b * f - c * g, n = Math.hypot(x, y, z), k = n < 1e-9 ? 2 : 2 * Math.atan2(n, Math.abs(w)) / n * (Math.sign(w) || 1); return [x * k, y * k, z * k] }, silang = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const pegas = ({ lunak, main, kencang, redam }, u, v) => u.map((d, i) => -lunak[i] * d - kencang[i] * (d - jepit(d, ...main[i])) - redam[i] * v[i])
// Tatakan bola: bentuk cetakan Tatakan_bola_91.stl, bulat 91 mm dengan bibir depan rendah. Tatakan lama (Body3.stl) lebarnya 94,4 mm dengan sisi lurus dan sudut di depan; di bay selebar 94,8 mm bentuk itu terjepit begitu drone miring sedikit, walau bolanya terlihat pas di antara batang
const MANGKUK = [...Array(24)].map((_, i) => [.074 + .0455 * Math.cos(i * 15 * DER), .0455 * Math.sin(i * 15 * DER)])
/** Tatakan (carrier) tertinggal di lantai: tidak bergeser, jadi drone tertahan begitu payload mentok ke dinding belakangnya. luar: yang membentur drone. dalam: yang menahan payload; dindingnya sengaja tebal ke luar supaya tidak tertembus. */
const TATAKAN = {
  beanbag: { luar: K(.014, .118, -.0185, .0185, 0, .072), dalam: [K(.014, .124, -.0245, .0245, 0, .003), ...sepasang(.014, .124, .0165, .0245, 0, .072), K(.116, .124, -.0245, .0245, 0, .072)] },
  bola: { luar: { p: [MANGKUK, .009, .058] }, dalam: [K(.029, .119, -.045, .045, 0, .002), ...[-67.5, -22.5, 22.5, 67.5].map(a => ({ k: [[.074 + .0492 * Math.cos(a * DER), .0492 * Math.sin(a * DER), .0235], [.004, .022, .0235], a * DER] }))] },
  kubus: { luar: K(.025, .089, -.032, .032, 0, .02), dalam: [K(.025, .095, -.038, .038, 0, .01), ...sepasang(.025, .095, .03, .038, 0, .02), K(.087, .095, -.038, .038, 0, .02)] }
}
const kolider = ({ k, b, p }) => { const C = RAPIER.ColliderDesc; return k ? C.cuboid(...k[1]).setTranslation(...k[0]).setRotation(sumbuZ(k[2] ?? 0)) : b ? C.ball(b[1]).setTranslation(...b[0]) : C.convexHull(Float32Array.from(p[0].flatMap(([x, y]) => [x, y, p[1], x, y, p[2]]))) }
/** Gaya magnet pada satu jalur tegak clip, N per meter lebar: [ke arah magnet, ke samping, ke atas] pada celah g, geser y, geser z. */
function gayaMagnet(g, y, z) {
  const cari = (T, v) => { let i = 0; while (i < T.length - 2 && T[i + 1] <= v) i++; return [i, (v - T[i]) / (T[i + 1] - T[i])] }, ay = Math.abs(y), az = Math.abs(z); if (g < 0) g = 0; if (g > .0435 || ay > .0495 || az > .0595) return null
  const [i, a] = cari(MAG.g, g), [j, b] = cari(MAG.y, ay), [k, c] = cari(MAG.z, az), ny = MAG.y.length, nz = MAG.z.length, r = [0, 0, 0]
  for (let n = 0; n < 8; n++) { const u = n & 1, v = n >> 1 & 1, w = n >> 2, s = (u ? a : 1 - a) * (v ? b : 1 - b) * (w ? c : 1 - c), t = ((i + u) * ny + j + v) * nz + k + w; r[0] += s * MAG.FG[t]; r[1] += s * MAG.FY[t]; r[2] += s * MAG.FZ[t] }
  return [r[0] / 10, r[1] / 10 * Math.sign(y), r[2] / 10 * Math.sign(z)]
}
const JALUR = [-.0084, -.0042, 0, .0042, .0084]
/** Menjumlahkan gaya h di titik t pada benda S = {c: titik berat, F, M}. Dikirim ke Rapier sekali per langkah: memanggilnya untuk tiap gaya memakan sepertiga waktu hitung. */
const tambah = ({ c, F, M }, h, t) => { const x = t[0] - c[0], y = t[1] - c[1], z = t[2] - c[2]; F[0] += h[0]; F[1] += h[1]; F[2] += h[2]; M[0] += y * h[2] - z * h[1]; M[1] += z * h[0] - x * h[2]; M[2] += x * h[1] - y * h[0] }
const beri = (B, S, bangun) => { B.addForce(V(S.F), bangun); B.addTorque(V(S.M), bangun) }, lawan = h => [-h[0], -h[1], -h[2]], hapus = B => { B.resetForces(false); B.resetTorques(false) }

export class Dunia {
  constructor(cfg, arena, { benih = 1, isi = 1, kebal = false, payload = true, acakPayload = 1 } = {}) {
    this.cfg = cfg; this.arena = arena; this.kebal = kebal; this.r = acak(benih * 31 + 7); this.t = 0; this.benih = benih; this.acakPayload = acakPayload
    const W = this.W = new RAPIER.World(V([0, 0, -G])); W.timestep = DT; W.integrationParameters.lengthUnit = .1; W.integrationParameters.numSolverIterations = 4; W.integrationParameters.contact_natural_frequency = 100          // CCD sengaja mati: aktif di atas 1,2 m/s dan menggetarkan payload sampai lepas; langkah 1 ms sudah cukup rapat untuk dinding 4 cm
    const [x0, y0, x1, y1] = arena.batas, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, gx = Math.max(31, (x1 - x0) / 2 + 3), gy = Math.max(31, (y1 - y0) / 2 + 3), tetap = (d, g, gesek = .5, pantul = .1) => W.createCollider(d.setCollisionGroups(grup(g, 0xffff)).setFriction(gesek).setRestitution(pantul))
    this.lantai = tetap(RAPIER.ColliderDesc.cuboid(gx, gy, .5).setTranslation(cx, cy, -.5), LANTAI, .5)
    const ruas = ([a, b, c, d], t, tebal, g) => tetap(RAPIER.ColliderDesc.cuboid(Math.hypot(c - a, d - b) / 2, tebal, t / 2).setTranslation((a + c) / 2, (b + d) / 2, t / 2).setRotation(sumbuZ(Math.atan2(d - b, c - a))), g, .4)
    for (const s of arena.dinding) ruas(s, TINGGI, .02, DINDING); for (const s of arena.jaring) ruas(s, TINGGI_JARING, .01, JARING)
    for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) ruas([cx + a * gx, cy + b * gy, cx + c * gx, cy + d * gy], 9.1, .1, DINDING); tetap(RAPIER.ColliderDesc.cuboid(gx, gy, .1).setTranslation(cx, cy, 9.2), DINDING)          // gedungnya, sebesar yang digambar di tampilan.js: tinggi terbang tidak dibatasi, jadi drone bisa sampai ke atap atau keluar lewat atas jaring
    for (const { x, y, s } of arena.drop) { tetap(RAPIER.ColliderDesc.cuboid(s / 2, s / 2, KOTAK.alas / 2).setTranslation(x, y, KOTAK.alas / 2), WADAH); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) tetap(RAPIER.ColliderDesc.cuboid(a ? .004 : s / 2, a ? s / 2 : .004, KOTAK.sisi / 2).setTranslation(x + a * s / 2, y + b * s / 2, KOTAK.alas + KOTAK.sisi / 2), WADAH, .3) }
    this.alam = { tanah: (x, y) => { for (const k of arena.drop) if (Math.abs(x - k.x) < k.s / 2 && Math.abs(y - k.y) < k.s / 2) return KOTAK.alas; return 0 }, dinding: (x, y) => { let d = 9; if (this.k.p[2] < TINGGI) for (const s of arena.dinding) d = Math.min(d, jarakRuas(s, x, y)); return d } }
    this.D = new Drone(cfg, benih, isi); this.buatDrone(); this.muat = []; this.tatakan = []; this.susun(payload ? undefined : []); this.taruh(...arena.mulai)
  }
  buatDrone() {
    const { m, c, I } = this.D.massa, W = this.W, B = this.B = W.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setAdditionalMassProperties(m, V(c), V(I), { x: 0, y: 0, z: 0, w: 1 }).setCanSleep(false))
    const pasang = (d, p, gesek, g = grup(DRONE, 0xffff & ~DRONE)) => W.createCollider(d.setTranslation(...p).setDensity(0).setFriction(gesek).setRestitution(.1).setCollisionGroups(g), B), K = h => RAPIER.ColliderDesc.cuboid(...h), diam = grup(DRONE, 0xffff & ~DRONE & ~LANTAI)
    // gesekan rangka 0,1 dirata-rata dengan payload 0,5 menjadi 0,3, sama dengan kontak.py
    const Q = DRONE_BENTUK[this.cfg.bay]; this.rangka = Q.badan.map(([p, h, a]) => pasang(a ? K(h).setRotation(sumbuZ(a)) : K(h), p, .1)); this.rangka.push(pasang(K(Q.dinding[1]).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min), Q.dinding[0], 0))
    const R = this.cfg.roda, [xp, yp] = R.penopang; for (const s of [1, -1]) { pasang(RAPIER.ColliderDesc.cylinder(.005, .0172), [R.x, s * R.jarak / 2, DASAR + .0175], .8, diam); pasang(R.depan ? RAPIER.ColliderDesc.cylinder(.002, R.depan - .0002) : RAPIER.ColliderDesc.ball(.006), [xp, s * yp, DASAR + (R.depan ?? .0064)], .05, diam) }
    this.tumpu = [[R.x, R.jarak / 2, DASAR], [R.x, -R.jarak / 2, DASAR], [xp, yp, DASAR], [xp, -yp, DASAR]]
    this.piring = this.cfg.motor.posisi.map(p => pasang(RAPIER.ColliderDesc.cylinder(.003, this.cfg.motor.jari).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }), p, .1))
  }
  /** Menaruh drone di lantai. baru = true: baterai penuh dan baling-baling utuh. */
  taruh(x, y, h = 0, { isi } = {}) {
    if (isi != null) { this.D.bat = new this.D.bat.constructor(this.cfg.baterai, isi) } this.D.utuh.fill(1); this.D.w.fill(0); this.D.T.fill(0); this.D.hirup.fill(0); this.D.fc.kunci(); this.D.fc.naik = [0, 0, 1]
    const B = this.B; B.setTranslation(V([x, y, -DASAR - .0004]), true); B.setRotation(sumbuZ(h), true); B.setLinvel(V([0, 0, 0]), true); B.setAngvel(V([0, 0, 0]), true)
    this.k = { p: A(B.worldCom()), v: [0, 0, 0], a: [0, 0, 0], w: [0, 0, 0], q: Q(B.rotation()), o: A(B.translation()) }; this.vr = [0, 0]; this.tapak = []; this.beban = [0, 0]; this.tarik = Array(this.cfg.bay).fill(0); this.N = [0, 0, 0, 0]; this.bentur = [0, 0, 0, 0]; this.kena = [0, 0, 0, 0]; this.dekat = []; this.lama = 0; this.sentuhBadan = false; this.sentuhLain = ''
  }
  susun(zona = this.arena.pickup) { for (const p of [...this.muat, ...this.tatakan]) for (const B of new Set([p.B, p.C ?? p.B])) this.W.removeRigidBody(B); this.hidup = []; this.muat = zona.flatMap(isiZona).map(q => this.buatPayload(q)); this.tatakan = this.muat.map(m => this.buatTatakan(m)) }
  buatTatakan({ jenis, warna, id, B: b }) {
    const { x, y } = b.translation(), T = TATAKAN[jenis], B = this.W.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, 0).setRotation(b.rotation())), pasang = (q, g) => this.W.createCollider(kolider(q).setFriction(0).setRestitution(.1).setCollisionGroups(grup(MUATAN, g)), B)
    pasang(T.luar, DRONE); for (const q of T.dalam) pasang(q, MUATAN); return { jenis, warna, id, B, tatakan: true }                // gesekan 0 dirata-rata dengan payload 0,5 menjadi 0,25: kantong plastik di PLA
  }
  buatPayload({ jenis, warna, x, y, arah, z = .0005 }) {
    const b = BENTUK[jenis], W = this.W, m = this.cfg.payload[jenis], n = this.acakPayload, D = RAPIER.RigidBodyDesc.dynamic().setTranslation(x - .06 * Math.cos(arah) + n * .012 * gauss(this.r), y - .06 * Math.sin(arah) + n * .012 * gauss(this.r), z).setRotation(sumbuZ(arah + n * 5 * DER * gauss(this.r))).setLinearDamping(.02).setAngularDamping(.3), B = W.createRigidBody(D), C = b.kaku ? B : W.createRigidBody(D)
    const pasang = (q, B, s) => W.createCollider(kolider(q).setMass(q.m * m).setFriction(.5).setRestitution(b.pantul).setCollisionGroups(grup(MUATAN, s)), B); for (const q of b.bagian) pasang(q, B, 0xffff); pasang({ ...K(0, .016, -.0105, .0105, ...b.clip), m: 1 - b.bagian.reduce((s, q) => s + q.m, 0) }, C, b.kaku ? 0xffff : 0xffff & ~MUATAN)
    const p = { jenis, warna, B, C, jepit: { B: C, clip: b.clip, isi: jenis, warna }, clip: b.clip, m, sisi: null, id: this.nomor = (this.nomor ?? 0) + 1 }; this.hidup.push(p); return p
  }
  servo(ch, i) { const [lo, hi, , n] = this.cfg.fc.servo[i]; return jepit(ch[n - 1], lo, hi) }                                                    // servo 1-4 mengikuti kanal, dibatasi min dan max seperti di Betaflight
  /** Satu langkah 1 ms. ch: 16 kanal radio dalam us. */
  langkah(ch) {
    const { B, W, D, k } = this, R = this.cfg.roda, M = this.cfg.magnet, q = Q(B.rotation()), v = A(B.linvel()), w = A(B.angvel()), p = A(B.worldCom()), o = A(B.translation()), qi = balik(q)
    k.a = v.map((x, i) => (x - k.v[i]) / DT); k.v = v; k.p = p; k.q = q; k.o = o; k.w = putar(qi, w); D.langkah(DT, k, ch, this.alam); const S = { c: p, F: putar(q, D.F), M: putar(q, D.M) }
    // --- roda dan penopang depan: pegas ke lantai, lalu gesekan. Tenaga motor roda terbatas: makin berat bebannya makin lambat, dan macet saat drone mentok. 1,06 dan 0,1 = rugi gesekan penopang saat maju dan saat memutar, supaya stik penuh di lantai tetap R.maju dan R.putar
    const pulsa = i => { const x = jepit((this.servo(ch, i) - 1500) / 400, -1, 1); return Math.abs(x) < .06 ? 0 : x }, laju = 1.06 * R.maju, maju = pulsa(0) * laju, belok = R.campur ? pulsa(1) * (R.putar * DER * R.jarak / 2 + .1 * R.maju) : 0, f = putar(q, [1, 0, 0]), fl = Math.hypot(f[0], f[1]) || 1, fx = f[0] / fl, fy = f[1] / fl
    for (const i of [0, 1]) this.vr[i] += ((R.campur ? jepit(maju + (i ? -belok : belok), -laju, laju) : pulsa(i) * laju) - this.vr[i] - this.beban[i] * R.maju / R.dorong) * DT / R.jeda; this.beban = [0, 0]
    if (o[2] < .25) for (let i = 0; i < 4; i++) {
      const r = putar(q, this.tumpu[i]), t = [o[0] + r[0], o[1] + r[1], o[2] + r[2]]; if (t[2] >= 0) { this.N[i] = 0; this.tapak[i] = null; continue }
      const d = [t[0] - p[0], t[1] - p[1], t[2] - p[2]], vx = v[0] + w[1] * d[2] - w[2] * d[1], vy = v[1] + w[2] * d[0] - w[0] * d[2], vz = v[2] + w[0] * d[1] - w[1] * d[0], n = this.N[i] = jepit(-8000 * t[2] - 60 * vz, 0, 150); let sx = vx, sy = vy, mu = .06
      if (i < 2) { sx -= this.vr[i] * fx; sy -= this.vr[i] * fy; mu = R.gesek }
      // ban menggigit lantai seperti pegas kaku dan baru meluncur kalau gayanya melewati batas gesek. Gesekan yang sebanding dengan laju selip membuat drone yang tertahan payload di satu sisi berputar pelan sendiri; di rekaman arahnya tetap
      const a = this.tapak[i] ??= [0, 0]; a[0] += sx * DT; a[1] += sy * DT; let hx = -5000 * a[0] - 40 * sx, hy = -5000 * a[1] - 40 * sy; const h = Math.hypot(hx, hy); if (h > mu * n) { hx *= mu * n / h; hy *= mu * n / h; a[0] = -hx / 5000; a[1] = -hy / 5000 }
      if (i < 2) this.beban[i] = hx * fx + hy * fy; tambah(S, [hx, hy, n], t)
    } else this.N.fill(0)
    // --- magnet dan semburan baling-baling, hanya untuk payload di dekat drone
    if (this.lama++ % 10 === 0) { const L = this.muat.filter(m => { const t = m.B.translation(); return Math.hypot(t.x - o[0], t.y - o[1]) < 1.3 }); for (const m of this.dekat) if (!L.includes(m)) m.sisi = null; this.dekat = L }
    if (this.lama % 50 === 1) this.hidup = this.muat.filter((m, i) => {                                                                                                                  // payload yang diam lebih dari 2 m dari drone dipadamkan bersama tatakannya: di Rapier benda tidur pun memakan 40% waktu hitungnya. Clip-nya harus sudah tidur juga: benda yang dipadamkan selagi bangun tidak dihapus Rapier 0.19.3 dari daftar sentuhan, lalu mesinnya macet ("unreachable") dan halaman membeku (dijaga uji 'dunia')
      const jauh = B => { const t = B.translation(); return Math.hypot(t.x - o[0], t.y - o[1]) > 2 }, T = this.tatakan[i]?.B, hidup = !jauh(m.B) || m.B.isEnabled() && !(m.B.isSleeping() && m.C.isSleeping())
      if (m.B.isEnabled() !== hidup) for (const B of [m.B, m.C]) B.setEnabled(hidup); if (T && T.isEnabled() !== (hidup || !jauh(T))) T.setEnabled(!T.isEnabled()); return hidup
    })
    const Y = magnetY(this.cfg), dorong = D.T.reduce((a, b) => a + b); for (const m of this.hidup) this.leher(m); for (const m of this.dekat) { m.g = Y.map(() => 9); m.tekan = 0; m.t = A(m.C.translation()); m.q = Q(m.C.rotation()) }
    for (const s of Y.keys()) {
      const tuju = jepit((this.servo(ch, 2 + s) - 1000) / 1000, 0, 1); this.tarik[s] += jepit(tuju - this.tarik[s], -DT / M.waktu, DT / M.waktu); const [dx, dz] = geserMagnet(M, this.tarik[s]), xm = M.x + dx, zm = M.z + dz, ym = Y[s]
      for (const m of this.dekat) {
        const { t, q: mq } = m, zc = (m.clip[0] + m.clip[1]) / 2, tengah = putar(mq, [0, 0, zc]), pd = putar(qi, [t[0] + tengah[0] - o[0], t[1] + tengah[1] - o[1], t[2] + tengah[2] - o[2]]); if (Math.abs(pd[0]) > .15 || Math.abs(pd[1] - ym) > .08 || Math.abs(pd[2] - M.z) > .1) continue
        m.g[s] = pd[0] + .0277; const zt = jepit(zc - (pd[2] - M.z), m.clip[0] + .004, m.clip[1] - .004)
        for (const a of JALUR) {
          const e = putar(mq, [0, a, zc]), c = putar(qi, [t[0] + e[0] - o[0], t[1] + e[1] - o[1], t[2] + e[2] - o[2]]), F = gayaMagnet(Math.max(c[0], -.0277) - xm, c[1] - ym, c[2] - zm); if (!F) continue                       // clip tidak bisa lebih dekat dari muka dinding, walau benturan Rapier menembus 1 mm
          const u = .0042 * M.kuat, h = putar(q, [-F[0] * u, F[1] * u, F[2] * u]), z = putar(mq, [0, a, zt]), titik = [t[0] + z[0], t[1] + z[1], t[2] + z[2]]; m.tekan += F[0] * u; tambah(m.S ??= { c: A(m.C.worldCom()), F: [0, 0, 0], M: [0, 0, 0] }, h, titik); tambah(S, lawan(h), titik)
        }
      }
    }
    for (const m of this.dekat) this.gesekClip(m, q, qi, o, S)
    for (const m of this.dekat) {
      const sisi = m.g.findIndex(g => g < .006); m.sisi = sisi < 0 ? null : sisi; if (dorong < 1 || m.sisi !== null) continue
      const t = m.B.worldCom(), dx = t.x - o[0], dy = t.y - o[1], r = Math.hypot(dx, dy) + 1e-6, h = Math.max(o[2] - t.z, 0); if (h <= 0) continue                             // angin baling-baling yang menyebar di lantai: payload ringan bisa tergeser bila drone melayang rendah tepat di sampingnya
      const vj = Math.sqrt(dorong / (.18 * 2 * Math.PI * RHO)), lt = Math.exp(-t.z / .15) / (1 + (h / 1.5) ** 2) * Math.min(vj / Math.max(r, .3), 9) * jepit(r / .25, 0, 1), bw = Math.sqrt(dorong / 4 / (2 * RHO * .0248)) * 1.6 * Math.exp(-((r / .22) ** 2)) / (1 + (h / 1.2) ** 2), f = .5 * RHO * .011 * lt * lt
      const { F } = m.P ??= { F: [0, 0, 0], M: [0, 0, 0] }; F[0] += f * dx / r; F[1] += f * dy / r; F[2] -= .5 * RHO * .006 * bw * bw
    }
    for (const m of this.hidup) { const bangun = m.gerak || !!m.tekan; if (m.S) beri(m.C, m.S, bangun); if (m.P) beri(m.B, m.P, bangun) }
    hapus(B); beri(B, S, true); W.step(); this.t += DT; if (this.lama % 10 === 0) this.periksaSentuhan()
  }
  /** Leher plastik antara clip dan payload: pegas dan peredam yang sama besar di kedua benda. Yang sudah tidur dibiarkan tidur. */
  leher(m) {
    const { B, C } = m, tidur = [B.isSleeping(), C.isSleeping()]; m.gerak = false; m.S = m.P = null; if (tidur[0] && tidur[1]) return
    hapus(B); if (B === C) return; hapus(C); const q = Q(B.rotation()), qi = balik(q), qc = Q(C.rotation()), j = [LEHER.x, 0, (m.clip[0] + m.clip[1]) / 2], cb = A(B.worldCom()), cc = A(C.worldCom()), vb = A(B.linvel()), vc = A(C.linvel()), wb = A(B.angvel()), wc = A(C.angvel()), tb = A(B.translation()), tc = A(C.translation()), rb = putar(q, j), rc = putar(qc, j)
    const pb = tb.map((v, i) => v + rb[i]), pc = tc.map((v, i) => v + rc[i]), laju = (v, w, p, c) => { const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2]; return [v[0] + w[1] * z - w[2] * y, v[1] + w[2] * x - w[0] * z, v[2] + w[0] * y - w[1] * x] }, a = laju(vb, wb, pc, cb), b = laju(vc, wc, pc, cc)
    const F = putar(q, pegas(LEHER.geser, putar(qi, pc.map((v, i) => v - pb[i])), putar(qi, b.map((v, i) => v - a[i])))), u = toleh(qi, qc), m0 = pegas(LEHER.toleh, u, putar(qi, wc.map((v, i) => v - wb[i]))), s = silang(u, m0), s2 = silang(u, s), M = putar(q, m0.map((v, i) => v + s[i] / 2 + s2[i] / 12))
    m.S = { c: cc, F: [0, 0, 0], M: [...M] }; m.P = { c: cb, F: [0, 0, 0], M: lawan(M) }; tambah(m.S, F, pc); tambah(m.P, lawan(F), pc); for (const s of [m.S, m.P]) for (const k of ['F', 'M']) { const p = silang(wb, s[k]); s[k] = s[k].map((v, i) => v + .375 * DT * p[i]) }          // arah gaya dimajukan sebesar keterlambatan tadi, supaya payload yang berputar di udara tidak makin cepat
    if (tidur[0] || tidur[1]) m.gerak = Math.hypot(...(tidur[0] ? vc : vb)) > .04 || Math.hypot(...(tidur[0] ? wc : wb)) > .5
  }
  /** Gesekan clip terhadap dinding magnet di empat sudut clip: diam seperti pegas kaku sampai batas gesek x gaya tekan, lalu meluncur. Gesekan bawaan Rapier merayap 1-3 mm tiap drone berayun, jadi di pasangan ini dimatikan. */
  gesekClip(m, q, qi, o, S) {
    const { t, q: mq } = m, C = [], k = 1000, c = 1.5                                                                                 // clip hanya 16-19 g: pegas yang lebih kaku membuatnya bergetar di langkah 1 ms
    if (m.tekan > .05) for (const y of [-.0105, .0105]) for (const z of [m.clip[0] + .004, m.clip[1] - .004]) { const r = putar(mq, [0, y, z]), w = [t[0] + r[0], t[1] + r[1], t[2] + r[2]]; C.push([w, putar(qi, [w[0] - o[0], w[1] - o[1], w[2] - o[2]])]) }
    const kena = C.filter(([, b]) => b[0] < -.0277 + .0009 && b[0] > -.034).length, L = m.jangkar ??= []; if (!kena) { L.length = 0; return } const batas = this.cfg.magnet.gesek * m.tekan / kena
    C.forEach(([w, b], i) => {
      if (!(b[0] < -.0277 + .0009 && b[0] > -.034)) { L[i] = null; return } const a = L[i] ??= { y: b[1], z: b[2], b }, dy = b[1] - a.y, dz = b[2] - a.z; let fy = -k * dy - c * (b[1] - a.b[1]) / DT, fz = -k * dz - c * (b[2] - a.b[2]) / DT; const n = Math.hypot(fy, fz); a.b = b
      if (n > batas) { fy *= batas / n; fz *= batas / n; a.y = b[1] + fy / k; a.z = b[2] + fz / k } const h = putar(q, [0, fy, fz]); tambah(m.S, h, w); tambah(S, lawan(h), w)
    })
  }
  /** Berapa meter bagian bawah payload lebih rendah dari roda. Di atas 0 payload terseret di lantai saat drone mendarat lagi. */
  seret(m) { const t = m.B.translation(), { o, q } = this.k; return DASAR - putar(balik(q), [t.x - o[0], t.y - o[1], t.z - o[2]])[2] - BENTUK[m.jenis].alas }
  bersentuhan(c, saring = () => true) { let kena = null; this.W.contactPairsWith(c, d => { if (!kena && saring(d)) this.W.contactPair(c, d, m => { if (m.numContacts() > 0) kena = d }) }); return kena }
  periksaSentuhan() {
    const { D } = this, laju = Math.hypot(...this.k.v); this.sentuhBadan = !!this.bersentuhan(this.lantai, d => this.rangka.includes(d) || this.piring.includes(d)); this.sentuhLain = ''
    for (let i = 0; i < 4; i++) {
      const c = this.bersentuhan(this.piring[i]); this.kena[i] = c ? this.kena[i] + .01 : 0; if (!c) continue; const g = c.collisionGroups() >>> 16; this.sentuhLain = g & JARING ? 'jaring' : g & DINDING ? 'dinding' : g & WADAH ? 'kotak' : g & MUATAN ? 'payload' : 'lantai'
      if (!this.kebal && D.utuh[i] === 1 && D.w[i] > 250 && !(g & MUATAN) && (g & JARING || laju > .9 || this.kena[i] > .12)) D.utuh[i] = .5                                    // 7 inci tanpa pelindung: kena jaring atau membentur dinding cukup keras = patah
    }
  }
  get dilantai() { return this.N.some(n => n > 0) || this.sentuhBadan }
  tutup() { this.W.free() }
}
