#!/usr/bin/env python3
"""Crea el índice de lugares del buscador (carpeta lugares/) a partir de Overture Maps (datos de OpenStreetMap y otros).

  pip install pyarrow duckdb numpy scipy
  python3 tools/lugares.py descargar CARPETA     # baja los datos de España, Portugal y Andorra (unos 80 MB)
  python3 tools/lugares.py crear CARPETA 1       # escribe lugares/*.txt; sube el número para que los móviles los renueven

Cada línea: nombre \\t otros nombres \\t tipo \\t provincias \\t lat*1e4 \\t lon*1e4 \\t extra
  extra = habitantes (C T V), altitud (K O) o «sur,oeste,norte,este» en milésimas de grado (zonas y embalses)
Tipos: R comunidad, D provincia, M comarca, Z sierra, P espacio protegido, W valle, I isla, E embalse o lago,
       C ciudad, T villa, V pueblo, H aldea, N barrio o pedanía, K pico, O puerto o collado, B playa, A camping,
       S ermita o iglesia, F castillo o torre, J cortijo, finca o casa, G gasolinera, Y mirador, U fuente, X cascada, L cueva, Q río
"""
import json, os, re, sys, unicodedata
REL = 'overturemaps-us-west-2/release/2026-12-16.0/'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lugares')

def descargar(d):
    import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.parquet as pq
    ca = os.environ.get('SSL_CERT_FILE')
    f = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'), **({'tls_ca_file_path': ca} if ca else {}))
    F = pc.field; os.makedirs(d, exist_ok=True)
    bb = None
    for x0, y0, x1, y1 in [(-9.6, 35.8, 4.4, 43.9), (-18.3, 27.5, -13.3, 29.5), (-17.4, 32.3, -16.2, 33.2), (-31.4, 36.8, -24.9, 39.8)]:
        q = (F('bbox', 'xmin') < x1) & (F('bbox', 'xmax') > x0) & (F('bbox', 'ymin') < y1) & (F('bbox', 'ymax') > y0)
        bb = q if bb is None else bb | q
    t = ds.dataset(REL + 'theme=divisions/type=division', filesystem=f).to_table(filter=F('country').isin(['ES', 'PT', 'AD', 'GI']),
        columns=['country', 'subtype', 'class', 'names', 'hierarchies', 'population', 'local_type', 'bbox'])
    pq.write_table(t, f'{d}/division.parquet')
    for w in ('land', 'water', 'land_use'):
        s = ds.dataset(REL + 'theme=base/type=' + w, filesystem=f)
        cols = [c for c in ('subtype', 'class', 'names', 'elevation', 'bbox') if c in s.schema.names]
        pq.write_table(s.to_table(filter=bb & ~F('names', 'primary').is_null(), columns=cols), f'{d}/{w}.parquet')
    # edificios con nombre (512 archivos: se leen a la vez), instalaciones y gasolineras
    from concurrent.futures import ThreadPoolExecutor
    import pyarrow as pa
    for w, t, cols in (('infra', 'theme=base/type=infrastructure', ['names', 'class', 'bbox']), ('bld', 'theme=buildings/type=building', ['names', 'subtype', 'class', 'bbox']), ('place', 'theme=places/type=place', ['names', 'basic_category', 'confidence', 'bbox'])):
        P = [x.path for x in f.get_file_info(fs.FileSelector(REL + t))]
        g = lambda p: ds.dataset(p, filesystem=f, format='parquet').to_table(filter=bb & ~F('names', 'primary').is_null(), columns=cols)
        with ThreadPoolExecutor(24) as e: pq.write_table(pa.concat_tables(e.map(g, P)), f'{d}/{w}.parquet')

# Comarcas muy conocidas que no vienen en los datos: el sitio y el tamaño salen de sus pueblos
COMARCAS = {
 'Las Hurdes|Cáceres': 'Caminomorisco;Pinofranqueado;Nuñomoral;Ladrillar;Casares de las Hurdes', 'La Vera|Cáceres': 'Jarandilla de la Vera;Villanueva de la Vera;Jaraíz de la Vera;Cuacos de Yuste;Madrigal de la Vera',
 'Valle del Jerte|Cáceres': 'Tornavacas;Jerte;Cabezuela del Valle;Navaconcejo;El Torno;Casas del Castañar', 'Valle del Ambroz|Cáceres': 'Hervás;Baños de Montemayor;Aldeanueva del Camino;Abadía;Segura de Toro',
 'Sierra de Gata|Cáceres': 'Gata;Hoyos;San Martín de Trevejo;Robledillo de Gata;Valverde del Fresno;Torre de Don Miguel', 'Las Villuercas|Cáceres': 'Guadalupe;Cañamero;Logrosán;Navezuelas;Berzocana;Alía', 'Los Ibores|Cáceres': 'Castañar de Ibor;Bohonal de Ibor;Navalvillar de Ibor;Fresnedoso de Ibor',
 'La Siberia|Badajoz': 'Herrera del Duque;Talarrubias;Puebla de Alcocer;Valdecaballeros;Helechosa de los Montes;Siruela', 'La Serena|Badajoz': 'Castuera;Cabeza del Buey;Zalamea de la Serena;Campanario', 'Tierra de Barros|Badajoz': 'Almendralejo;Villafranca de los Barros;Aceuchal;Ribera del Fresno', 'Tentudía|Badajoz': 'Monesterio;Calera de León;Fuentes de León;Segura de León',
 'La Alcarria|Guadalajara': 'Brihuega;Pastrana;Cifuentes;Sacedón;Trillo;Torija', 'Señorío de Molina|Guadalajara': 'Molina de Aragón;Checa;Orea;Tartanedo;Milmarcos;Corduente', 'Sierra Norte de Guadalajara|Guadalajara': 'Majaelrayo;Tamajón;Atienza;Cantalojas;Valverde de los Arroyos;Sigüenza',
 'Serranía Alta de Cuenca|Cuenca': 'Tragacete;Beteta;Uña;Las Majadas;Vega del Codorno;Priego', 'La Manchuela|Albacete': 'Casas-Ibáñez;Alcalá del Júcar;Jorquera;Mahora', 'Sierra del Segura (Albacete)|Albacete': 'Yeste;Nerpio;Letur;Riópar;Elche de la Sierra;Molinicos', 'Sierra de Alcaraz|Albacete': 'Alcaraz;Vianos;Paterna del Madera;Bogarra;Peñascosa',
 'Montes de Toledo|Toledo': 'Los Navalmorales;San Pablo de los Montes;Hontanar;Los Navalucillos;Los Yébenes;Retuerta del Bullaque', 'La Jara|Toledo': 'Belvís de la Jara;Aldeanueva de San Bartolomé;Sevilleja de la Jara;Robledo del Mazo', 'Campo de Montiel|Ciudad Real': 'Villanueva de los Infantes;Montiel;Villahermosa;Ossa de Montiel;Albaladejo', 'Campo de Calatrava|Ciudad Real': 'Almagro;Calzada de Calatrava;Aldea del Rey;Bolaños de Calatrava', 'La Mancha|Ciudad Real': 'Alcázar de San Juan;Tomelloso;Campo de Criptana;Manzanares;Quintanar de la Orden;Belmonte',
 'Sierra Norte de Madrid|Comunidad de Madrid': 'Buitrago del Lozoya;Montejo de la Sierra;Rascafría;La Cabrera;Somosierra;Patones;Puebla de la Sierra', 'Sierra Oeste de Madrid|Comunidad de Madrid': 'San Martín de Valdeiglesias;Cenicientos;Robledo de Chavela;Rozas de Puerto Real',
 'Valle del Tiétar|Ávila': 'Arenas de San Pedro;Candeleda;Sotillo de la Adrada;Piedralaves;Mombeltrán', 'La Moraña|Ávila': 'Arévalo;Madrigal de las Altas Torres;Fontiveros', 'El Bierzo|León': 'Ponferrada;Bembibre;Villafranca del Bierzo;Cacabelos;Vega de Espinareda', 'La Maragatería|León': 'Astorga;Castrillo de los Polvazares;Santa Colomba de Somoza;Lucillo;Luyego', 'La Cabrera|León': 'Truchas;Encinedo;Castrillo de Cabrera;Benuza', 'Laciana|León': 'Villablino;Caboalles de Abajo;Rioscuro', 'Babia|León': 'San Emiliano;Cabrillanes;Huergas de Babia', 'Omaña|León': 'Murias de Paredes;Riello;Valdesamario', 'Riaño y Mampodre|León': 'Riaño;Boca de Huérgano;Maraña;Acebedo;Burón',
 'Sanabria|Zamora': 'Puebla de Sanabria;Galende;Porto;Requejo;Cobreros', 'La Carballeda|Zamora': 'Mombuey;Rionegro del Puente;Muelas de los Caballeros', 'Aliste|Zamora': 'Alcañices;Rabanales;Mahíde;Figueruela de Arriba', 'Sayago|Zamora': 'Bermillo de Sayago;Fermoselle;Muga de Sayago;Villardiegua de la Ribera', 'Tierra de Campos|Palencia': 'Paredes de Nava;Frómista;Villada;Medina de Rioseco;Villalón de Campos', 'Montaña Palentina|Palencia': 'Cervera de Pisuerga;Aguilar de Campoo;Velilla del Río Carrión;Brañosera;Triollo',
 'Sierra de Francia|Salamanca': 'La Alberca;Miranda del Castañar;Mogarraz;Sequeros;Monsagro', 'Sierra de Béjar|Salamanca': 'Béjar;Candelario;La Hoya;Puerto de Béjar', 'Las Arribes|Salamanca': 'Aldeadávila de la Ribera;Vilvestre;Saucelle;Masueco;Pereña de la Ribera', 'Las Merindades|Burgos': 'Medina de Pomar;Espinosa de los Monteros;Villarcayo;Frías;Oña;Soncillo', 'Sierra de la Demanda (Burgos)|Burgos': 'Pradoluengo;Pineda de la Sierra;Barbadillo del Pez;Salas de los Infantes;Quintanar de la Sierra', 'La Bureba|Burgos': 'Briviesca;Poza de la Sal;Pancorbo',
 'Pinares de Soria|Soria': 'Covaleda;Duruelo de la Sierra;Vinuesa;Navaleno;San Leonardo de Yagüe', 'Tierras Altas de Soria|Soria': 'San Pedro Manrique;Yanguas;Oncala;Villar del Río', 'Cameros|La Rioja': 'Torrecilla en Cameros;Villoslada de Cameros;Ortigosa de Cameros;Ajamil de Cameros;Laguna de Cameros', 
 'Los Monegros|Huesca': 'Sariñena;Bujaraloz;Leciñena;Lanaja;Castejón de Monegros;Perdiguera', 'Sobrarbe|Huesca': 'Aínsa;Boltaña;Bielsa;Broto;Plan;Tella', 'La Ribagorza|Huesca': 'Benasque;Graus;Castejón de Sos;Benabarre;Campo', 'La Jacetania|Huesca': 'Jaca;Canfranc;Ansó;Hecho;Berdún', 'Alto Gállego|Huesca': 'Sabiñánigo;Biescas;Sallent de Gállego;Panticosa;Caldearenas', 'Somontano de Barbastro|Huesca': 'Barbastro;Alquézar;Colungo;Naval', 'Cinco Villas|Zaragoza': 'Ejea de los Caballeros;Sos del Rey Católico;Uncastillo;Sádaba;Tauste;Luesia', 'Campo de Belchite|Zaragoza': 'Belchite;Letux;Lécera;Moyuela',
 'El Maestrazgo|Teruel': 'Cantavieja;Mirambel;La Iglesuela del Cid;Villarluengo;Castellote;Fortanete', 'Gúdar-Javalambre|Teruel': 'Mora de Rubielos;Rubielos de Mora;Alcalá de la Selva;Valdelinares;Manzanera;Linares de Mora', 'Matarraña|Teruel': 'Valderrobres;Beceite;Calaceite;Peñarroya de Tastavins', 'Jiloca|Teruel': 'Calamocha;Monreal del Campo;Báguena',
 'Els Ports|Castelló / Castellón': 'Morella;Forcall;Cinctorres;Vilafranca', 'Alto Mijares|Castelló / Castellón': 'Montanejos;Cirat;Zucaina;Cortes de Arenoso', 'Alto Palancia|Castelló / Castellón': 'Segorbe;Jérica;Viver;Bejís;El Toro', 'La Serranía|València / Valencia': 'Chelva;Titaguas;Alpuente;Tuéjar;Aras de los Olmos', 'Valle de Ayora|València / Valencia': 'Ayora;Jalance;Cofrentes;Teresa de Cofrentes;Zarra', 'Rincón de Ademuz|València / Valencia': 'Ademuz;Castielfabib;Casas Altas;Vallanca', 'Utiel-Requena|València / Valencia': 'Requena;Utiel;Venta del Moro;Camporrobles',
 'La Alpujarra|Granada': 'Órgiva;Lanjarón;Trevélez;Ugíjar;Cádiar;Pampaneira;Válor', 'Marquesado del Zenete|Granada': 'La Calahorra;Aldeire;Jérez del Marquesado;Lanteira;Huéneja', 'Altiplano de Granada|Granada': 'Baza;Huéscar;Orce;Cúllar;Castril;Puebla de Don Fadrique', 'La Axarquía|Málaga': 'Vélez-Málaga;Cómpeta;Colmenar;Alcaucín;Frigiliana;Periana', 'Serranía de Ronda (pueblos)|Málaga': 'Ronda;Benaoján;Genalguacil;Gaucín;Cortes de la Frontera;El Burgo', 'Valle de los Pedroches|Córdoba': 'Pozoblanco;Hinojosa del Duque;Villanueva de Córdoba;Cardeña;Santa Eufemia', 'La Subbética|Córdoba': 'Priego de Córdoba;Rute;Zuheros;Cabra;Iznájar;Luque', 'Sierra Norte de Sevilla|Sevilla': 'Cazalla de la Sierra;Constantina;Alanís;Guadalcanal;Almadén de la Plata;El Pedroso', 'Sierra de Huelva|Huelva': 'Aracena;Jabugo;Cortegana;Aroche;Cumbres Mayores;Zufre', 'El Andévalo|Huelva': 'Puebla de Guzmán;Alosno;Calañas;El Cerro de Andévalo;Paymogo', 'El Condado de Jaén|Jaén': 'Santisteban del Puerto;Navas de San Juan;Castellar;Chiclana de Segura', 'Los Vélez|Almería': 'Vélez-Rubio;Vélez-Blanco;María;Chirivel', 'Campo de Gibraltar|Cádiz': 'Tarifa;Algeciras;Los Barrios;Castellar de la Frontera;Jimena de la Frontera', 
 'Noroeste de Murcia|Región de Murcia': 'Caravaca de la Cruz;Moratalla;Cehegín;Bullas;Calasparra', 'Liébana|Cantabria': 'Potes;Camaleño;Vega de Liébana;Espinama', 'Valles Pasiegos|Cantabria': 'Selaya;Vega de Pas;San Pedro del Romeral;San Roque de Riomiera', 'Campoo|Cantabria': 'Reinosa;Espinilla;Matamorosa', 'La Rioja Alavesa|Araba / Álava': 'Laguardia;Labastida;Elciego;Oion',
 'La Cerdanya|Girona': 'Puigcerdà;Alp;Llívia;Bellver de Cerdanya', 'El Berguedà|Barcelona': 'Berga;Bagà;Guardiola de Berguedà;La Pobla de Lillet;Gironella', 'La Garrotxa|Girona': 'Olot;Besalú;Santa Pau;Beget;Sant Joan les Fonts', "Val d'Aran|Lleida": 'Vielha;Bossòst;Les;Salardú;Baqueira', 'El Pallars Sobirà|Lleida': 'Sort;Llavorsí;Esterri d\'Àneu;Rialp;Tírvia', 'El Pallars Jussà|Lleida': 'Tremp;La Pobla de Segur;Isona;La Torre de Cabdella', "L'Alt Urgell|Lleida": 'La Seu d\'Urgell;Oliana;Organyà;Coll de Nargó', 'El Ripollès|Girona': 'Ripoll;Camprodon;Ribes de Freser;Setcases;Queralbs', 'El Priorat|Tarragona': 'Falset;Siurana;Porrera;Cornudella de Montsant;Gratallops', 'Terra Alta|Tarragona': 'Gandesa;Horta de Sant Joan;Arnes;Batea',
 'O Courel|Lugo': 'Seoane;Folgoso do Courel;Quiroga', 'Ribeira Sacra|Lugo': 'Monforte de Lemos;Sober;Chantada;Castro Caldelas;Nogueira de Ramuín', 'Tras-os-Montes|Bragança': 'Bragança;Mirandela;Vinhais;Macedo de Cavaleiros;Mogadouro',
}
# Comarcas de Cataluña y Aragón que en los datos vienen mezcladas con los municipios
COM_CA = set('''Alt Camp;Alt Empordà;Alt Penedès;Alt Urgell;Alta Ribagorça;Alto Gállego;Anoia;Aranda;Bages;Baix Camp;Baix Ebre;Baix Empordà;Baix Llobregat;Baix Penedès;Bajo Aragón;Bajo Aragón-Caspe / Baix Aragó-Casp;Bajo Cinca / Baix Cinca;Barcelonès;Berguedà;Campo de Belchite;Campo de Borja;Campo de Cariñena;Campo de Daroca;Cerdanya;Cinca Medio;Cinco Villas;Comunidad de Calatayud;Comunidad de Teruel;Conca de Barberà;Garrigues;Garrotxa;Gironès;Gúdar-Javalambre;Hoya de Huesca / Plana de Uesca;La Jacetania;Lluçanès;Los Monegros;Maestrazgo;Maresme;Matarraña / Matarranya;Moianès;Montsià;Noguera;Osona;Pallars Jussà;Pallars Sobirà;Pla d'Urgell;Pla de l'Estany;Priorat;Ribera Alta del Ebro;Ribera Baja del Ebro;Ribera d'Ebre;Ripollès;Segarra;Segrià;Sierra de Albarracín;Solsonès;Somontano de Barbastro;Tarazona y el Moncayo;Tarragonès;Terra Alta;Urgell;Val d'Aran;Valdejalón;Vallès Occidental;Vallès Oriental;la Selva;l'Alacantí'''.split(';'))
# Ciudades que faltan en los datos: nombre, provincia, lat, lon, habitantes
FALTAN = [('Santiago de Compostela', 'A Coruña', 42.8805, -8.5457, 98000), ('Tarragona', 'Tarragona', 41.1189, 1.2445, 138000)]
MIN = {'de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'da', 'do', 'dos', 'das', 'i', 'en', 'a', 'o', 'd', 'al'}
def limpio(n):
    n = re.sub(r'\s+', ' ', n).strip()
    if n.isupper() and len(n) > 3:
        n = ' '.join(w if i and w in MIN else w[:1].upper() + w[1:] for i, w in enumerate(n.lower().split(' ')))
    return n
def norma(s):
    s = unicodedata.normalize('NFD', s.lower()); s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

def crear(d, ver):
    import duckdb, numpy as np
    from scipy.spatial import cKDTree
    c = duckdb.connect(); os.makedirs(OUT, exist_ok=True)
    def filas(t, cond):
        r = c.sql(f"select {'class' if t != 'place' else 'basic_category'} as class, names.primary n, names.common cm, bbox.xmin x0, bbox.ymin y0, bbox.xmax x1, bbox.ymax y1{', population pop, country, subtype, local_type lt, hierarchies[1] h' if t == 'division' else ', elevation ele' if t == 'land' else ''} from '{d}/{t}.parquet' where {cond}")
        k = r.columns; return [dict(zip(k, x)) for x in r.fetchall()]
    provs, L = [], []
    def prov(n):
        if n not in provs: provs.append(n)
        return provs.index(n)
    corto = {'Alacant / Alicante': 'Alicante', 'Araba / Álava': 'Álava', 'Asturias / Asturies': 'Asturias', 'Castelló / Castellón': 'Castellón', 'València / Valencia': 'Valencia', 'Comunidad de Madrid': 'Madrid', 'Región de Murcia': 'Murcia', 'Navarra / Nafarroa': 'Navarra', 'Comunitat Valenciana': 'Comunidad Valenciana', 'Catalunya': 'Cataluña', 'Euskadi': 'País Vasco', 'Illes Balears': 'Baleares', 'Bizkaia': 'Vizcaya', 'Gipuzkoa': 'Guipúzcoa'}
    ccaa = {}
    def alt(x):
        v = [x['cm'].get(k) for k in ('es', 'gl', 'eu', 'ca', 'pt', 'ast', 'an')] if x['cm'] else []
        o = []
        for q in v:
            if q and norma(q) not in norma(x['n']) and q not in o: o.append(q)
        return '|'.join(o)
    # pueblos
    P, sin = [], []
    for x in filas('division', "subtype='locality' and names.primary is not null"):
        h = {q['subtype']: q['name'] for q in x['h']}
        reg = h.get('region') or h.get('dependency') or h.get('country') or ''
        # en Portugal vale el distrito; en España, la provincia
        pr = reg if x['country'] == 'PT' else h.get('county') or reg
        if x['country'] == 'AD': pr = reg = 'Andorra'
        if x['country'] == 'GI': pr = reg = 'Gibraltar'
        if x['country'] == 'PT': reg = 'Portugal'
        pr, reg = corto.get(pr, pr), corto.get(reg, reg)
        q = dict(n=limpio(x['n']), a=alt(x), p=[pr], y=x['y0'], x=x['x0'], e=str(x['pop'] or ''))
        if not x['class']: # municipios y comarcas sin clasificar: entran si no hay ya un pueblo con ese nombre al lado
            if x['country'] == 'ES': sin.append((q, x))
            continue
        ccaa.setdefault(pr, reg); q['k'] = {'city': 'C', 'town': 'T', 'village': 'V'}.get(x['class'], 'H')
        if q['k'] == 'H': q['e'] = ''
        P.append(q)
    P += [dict(n=n, a='', k='C', p=[pr], y=y, x=X, e=str(e)) for n, pr, y, X, e in FALTAN]
    hay = {}
    for q in P:
        if q['k'] != 'H':
            for t in q['n'].split('/') + q['a'].split('|'): hay.setdefault(norma(t), []).append(q)
    COMX = []
    for q, x in sin:
        if q['n'] in COM_CA or (x['lt'] or {}).get('en') in ('county', 'region'):
            COMX.append(q); continue
        if any(abs(o['y'] - q['y']) < .15 and abs(o['x'] - q['x']) < .2 for t in q['n'].split('/') for o in hay.get(norma(t), [])): continue
        e = int(q['e'] or 0); q['k'] = 'C' if e > 100000 else 'T' if e > 10000 else 'V'; P.append(q)
    xy = lambda y, x: (y, x * .77)
    G = [q for q in P if q['k'] != 'H']; T = cKDTree([xy(q['y'], q['x']) for q in P]); TG = cKDTree([xy(q['y'], q['x']) for q in G])
    gy = np.array([q['y'] for q in G]); gx = np.array([q['x'] for q in G]); gp = np.array([prov(q['p'][0]) for q in G])
    def donde(y, x): # provincia por el pueblo más cercano; None si está fuera (Francia, Marruecos o mar abierto)
        r, i = T.query(xy(y, x)); return P[i]['p'][0] if r < .09 else None
    def provsde(y0, x0, y1, x1):
        m = gp[(gy >= y0) & (gy <= y1) & (gx >= x0) & (gx <= x1)]
        if len(m) < 3: return None
        u, n = np.unique(m, return_counts=True); o = np.argsort(-n)
        return [provs[u[i]] for i in o if n[i] >= .2 * len(m)][:3]
    ext = lambda y0, x0, y1, x1: ','.join(str(round(v * 1000)) for v in (y0, x0, y1, x1))
    km = lambda q: max((q['y1'] - q['y0']) * 111, (q['x1'] - q['x0']) * 85)
    def zonas(fs, kind, junta=.25, minkm=0):
        o = []
        for x in sorted(fs, key=km, reverse=True):
            n = limpio(x['n']); y, X = (x['y0'] + x['y1']) / 2, (x['x0'] + x['x1']) / 2
            if km(x) > 420 or km(x) < minkm: continue
            pr = donde(y, X)
            if not pr: continue
            nn = norma(n); dup = next((q for q in o if q['nn'] == nn and q['y0'] - junta <= y <= q['y1'] + junta and q['x0'] - junta <= X <= q['x1'] + junta), None)
            if dup:
                if km(x) > .3: dup.update(y0=min(dup['y0'], x['y0']), x0=min(dup['x0'], x['x0']), y1=max(dup['y1'], x['y1']), x1=max(dup['x1'], x['x1']))
                continue
            o.append(dict(n=n, nn=nn, a=alt(x), k=kind, pr=pr, y0=x['y0'], x0=x['x0'], y1=x['y1'], x1=x['x1']))
        r = []
        for q in o:
            y, X = (q['y0'] + q['y1']) / 2, (q['x0'] + q['x1']) / 2; big = km(q) > .8
            r.append(dict(n=q['n'], a=q['a'], k=kind, p=(provsde(q['y0'], q['x0'], q['y1'], q['x1']) if km(q) > 8 else None) or [q['pr']], y=y, x=X, e=ext(q['y0'], q['x0'], q['y1'], q['x1']) if big else ''))
        return r
    puntos = lambda fs, kind, e=None: [dict(n=limpio(x['n']), a=alt(x), k=kind, p=[pr], y=(x['y0'] + x['y1']) / 2, x=(x['x0'] + x['x1']) / 2, e=str(x[e]) if e and x.get(e) else '')
        for x in fs for pr in [donde((x['y0'] + x['y1']) / 2, (x['x0'] + x['x1']) / 2)] if pr]
    base, mas = [], []
    # comunidades, provincias y comarcas: tamaño según sus pueblos
    def caja(qs): ys, xs = [q['y'] for q in qs], [q['x'] for q in qs]; return min(ys) - .03, min(xs) - .04, max(ys) + .03, max(xs) + .04
    OTROS = {"Val d'Aran": 'Valle de Arán', 'La Cerdanya': 'La Cerdaña', 'Tras-os-Montes': 'Trás-os-Montes'}
    def zona(n, k, pr, b): base.append(dict(n=n, a=OTROS.get(n, ''), k=k, p=pr, y=(b[0] + b[2]) / 2, x=(b[1] + b[3]) / 2, e=ext(*b)))
    for r in sorted(set(ccaa.values())):
        ps = [p for p in ccaa if ccaa[p] == r]; g = [q for q in G if q['p'][0] in ps and not (r == 'Portugal' and q['x'] < -12)]
        if not g: print('Sin pueblos:', r); continue
        zona(r, 'R', [], caja(g))
        if len(ps) > 1:
            for p in ps:
                g = [q for q in G if q['p'][0] == p]
                if g: zona(p, 'D', [p], caja(g))
    falta, POR = [], {}
    for q in P: # por nombre, por otros nombres y por el principio («Aínsa-Sobrarbe» responde a «Aínsa»)
        w = norma(q['n']).split()
        for t in {' '.join(w[:i + 1]) for i in range(len(w))} | set(map(norma, q['a'].split('|'))): POR.setdefault(t, []).append(q)
    for k, v in COMARCAS.items():
        n, pr = k.split('|'); pr = corto.get(pr, pr); qs = []
        for t in v.split(';'):
            z = POR.get(norma(t), [])
            z = sorted(z, key=lambda q: (q['p'][0] != pr, norma(q['n']) != norma(t), 'CTVH'.index(q['k'])))
            if z: qs.append(z[0])
            else: falta.append(f'{n}: {t}')
        # fuera los homónimos lejanos
        my, mx = np.median([q['y'] for q in qs]), np.median([q['x'] for q in qs]); raro = [q['n'] for q in qs if abs(q['y'] - my) > .6 or abs(q['x'] - mx) > .8]
        if raro: falta.append(f'{n}: lejos {raro}')
        qs = [q for q in qs if q['n'] not in raro]; b = caja(qs); zona(n, 'M', provsde(*b) or [pr], b)
    print('Comarcas, revisar:', falta)
    ya = {re.sub(r'^(la|el|l|os|o|a|los|las|els) ', '', norma(q['n'])) for q in base if q['k'] == 'M'}
    for q in COMX: # solo traen el centro: se les da un tamaño orientativo
        if re.sub(r'^(la|el|l|os|o|a|los|las|els) ', '', norma(q['n'].split('/')[0])) in ya or q['n'] in ('Nororma', 'Santiago', "Val d'Aran", 'Cerdanya'): continue
        b = (q['y'] - .13, q['x'] - .17, q['y'] + .13, q['x'] + .17); zona(q['n'], 'M', provsde(*b) or q['p'], b)
    base += zonas(filas('land', "class in ('mountain_range','plateau')"), 'Z', .3)
    base += zonas(filas('land', "class='valley'"), 'W') + zonas(filas('land', "class in ('island','archipelago','peninsula')"), 'I')
    base += zonas([x for x in filas('land_use', "subtype='protected' and class not in ('natural_monument')") if not re.search(r'^(ZEC|ZEPA|LIC|ZPE|SIC)\b|perif[eé]ric|Adhesi|Área Marin|Zona (Especial|de Prote)', x['n'], re.I)], 'P', .25, 1.5)
    agua = zonas(filas('water', "class in ('reservoir','lake','lagoon')"), 'E', .1)
    base += [q for q in agua if q['e']]; mas += [q for q in agua if not q['e']]
    base += G; mas += [q for q in P if q['k'] == 'H']
    mas += puntos(filas('land', "class in ('peak','volcano')"), 'K', 'ele') + puntos(filas('land', "class='saddle'"), 'O', 'ele')
    # barrios, urbanizaciones y pedanías de España que no se llaman como un pueblo de al lado
    for x in puntos(filas('division', "subtype in ('neighborhood','macrohood') and country='ES' and names.primary is not null"), 'N'):
        if not any(abs(o['y'] - x['y']) < .1 and abs(o['x'] - x['x']) < .13 for t in x['n'].split('/') for o in POR.get(norma(t), [])): mas.append(x)
    mas += puntos(filas('land', "class='beach'"), 'B') + puntos(filas('land_use', "class='camp_site'"), 'A')
    # sitios sueltos del campo
    CAMPO = r'^(cortij|caser[ií]o|finca |casas? (de |del |la |el |los |las |do |da |dos |rural|forestal)|can |cal |ca |mas |mas[ií]a|masada|masico|molino|mol[ií] |mu[ií]ño|moinho|venta |ventorr|quinta |borda |refugio|cabana|cabaña|pazo |corral|caseta |casilla |casetón|dehesa|hacienda |huerta |majada|granja |chozo|choza |alquer[ií]a|palloza|braña|teinada|tinada|paridera|bodega |monte |lagar |lagareta|herdade |hort )'
    si = lambda t, q, k: puntos(filas(t, q), k)
    sitios = si('bld', "subtype='religious'", 'S') + si('land_use', "subtype='religious'", 'S')
    sitios += [x for x in si('place', "basic_category in ('christian_place_of_worship','historic_site','monument') and confidence>.7", 'S') if re.match(r'(ermita|ermida|santuario|monasterio|convento|capilla|mosteiro|monestir)', x['n'], re.I)]
    fuerte = r'^(castillo|castell |castelo|castro |torre (de|del) |torre[oó]n|alcazaba|fortaleza|fuerte |atalaya|alcázar)'
    ed = si('bld', "coalesce(subtype,'') not in ('religious','commercial','industrial','medical','education')", 'J')
    sitios += [{**x, 'k': 'F'} for x in ed + si('infra', "class='defensive'", 'F') if x['k'] == 'F' or re.match(fuerte, x['n'], re.I)] + si('place', "basic_category in ('castle','fort') and confidence>.7", 'F')
    sitios += [x for x in ed + si('land_use', "class in ('farmyard','farmland')", 'J') if re.match(CAMPO, x['n'], re.I)]
    sitios += si('place', "basic_category in ('gas_station','fueling_station') and confidence>.8", 'G') + si('infra', "class='viewpoint'", 'Y')
    sitios += si('water', "class in ('spring','hot_spring')", 'U') + si('infra', "class='drinking_water'", 'U') + si('water', "class='waterfall'", 'X') + si('land', "class='cave_entrance'", 'L')
    rios, vistos = si('water', "class='river'", 'Q'), {}
    for x in rios: # un río son muchos tramos: basta uno por provincia
        vistos.setdefault((norma(x['n']), x['p'][0]), []).append(x)
    sitios += [v[len(v) // 2] for v in vistos.values()]
    tot = {}
    for nom, F in (('base', base), ('mas', mas), ('sitios', sitios)):
        vis, out = {}, []
        for q in F:
            g = 'pob' if q['k'] in 'CTVHN' else q['k']; kk = (norma(q['n']), g)
            if not kk[0] or any(abs(y - q['y']) < .012 and abs(x - q['x']) < .015 for y, x in vis.get(kk, [])): continue
            vis.setdefault(kk, []).append((q['y'], q['x']))
            out.append('\t'.join([q['n'].replace('\t', ' '), q['a'], q['k'], ','.join(str(prov(p)) for p in q['p']), str(round(q['y'] * 1e4)), str(round(q['x'] * 1e4)), q['e']]).rstrip('\t'))
            tot[q['k']] = tot.get(q['k'], 0) + 1
        open(f'{OUT}/{nom}.txt', 'w').write('\n'.join(out))
    json.dump({'v': ver, 'p': [[p, ccaa.get(p, p)] for p in provs]}, open(f'{OUT}/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(tot)

if __name__ == '__main__':
    if len(sys.argv) < 3: sys.exit(__doc__)
    descargar(sys.argv[2]) if sys.argv[1] == 'descargar' else crear(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else '1')
