"""Tabel gaya magnet N52 20x10x10 mm pada satu jalur tegak clip (tinggi 51 mm), per meter lebar jalur. Rumus dari semi-otonom-drone/kontak.py (pelat baja 0,45 mm jenuh 1,6 MA/m). Magnet lain: ganti ukuran (.020, .010, .010) dan Br, lalu python magnet.py dan node ../buat.mjs."""
import sys, os, json, numpy as np; os.chdir(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, '../../semi-otonom-drone'); sys.dont_write_bytecode = True
from kontak import B, u0, Ms, T
Br = 1.45; g = np.r_[np.arange(0, 10, .5), np.arange(10, 20, 1), np.arange(20, 44.1, 2)] * 1e-3; y = np.arange(0, 50.1, 2.5) * 1e-3; z = np.arange(0, 60.1, 3) * 1e-3; q = np.linspace(-.0255, .0255, 27)
Y, Z = np.meshgrid(y, z, indexing='ij'); U = np.zeros((len(g), len(y), len(z)))
for i, G in enumerate(g):
    ZZ = Z[..., None] + q; bx, by, bz = B(np.full(ZZ.shape, max(G, 2e-4)), np.broadcast_to(Y[..., None], ZZ.shape), ZZ, .020, .010, .010, Br); U[i] = -T * (bx ** 2 / (2 * u0) + Ms * np.minimum(np.hypot(by, bz), 1.)).mean(2) * .051
FG, FY, FZ = np.gradient(U, g, axis=0), -np.gradient(U, y, axis=1), -np.gradient(U, z, axis=2); FY[:, 0], FZ[:, :, 0] = 0, 0      # N per meter lebar: FG + = menuju magnet; FY, FZ = arah menjauh dari sumbu (negatif = ditarik ke tengah)
w = np.array([-.0084, -.0042, 0, .0042, .0084]); f = lambda G, dy, dz: sum(np.interp(G, g, [np.interp(abs(dy + a), y, FG[i, :, int(round(dz / .003))]) for i in range(len(g))]) for a in w) * .0042
print('tarik clip di tengah, celah 4,3 mm: %.2f N; beanbag (geser 4,85 mm, turun 5,3): %.2f; kubus (turun 16,8): %.2f; mundur 20 mm: %.2f' % (f(.0043, 0, 0), f(.0043, .00485, .0053), f(.0043, .00485, .0168), f(.0243, 0, 0)))
r = lambda A: [int(v) for v in np.round(A.ravel() * 10)]
json.dump(dict(g=[round(float(v), 5) for v in g], y=[round(float(v), 5) for v in y], z=[round(float(v), 5) for v in z], FG=r(FG), FY=r(FY), FZ=r(FZ)), open('../src/magnet.json', 'w'), separators=(',', ':'))
print(U.shape, os.path.getsize('../src/magnet.json') // 1024, 'KB; FG maks', FG.max().round(0))
