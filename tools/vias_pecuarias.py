"""Prepara las vías pecuarias oficiales para la app (carpeta vp/, una hoja de 1° x 1° por archivo).

Fuentes (se descargan a mano o con curl en la carpeta que se pasa como primer argumento):
  miteco/x/RGVP_BDN_2024.*               Red General de Vías Pecuarias, MITECO 2024
  cyl/x/vvpp_cyl_ejes/vvpp_cyl_ejes.*    Ejes de vías pecuarias, Junta de Castilla y León
  clm/*.json                             Servicio Vector/Vias_Pecuarias (capa 0), Castilla-La Mancha, GeoJSON en EPSG:25830
Uso: pip install pyshp pyproj shapely && python3 -I tools/vias_pecuarias.py CARPETA vp VERSION

De Castilla y León y Castilla-La Mancha solo se añade lo que falta en el mapa nacional (a más de 60 m).
"""
import collections, glob, json, math, os, re, sys
import numpy
import shapefile
from pyproj import Transformer
from shapely import transform
from shapely.geometry import LineString, box, shape
from shapely.ops import linemerge
from shapely.strtree import STRtree

SRC, OUT, VER = sys.argv[1], sys.argv[2], int(sys.argv[3])
TYPES = ['Cañada', 'Cordel', 'Vereda', 'Colada', 'Lugar asociado', 'Otra']
T_NAC = {'CA': 0, 'COR': 1, 'VE': 2, 'CO': 3, 'LA': 4, 'OV': 5}
T_CYL = {'Cañada Real': 0, 'Cañada': 0, 'Cordel': 1, 'Vereda': 2, 'Colada': 3, 'Lugares Asociados': 4}
T_CLM = {'CÑ': 0, 'CR': 1, 'VR': 2, 'CL': 3, 'DS': 4, 'AB': 4}
TOL = 3          # simplificación, en metros
FAR, MINLEN = 60, 150


def parts(s):
    p = [(q[0], q[1]) for q in s.points]
    k = list(s.parts) + [len(p)]
    return [LineString(p[a:b]) for a, b in zip(k, k[1:]) if b - a > 1]


def clean(n):
    n = re.sub(r'\s+', ' ', str(n or '')).strip(' .-')
    n = re.sub(r'^\d+\s*-\s*', '', n)
    if n.isupper():
        n = n.title()
        n = re.sub(r'\b(De|Del|La|Las|Los|El|Y|A|Al|O|En|Por)\b', lambda m: m[0].lower(), n)
    return n[:1].upper() + n[1:]


def rdr(p):
    return shapefile.Reader(os.path.join(SRC, p), encoding='utf-8', encodingErrors='replace')


rows, km = [], collections.Counter()   # (línea, nombre, tipo, estado)
nat = []
for sr in rdr('miteco/x/RGVP_BDN_2024').iterShapeRecords():
    r = sr.record
    for l in parts(sr.shape):
        rows.append((l, clean(r['nb_via']), T_NAC[r['cd_tipo_vp']], int(r['cd_est_vp'])))
        nat.append(l)
        km[r['NUT2_NOM']] += l.length / 1000
tree = STRtree(nat)


def missing(l):
    """Trozos de l que no tienen ninguna vía del mapa nacional a menos de FAR metros."""
    near = [nat[i] for i in tree.query(l, predicate='dwithin', distance=FAR)]
    rest = l
    for n in near:
        rest = rest.difference(n.buffer(FAR, quad_segs=4))
        if rest.is_empty:
            return []
    return [g for g in getattr(rest, 'geoms', [rest]) if g.length >= MINLEN]


add = collections.Counter()
for sr in rdr('cyl/x/vvpp_cyl_ejes/vvpp_cyl_ejes').iterShapeRecords():
    r = sr.record
    for l in parts(sr.shape):
        for g in missing(l):
            rows.append((g, clean(r['n_vp']), T_CYL[r['n_categori']], 2 if str(r['b_clasfica']) == 'True' else 1))
            add['Castilla y León'] += g.length / 1000
cats = collections.Counter()
for f in sorted(glob.glob(os.path.join(SRC, 'clm/*.json'))):
    for x in json.load(open(f))['features']:
        p = x['properties']
        if not x['geometry']:
            continue
        cats[p['CATEGORIA'], p['DOCU']] += 1
        full = clean(p['NUM_NOM'])
        g0 = shape(x['geometry'])
        for l in getattr(g0, 'geoms', [g0]):
            for g in missing(l):
                rows.append((g, re.sub(r'^(Cl|Cr|Cñ|Cd|Cc|Vr|Vd|Ds)\s+(de|del|de la)\b', lambda m: {'Cl': 'Colada', 'Cr': 'Cordel', 'Cñ': 'Cañada', 'Cd': 'Cordel', 'Cc': 'Cordel', 'Vr': 'Vereda', 'Vd': 'Vereda', 'Ds': 'Descansadero'}[m[1]] + ' ' + m[2], full),
                             T_CLM.get(str(p['CATEGORIA']).upper()[:2], 5), 2 if re.search('CL|DS', str(p['DOCU'])) else 1))
                add['Castilla-La Mancha'] += g.length / 1000
print('CLM categorías', cats.most_common(30))
print('añadido', dict(add))

wgs = Transformer.from_crs(25830, 4326, always_xy=True)
groups = collections.defaultdict(list)
for l, *k in rows:
    groups[tuple(k)].append(l)


def poly(pts):   # polilínea codificada, 5 decimales
    out, pa, po = [], 0, 0
    for lo, la in pts:
        a, o = round(la * 1e5), round(lo * 1e5)
        for v in (a - pa, o - po):
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 32:
                out.append(chr((32 | (v & 31)) + 63))
                v >>= 5
            out.append(chr(v + 63))
        pa, po = a, o
    return ''.join(out)


tiles = collections.defaultdict(list)
for k, ls in groups.items():
    m = linemerge(ls) if len(ls) > 1 else ls[0]
    for l in getattr(m, 'geoms', [m]):
        if l.length < 15:
            continue
        g = transform(l.simplify(TOL), lambda c: numpy.column_stack(wgs.transform(c[:, 0], c[:, 1])))
        x0, y0, x1, y1 = g.bounds
        for la in range(math.floor(y0), math.floor(y1) + 1):
            for lo in range(math.floor(x0), math.floor(x1) + 1):
                c = g.intersection(box(lo, la, lo + 1, la + 1))
                for q in getattr(c, 'geoms', [c]):
                    if q.geom_type == 'LineString' and not q.is_empty:
                        tiles[la, lo].append((k, poly(q.coords)))

os.makedirs(OUT, exist_ok=True)
for f in glob.glob(OUT + '/*.json'):
    os.remove(f)
idx = {'v': VER, 'types': TYPES, 'km': {k: round(v + add[k]) for k, v in km.items() if v > 50}, 't': {}}
for (la, lo), it in sorted(tiles.items()):
    names = sorted({k[0] for k, _ in it})
    ni = {n: i for i, n in enumerate(names)}
    s = json.dumps({'n': names, 'w': [[ni[k[0]], k[1], k[2], p] for k, p in it]}, ensure_ascii=False, separators=(',', ':'))
    open(f'{OUT}/{la}_{lo}.json', 'w', encoding='utf-8').write(s)
    idx['t'][f'{la}_{lo}'] = len(s.encode())
open(OUT + '/index.json', 'w', encoding='utf-8').write(json.dumps(idx, ensure_ascii=False, separators=(',', ':')))
print(idx['km'], len(idx['t']), 'hojas', sum(idx['t'].values()) / 1e6, 'MB')
