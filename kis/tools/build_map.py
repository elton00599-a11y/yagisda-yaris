"""Xam məlumat -> kis/data/map.json. Lokal koordinat: x şərq, y şimal, metr; (0,0) = skrinşotun mərkəzi."""
import json, math, os
import numpy as np
from scipy.ndimage import gaussian_filter1d, map_coordinates
from shapely.geometry import LineString, Polygon, Point, box
from shapely.affinity import translate
from shapely.ops import unary_union, nearest_points
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
O = json.load(open(D+'/osm_raw.json')); T = json.load(open(D+'/terrain_raw.json'))
LAT, LON = O['centerLat'], O['centerLon']; S = 0.431            # m / piksel
MX = 111320*math.cos(math.radians(LAT)); MY = 111132
nd = {k: ((v[1]-LON)*MX, (v[0]-LAT)*MY) for k, v in O['nodes'].items()}
AREA = box(-300, -300, 300, 300); LOOP_W, ROAD_W = 7.0, 6.0
H = np.array(T['heights'])
def hgt(x, y): return float(map_coordinates(H, [[(T['half']-y)/T['step']], [(x+T['half'])/T['step']]], order=1)[0])

# ---- yol qrafı
G = {}
for w in O['ways']:
    if 'highway' in w['tags']:
        for u, v in zip(w['nodes'], w['nodes'][1:]): G.setdefault(u, {})[v] = w['id']; G.setdefault(v, {})[u] = w['id']
def sp(a, b, ban=()):
    import heapq
    q = [(0, a, [a])]; seen = set()
    while q:
        d, u, p = heapq.heappop(q)
        if u in seen: continue
        seen.add(u)
        if u == b: return p
        for v in G[u]:
            if v not in seen and v not in ban: heapq.heappush(q, (d+math.dist(nd[u], nd[v]), v, p+[v]))
near = lambda p: min(G, key=lambda i: math.dist(nd[i], p))
# dövrə (saat əqrəbi istiqamətində): aşağı yolayrıcı -> əyri əsas yol -> şimal-cənub yolu -> meşə yolu -> BİRLƏŞDİRİCİ -> şərq yolu
W = dict(j=(16, -158), ml=(-22, -34), nl=(59, 18), nt=(68, 123), nn=(51, 201), e=(192, 108), s=(198, -53))
W = {k: near(v) for k, v in W.items()}
path = []
for a, b in [('j', 'ml'), ('ml', 'nl'), ('nl', 'nt'), ('nt', 'nn'), ('nn', 'e')]:
    path += sp(W[a], W[b], [W[k] for k in W if k not in (a, b)])[:-1]
path.append(W['e']); back = sp(W['s'], W['j'], [W['e'], W['nl'], W['ml']])
loopE = {frozenset(e) for q in (path, back) for e in zip(q, q[1:])}
CONN = [(196, 85), (198, 58), (201, 30), (203, 0), (202.5, -28)]
raw = [nd[i] for i in path]+CONN+[nd[i] for i in back[:-1]]
def resample(p, st, closed):
    p = np.array(p+[p[0]] if closed else p, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    n = max(2, round(s[-1]/st)); t = np.linspace(0, s[-1], n+1)
    if closed: t = t[:-1]
    return np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])]
def smooth(p, closed, sig=5.0):
    q = resample(p, 1, closed)
    if closed: q = gaussian_filter1d(q, sig, axis=0, mode='wrap')
    else:
        a, b = q[0].copy(), q[-1].copy(); q = gaussian_filter1d(np.r_[2*a-q[1:16][::-1], q, 2*b-q[-16:-1][::-1]] if len(q) > 16 else q, sig if len(q) > 16 else 1e-6, axis=0)
        if len(q) > 40: q = q[15:-15]
        q[0], q[-1] = a, b
    return resample([tuple(x) for x in q], 2, closed)
loop = smooth(raw, True)
def radius(q):
    a, b, c = np.roll(q, 2, 0), q, np.roll(q, -2, 0); u, v = b-a, c-b
    da = np.abs((np.arctan2(v[:, 1], v[:, 0])-np.arctan2(u[:, 1], u[:, 0])+math.pi) % (2*math.pi)-math.pi)
    return (np.hypot(*u.T)+np.hypot(*v.T))/2/np.maximum(da, 1e-6)
MINR = 9.0                                                         # dar döngələri yalnız yerində yumşalt
for _ in range(4000):
    r = radius(loop)
    if r.min() >= MINR: break
    m = np.clip(gaussian_filter1d((r < MINR*1.05).astype(float), 3, mode='wrap')*2, 0, 1)[:, None]
    loop = loop+m*.5*((np.roll(loop, 1, 0)+np.roll(loop, -1, 0))/2-loop)
loop = resample([tuple(x) for x in loop], 2, True)
# start: aşağı düz yolun üzərində
st = int(np.argmin(np.hypot(loop[:, 0]-62, loop[:, 1]+166))); loop = np.roll(loop, -st, axis=0)
LL = LineString(np.r_[loop, loop[:1]])
# ---- qalan yollar
roads = []
for w in O['ways']:
    if 'highway' not in w['tags']: continue
    ch = []; q = w['nodes']; cur = [q[0]]
    for u, v in zip(q, q[1:]):
        if frozenset((u, v)) in loopE:
            if len(cur) > 1: ch.append(cur)
            cur = [v]
        else: cur.append(v)
    if len(cur) > 1: ch.append(cur)
    for c in ch:
        p = [nd[i] for i in c]
        for e in (0, -1):                                          # dövrəyə qoşulan uclar hamarlanmış oxa otursun
            if c[e] in path or c[e] in back:
                n = nearest_points(LL, Point(p[e]))[0]; p[e] = (n.x, n.y)
        g = LineString(smooth(p, False)).intersection(AREA)
        for h in getattr(g, 'geoms', [g]):
            if h.length > 4: roads.append(dict(osm=w['id'], name=w['tags'].get('name'), kind=w['tags']['highway'], width=ROAD_W, pts=h))
corr = unary_union([LL.buffer(LOOP_W/2+1.2)]+[r['pts'].buffer(ROAD_W/2+0.6) for r in roads])
def rect0(cx, cy, w, d, a):
    c, s = math.cos(a), math.sin(a); return [(cx+x*c-y*s, cy+x*s+y*c) for x, y in ((-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2))]
# ---- istifadəçinin işarələdiyi dik yol (qırmızı): yolayrıcı -> şimal döngəsi; solu ilə boru; sağdan gələn yolda mağaza
idx = lambda x, y: int(np.argmin(np.hypot(loop[:, 0]-x, loop[:, 1]-y)))
climb = [idx(16, -158), idx(58, 192)]
WALL_OFF, WALL_T = 4.75, .5                                         # solda evlərin hündür divarı, önündə nazik boru
turn = idx(68, 121)                                                # divar yuxarıdakı sola dönməyə qədər
t = np.roll(loop, -1, 0)-np.roll(loop, 1, 0); t /= np.hypot(*t.T)[:, None]; left = np.c_[-t[:, 1], t[:, 0]]
corr = corr.union(LineString((loop+left*WALL_OFF)[climb[0]:turn]).buffer(.95))
i = idx(33, -161); a = math.atan2(-t[i][1], -t[i][0])               # mağaza yolun şimalında, üzü yola
SD, SW = 12.0, 11.0; q = loop[i]-left[i]*(LOOP_W/2+.9+SD/2)
shop = dict(x=round(float(q[0]), 2), y=round(float(q[1]), 2), w=SW, d=SD, rot=round(a, 4))
# ---- istifadəçinin 3D səhifədə çəkdiyi divarlar: yolun kənarına oturdulur, yol həmişə sağda qalır
UW = []; WC = []
for w in json.load(open(D+'/user_walls.json'))['walls']:
    P0 = [Point(p) for p in w['pts']]
    k, g = min([(-1, LL)]+[(i, r['pts']) for i, r in enumerate(roads)], key=lambda t: sum(t[1].distance(p) for p in P0))
    hw = (LOOP_W if k < 0 else ROAD_W)/2; s = [g.project(p) for p in P0]; off = hw+1.25; q = []; side = 0
    def nrm(u):
        a, b = g.interpolate(max(0, u-1)), g.interpolate(min(g.length, u+1)); l = a.distance(b); return -(b.y-a.y)/l, (b.x-a.x)/l
    for p, u in zip(P0, s): c = g.interpolate(u); n = nrm(u); side += np.sign((p.x-c.x)*n[0]+(p.y-c.y)*n[1])
    side = 1 if side > 0 else -1
    for u in np.arange(min(s), max(s)+.1, 2.0):
        c = g.interpolate(u); n = nrm(u); x, y = c.x+n[0]*off*side, c.y+n[1]*off*side; pt = Point(x, y)
        if k >= 0 and LL.distance(pt) < LOOP_W/2+.5: continue
        if any(i != k and r['pts'].distance(pt) < ROAD_W/2+.4 for i, r in enumerate(roads)): continue
        if Polygon(rect0(shop['x'], shop['y'], SW+1.2, SD, shop['rot'])).intersects(pt): continue
        q.append((x, y))
    if side < 0: q = q[::-1]
    UW.append(dict(id=w['id'], kind=w['kind'], pts=q, **{k: w[k] for k in ('door', 'plaster') if k in w})); WC.append(LineString(q).buffer(1.35)); print('divar', w['id'], w['kind'], round(LineString(q).length), 'm')
AXES = unary_union([LL]+[r['pts'] for r in roads]); WCU = unary_union(WC); corr = corr.union(WCU)
# ---- binalar
def rect(cx, cy, w, d, a):
    c, s = math.cos(a), math.sin(a)
    return Polygon([(cx+x*c-y*s, cy+x*s+y*c) for x, y in ((-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2))])
SHOP = rect(shop['x'], shop['y'], SW+.6, SD, shop['rot']); print('mağaza', shop, 'yolla kəsişir:', SHOP.intersects(rlx := unary_union([LL.buffer(LOOP_W/2)]+[r['pts'].buffer(ROAD_W/2) for r in roads])))
B = []; moved = shrunk = 0; dropped = []
for ln in open(D+'/ref_buildings_px.txt'):
    if ln[0] == '#' or not ln.strip(): continue
    px, py, w, d, a, c = ln.split(); px, py, w, d, a = map(float, (px, py, w, d, a))
    x, y, w, d, a = (px-460.5)*S, (858-py)*S, w*S, d*S, -math.radians(a)
    others = [b['poly'] for b in B if math.hypot(b['x']-x, b['y']-y) < 40]+[SHOP]
    bad = lambda P: P.intersects(corr) or any(P.buffer(.25).intersects(o) for o in others)
    best = None
    for k in (1, .92, .84, .76, .68, .6):
        for r in np.arange(0, 11.1 if WCU.distance(Point(x, y)) < 16 else 5.1, .5):
            for t in (np.arange(0, 2*math.pi, math.pi/8) if r else [0]):
                P = rect(x+r*math.cos(t), y+r*math.sin(t), w*k, d*k, a)
                if r > 2 and AXES.intersects(LineString([(x, y), P.centroid.coords[0]])): continue   # ev yolun o biri tərəfinə keçməsin
                if not bad(P): best = (k, r, t, P); break
            if best: break
        if best: break
    if not best or min(w, d)*best[0] < 3.2: dropped.append(ln.strip()); continue
    k, r, t, P = best; moved += r > 0; shrunk += k < 1
    if r > 5: print(f'  ev ({x:.0f},{y:.0f}) divarın arxasına {r:.1f} m çəkildi, ölçü x{k}')
    B.append(dict(x=x+r*math.cos(t), y=y+r*math.sin(t), w=w*k, d=d*k, rot=a, roof=c, poly=P))
# ---- birləşdirici divarlar: yol qırağındakı evlərin küncləri qonşu divara/evə birləşir, küçə bütöv olur
MAXGAP = 80
def left_runs():
    out = [[]]
    for i in range(climb[0], turn):
        p = loop[i]+left[i]*WALL_OFF
        if any(r['pts'].distance(Point(p)) < ROAD_W/2+.9 for r in roads): out.append([])
        else: out[-1].append(tuple(p))
    return [q for q in out if len(q) > 1]
ALLW = [w['pts'] for w in UW]+left_runs(); JOIN = []
def joins(axis, hw, closed, me, plaster=None):
    LN = axis.length; A = lambda u: axis.interpolate(u % LN if closed else min(LN, max(0, u)))
    def nrm(u):
        a, b = A(u-1), A(u+1); l = a.distance(b) or 1; return -(b.y-a.y)/l, (b.x-a.x)/l
    def sd(p):
        u = axis.project(Point(p)); c = A(u); n = nrm(u); return u, (p[0]-c.x)*n[0]+(p[1]-c.y)*n[1]
    for side in (1, -1):
        W_, H_ = [], []
        for w in ALLW:
            q = [sd(p) for p in w]; q = [(u, d*side) for u, d in q if 0 < d*side < hw+2.2]
            if len(q) > 1 and len(q) > .6*len(w):
                us = sorted(u for u, _ in q); g = max(range(1, len(us)), key=lambda i: us[i]-us[i-1])
                if closed and us[g]-us[g-1] > LN/2: us = [u if i >= g else u+LN for i, u in enumerate(us)]
                W_.append((min(us), hw+1.25, max(us), hw+1.25, None))
        obst = [(b['x'], b['y'], b['w']-1.3, b['d']-1.3, b['rot'], b) for b in B]+[(shop['x'], shop['y'], SW-.6, SD-1.2, shop['rot'], None)]
        for x, y, w, d, a, b in obst:
            q = sorted(((lambda t: (t[1]*side, t[0]))(sd(p)) for p in rect0(x, y, w, d, a)))[:2]
            if q[0][0] < hw or q[0][0] > hw+11 or abs(q[0][1]-q[1][1]) > 40: continue
            (d0, u0), (d1, u1) = sorted(q, key=lambda t: t[1]); m = (u0+u1)/2
            if any(e[0]-1 < v < e[2]+1 for e in W_ for v in (m, m+LN)): continue
            H_.append((u0, d0, u1, d1, b))
        H_.sort(key=lambda e: min(e[1], e[3])); keep = []
        for e in H_:                                              # arxada qalan ev öndəkinin kölgəsindədirsə, sayılmır
            if not any(k[0]-1 < (e[0]+e[2])/2 < k[2]+1 for k in keep): keep.append(e)
        E = sorted(W_+keep)
        if closed and E: E.append((E[0][0]+LN, E[0][1], E[0][2]+LN, E[0][3], E[0][4]))
        for a, b in zip(E, E[1:]):
            g = b[0]-a[2]
            if g < .8 or g > MAXGAP: continue
            n = max(2, round(g/2)); pts = []
            for i in range(n+1):
                t = i/n; u = a[2]+g*t; dd = a[3]+(b[1]-a[3])*t; k = nrm(u)
                if g > 18: e = min(9, g*.35); q0 = max(0, 1-g*t/e); q1 = max(0, 1-g*(1-t)/e); dd = hw+1.25+(a[3]-hw-1.25)*q0+(b[1]-hw-1.25)*q1   # uzun boşluqda yolun kənarı ilə
                c = A(u)
                for _ in range(40):                              # kənar evin içindən keçməsin: yola yaxınlaşdır
                    p = Point(c.x+k[0]*dd*side, c.y+k[1]*dd*side)
                    if dd <= hw+.95 or not any(q['poly'].distance(p) < .5 for q in B if q is not a[4] and q is not b[4]): break
                    dd = max(hw+.95, dd-.4)
                pts.append((p.x, p.y))
            ends = LineString([pts[0], pts[-1]])
            if any(q and ends.intersection(q['poly'].buffer(-.8)).length > 3 for q in (a[4], b[4])): continue   # evin öz qabağını dolanmasın
            if a[4] and b[4] and LineString(pts).length > 1.35*ends.length and ends.length < 30: continue   # yanaşı evlərin qabağında çıxıntı olmasın
            run = [[]]
            for p in pts:
                P = Point(p); cl = any(r is not me and r['pts'].distance(P) < ROAD_W/2+.5 for r in roads) or (not closed and LL.distance(P) < LOOP_W/2+.6) or axis.distance(P) < hw+.6
                if cl: run.append([])
                else: run[-1].append(p)
            def into(p, b, m=3.0):                                # ucu evin öz divarına qədər uzat (dam kənarında dayanmasın)
                l = math.hypot(b['x']-p[0], b['y']-p[1]); return p[0]+(b['x']-p[0])/l*m, p[1]+(b['y']-p[1])/l*m
            if a[4] and run[0] and run[0][0] == pts[0]: run[0].insert(0, into(pts[0], a[4]))
            if b[4] and run[-1] and run[-1][-1] == pts[-1]: run[-1].append(into(pts[-1], b[4]))
            for q in run:
                if len(q) < 2 or LineString(q).length < (1.5 if len(run) == 1 else 4): continue
                JOIN.append(dict(id=101+len(JOIN), kind='tall', join=True, pts=q if side > 0 else q[::-1], **({'plaster': plaster} if plaster else {})))
joins(LL, LOOP_W/2, True, None)
for r in roads:
    if r['osm'] in ('857618271', '857596083') and r['pts'].distance(Point(-60, -100)) < 120: joins(r['pts'], ROAD_W/2, False, r, 'f1e6cf' if r['osm'] == '857618271' else None)
# mağazaya çatan divarları platformanın kənarı ilə mağazanın öz divarına qədər uzat
sc, ss_ = math.cos(shop['rot']), math.sin(shop['rot'])
SH = lambda u, z: (shop['x']+u*sc+z*ss_, shop['y']+u*ss_-z*sc)                 # lokal: +z yola tərəf
for w in JOIN:
    for end in (0, -1):
        dx, dy = w['pts'][end][0]-shop['x'], w['pts'][end][1]-shop['y']; u, z = dx*sc+dy*ss_, dx*ss_-dy*sc
        if abs(abs(u)-5.2) > 1.2 or not 2 < z < 7: continue
        g_ = 1 if u > 0 else -1; ext = [SH(g_*5.85, q) for q in np.arange(min(z, 5.2)-.6, 1.3, -1.6)]+[SH(g_*5.85, 1.1), SH(g_*4.6, .5)]
        if g_ > 0:                                                 # sağda: platformanı dolanmadan qonşu evin küncündən birbaşa mağazanın küncünə
            loc = lambda q: (q[0]-shop['x'])*sc+(q[1]-shop['y'])*ss_
            w['pts'] = [q for q in w['pts'] if loc(q) > 6.4]; ext = [SH(5.6, 1.0), SH(4.4, .4)]
        w['pts'] = w['pts']+ext if end == -1 else ext[::-1]+w['pts']; w['plaster'] = 'f1e6cf'; print('mağazaya birləşdi:', w['id'])
# yolayrıcı: aşağı küçənin divarı ilə dik yolun sol divarı arasındakı künc
w3 = next(w for w in UW if w['id'] == 3); a_, b_ = w3['pts'][-1], left_runs()[0][0]; print('künc boşluğu', np.round(a_, 1), np.round(b_, 1), round(math.dist(a_, b_), 1), 'm')
n_ = max(3, round(math.dist(a_, b_)/2)); JOIN.append(dict(id=200, kind='tall', join=True, plaster='f1e6cf', pts=[(a_[0]+(b_[0]-a_[0])*i/n_, a_[1]+(b_[1]-a_[1])*i/n_) for i in range(n_+1)]))
print('yola məsafə', round(min(LL.distance(LineString(JOIN[-1]['pts']))-LOOP_W/2, min(r['pts'].distance(LineString(JOIN[-1]['pts'])) for r in roads)-ROAD_W/2), 2))
# alçaq hasarın qonşu evə çatmayan ucu
w4 = next(w for w in UW if w['id'] == 4)
for end in (0, -1):
    q = w4['pts'][end]; h_ = min(B, key=lambda b: b['poly'].distance(Point(q)))
    if h_['poly'].distance(Point(q)) < 3 and not any(math.dist(q, w['pts'][k]) < .5 for w in JOIN for k in (0, -1)): l_ = math.hypot(h_['x']-q[0], h_['y']-q[1]); e_ = (q[0]+(h_['x']-q[0])/l_*4, q[1]+(h_['y']-q[1])/l_*4); w4['pts'] = [e_]+w4['pts'] if end == 0 else w4['pts']+[e_]; print('hasar 4 evə uzadıldı')
jl = sum(LineString(w['pts']).length for w in JOIN); print(f'birləşdirici divar: {len(JOIN)} ədəd, {jl:.0f} m; ev içindən keçən:', [w['id'] for w in JOIN if any(LineString(w['pts'][2:-2]).intersects(b['poly'].buffer(-1.2)) for b in B if len(w['pts']) > 5)])
# ---- yol səthləri (istifadəçi işarələri): torpaq / daş
SURF = []
for q in json.load(open(D+'/user_walls.json'))['surfaces']:
    f_, t_ = Point(q['from']), Point(q['to']); g = min([LL]+[r['pts'] for r in roads if not q.get('osm') or r['osm'] == q['osm']], key=lambda l: (l is LL)*(99 if q.get('osm') else 0)+l.distance(f_)*.2+l.distance(t_))
    a, b = sorted((g.project(f_), g.project(t_))); SURF.append(dict(kind=q['kind'], pts=[g.interpolate(u).coords[0] for u in np.arange(a, b+1, 1.0)])); print('səth', q['kind'], 'dövrə' if g is LL else 'yol', round(b-a), 'm')
N = 9; L = LL.length
cps = [LL.interpolate(L*i/(N+1)) for i in range(1, N+1)]
# ---- yoxlamalar
rad = radius(loop); s = np.hypot(*(np.roll(loop, -1, 0)-loop).T)
z = np.array([hgt(*p) for p in loop]); gr = np.abs(np.roll(z, -5)-z)/10*100
rl = unary_union([LL.buffer(LOOP_W/2)]+[r['pts'].buffer(ROAD_W/2) for r in roads])
print(f'dövrə {L:.0f} m, nöqtə aralığı maks {s.max():.2f} m, qapalı və öz-özünü kəsmir: {LL.is_ring}')
print(f'OSM oxundan maks sapma {max(LineString(raw+raw[:1]).distance(Point(p)) for p in loop):.1f} m; min radius {rad.min():.1f} m @ {loop[rad.argmin()].round()}; hündürlük {z.min():.0f}-{z.max():.0f} m; maillik maks {gr.max():.0f}% (xam relyef)')
print(f'binalar {len(B)} (sürüşdürülən {moved}, kiçildilən {shrunk}, atılan {len(dropped)}: {dropped}); yola ən yaxın {min(b["poly"].distance(rl) for b in B):.2f} m; yol üstündə {sum(b["poly"].intersects(rl) for b in B)}')
from collections import Counter; print(Counter(b['roof'] for b in B), 'digər yol', len(roads))
f = lambda P: [[round(float(a), 2), round(float(b), 2)] for a, b in P]
for h in json.load(open(D+'/user_walls.json'))['houses']:                # istifadəçinin seçdiyi evlər
    min(B, key=lambda b: math.hypot(b['x']-h['near'][0], b['y']-h['near'][1]))['style'] = h['style']
js = dict(attribution=['© OpenStreetMap contributors (ODbL)', 'Terrain Tiles: Mapzen / AWS Open Data; SRTM, GMTED2010 courtesy of the U.S. Geological Survey; ETOPO1 U.S. NOAA'],
    center=[LAT, LON], units='m; x=şərq, y=şimal', loop=dict(width=LOOP_W, length=round(L, 1), closed=True, pts=f(loop)), connector=f(CONN),
    climb=climb, pipe=dict(offset=4.2, r=.11), wall=dict(offset=WALL_OFF, t=WALL_T, end=turn), shop=shop, walls=[{**w, 'pts': f(w['pts'])} for w in UW+JOIN],
    surfaces=[dict(kind=q['kind'], pts=f(q['pts'])) for q in SURF],
    checkpoints=f([(p.x, p.y) for p in cps]), roads=[{**r, 'pts': f(r['pts'].coords)} for r in roads],
    buildings=[{k: (round(v, 3) if isinstance(v, float) else v) for k, v in b.items() if k != 'poly'} for b in B],
    areas=[dict(tags=w['tags'], pts=f([nd[i] for i in w['nodes']])) for w in O['ways'] if 'highway' not in w['tags'] and 'building' not in w['tags']])
json.dump(js, open(D+'/map.json', 'w'), ensure_ascii=False, separators=(',', ':'))
