"""mesh.bin dari ambil_cad.py -> ../src/cad.json: sumbu drone (x depan, y kiri, z atas), 0,1 mm, dikelompokkan menurut warna dan bagian yang bergerak."""
import json, numpy as np, base64, os; os.chdir(os.path.dirname(os.path.abspath(__file__)))
D = json.load(open('mesh.json')); raw = open('mesh.bin', 'rb').read(); K = {}
buang = ('Spacer', 'sekrup', 'representasi', 'Pelat', 'Terminal', 'Poros D', 'Tutup belakang', 'Poros output')
for d in D:
    n, p = d['nama'], d['path']
    if any(b in n for b in buang): continue
    v = np.frombuffer(raw, np.float32, d['nv'] * 3, d['off']).reshape(-1, 3) * 100; i = np.frombuffer(raw, np.int32, d['nt'] * 3, d['off'] + d['nv'] * 12)
    v = np.round(v * [-1, -1, 1]).astype(np.int64)                         # Fusion: depan = -x. Putar 180 derajat terhadap z
    sisi = 'kiri' if v[:, 1].mean() > 0 else 'kanan'; warna = d['warna'] or [90, 90, 90]
    g = 'diam'
    if 'Roda' in p and n in ('Roda', 'Body2', 'Body3'): g = 'roda-' + sisi; warna = {'Roda': [235, 235, 230], 'Body2': [28, 28, 30], 'Body3': [150, 150, 150]}[n]
    elif n.startswith('Linear Gear') or n == 'Tempat Magnet': g = 'rak-' + sisi
    elif n == 'Gear': g = 'gigi-' + sisi
    elif n in ('Body42', 'Body43', 'Body44'): g = 'tongkat-' + {'Body42': 'kiri', 'Body43': 'tengah', 'Body44': 'kanan'}[n]; warna = [70, 200, 90] if n == 'Body43' else [205, 205, 195]
    elif 'EPX' in (d['bahan'] or ''): warna = [44, 45, 48]
    elif 'L298N' in p: warna = [170, 30, 30]
    u, inv = np.unique(v, axis=0, return_inverse=True); t = inv.ravel()[i].reshape(-1, 3); t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    K.setdefault((g, tuple(warna)), []).append((u, t))
O = []; tot = 0
for (g, w), L in K.items():
    off = 0; V, T = [], []
    for u, t in L: V.append(u); T.append(t + off); off += len(u)
    V, T = np.vstack(V), np.vstack(T); assert len(V) < 65536 and np.abs(V).max() < 32767; tot += len(T)
    O.append(dict(g=g, w='#%02x%02x%02x' % w, v=base64.b64encode(V.astype('<i2').tobytes()).decode(), i=base64.b64encode(T.astype('<u2').tobytes()).decode())); print(g, w, len(V), len(T), (V.min(0) / 10).round(1), (V.max(0) / 10).round(1))
f = '../src/cad.json'; json.dump(O, open(f, 'w'), separators=(',', ':')); print(tot, 'segitiga', os.path.getsize(f) // 1024, 'KB')
