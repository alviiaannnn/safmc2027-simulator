"""Dijalankan DI DALAM Fusion (Utilities > Scripts, atau lewat Claude, mode baca saja) saat dokumen SAFMC 2027 terbuka. Menulis mesh.bin dan mesh.json ke folder ini. Sesudah itu: python cad.py"""
import adsk.core, adsk.fusion, json, os, array

OUT = r'D:\PROJECT\SAFMC 2027\simulator\alat'          # ganti ke letak folder alat/ di laptop ini

def warna(b):
    a = b.appearance
    if a is None: return None, None
    for i in range(a.appearanceProperties.count):
        p = adsk.core.ColorProperty.cast(a.appearanceProperties.item(i))
        if p and p.value: return a.name, [p.value.red, p.value.green, p.value.blue]
    return a.name, None

def run(_context: str):
    os.makedirs(OUT, exist_ok=True)
    app = adsk.core.Application.get()
    root = adsk.fusion.Design.cast(app.activeProduct).rootComponent
    B = [('ROOT', b) for b in root.bRepBodies if b.isVisible]
    for o in root.allOccurrences:
        if not o.isVisible: continue
        for b in o.bRepBodies:
            if b.isVisible: B.append((o.fullPathName, b))
    daftar = []; tot = 0
    f = open(os.path.join(OUT, 'mesh.bin'), 'wb'); pos = 0
    for path, b in B:
        c = b.meshManager.createMeshCalculator()
        c.setQuality(adsk.fusion.TriangleMeshQualityOptions.LowQualityTriangleMesh)
        m = c.calculate()
        v = array.array('f', m.nodeCoordinatesAsFloat); idx = array.array('i', m.nodeIndices)
        f.write(v.tobytes()); f.write(idx.tobytes())
        nm, col = warna(b)
        P = [v[i::3] for i in range(3)]
        daftar.append(dict(path=path, nama=b.name, bahan=nm, warna=col, vol=round(b.volume, 3), nv=len(v)//3, nt=len(idx)//3, off=pos, bb=[round(min(q)*10, 1) for q in P] + [round(max(q)*10, 1) for q in P]))
        pos += len(v)*4 + len(idx)*4; tot += len(idx)//3
    f.close()
    json.dump(daftar, open(os.path.join(OUT, 'mesh.json'), 'w'))
    print(len(B), 'badan', tot, 'segitiga')
    for d in daftar: print(d['nt'], d['path'][-46:], '|', d['nama'], '|', d['bahan'], d['warna'], d['vol'], d['bb'])
