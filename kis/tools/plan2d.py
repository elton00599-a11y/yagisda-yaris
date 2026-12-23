"""map.json -> 2D plan (PNG). İstifadə: plan2d.py çıxış.png [skrinşot.png üst-üstə.png]"""
import json, math, os, sys
import numpy as np, matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon as MP, Rectangle
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
M = json.load(open(D+'/map.json')); T = json.load(open(D+'/terrain_raw.json'))
C = dict(g='#9aa3ab', r='#dd6a45', d='#8f3f44', b='#7a5a48')
loop = np.array(M['loop']['pts']); con = np.array(M['connector'])
def corners(b):
    c, s = math.cos(b['rot']), math.sin(b['rot']); w, d = b['w']/2, b['d']/2
    return [(b['x']+x*c-y*s, b['y']+x*s+y*c) for x, y in ((-w, -d), (w, -d), (w, d), (-w, d))]
def strip(ax, p, w, **k):                                          # yolun real eni ilə
    from shapely.geometry import LineString
    g = LineString(p).buffer(w/2)
    for q in getattr(g, 'geoms', [g]):
        ax.fill(*q.exterior.xy, **k)
        for h in q.interiors: ax.fill(*h.xy, color='#dfe6cf', zorder=k['zorder'])
def draw(ax, full):
    if full:
        a = np.array(T['heights']); st, h = T['step'], T['half']; n = a.shape[0]; X = np.arange(n)*st-h
        cs = ax.contour(X, X[::-1], a, levels=np.arange(700, 1700, 10), colors='#a9966c', linewidths=.6, zorder=1); ax.clabel(cs, fontsize=6, fmt='%d')
        for r in M['roads']: ax.plot(*zip(*r['pts']), color='#c9b48a', lw=0, zorder=2); strip(ax, r['pts'], r['width'], color='#c8b083', zorder=2)
        from shapely.geometry import LinearRing
        g = LinearRing(loop).buffer(M['loop']['width']/2); o = g.exterior; i = max(g.interiors, key=lambda r: r.length)
        from matplotlib.path import Path; from matplotlib.patches import PathPatch
        P = lambda r: Path(np.array(r.coords), closed=True)
        ax.add_patch(PathPatch(Path.make_compound_path(P(o), P(i)), fc='#2f6db5', ec='none', zorder=3))
    else:
        ax.plot(*np.r_[loop, loop[:1]].T, color='#29d3ff', lw=2, zorder=3)
        for r in M['roads']: ax.plot(*zip(*r['pts']), color='yellow', lw=1, zorder=3)
    for b in M['buildings']: ax.add_patch(MP(corners(b), fc=C[b['roof']] if full else 'none', ec='#333' if full else '#ff3b3b', lw=.5 if full else 1.2, zorder=4))
    ax.set_aspect('equal')
fig, ax = plt.subplots(figsize=(11, 11.6), dpi=170); ax.set_facecolor('#dfe6cf'); draw(ax, True)
k = [int(np.argmin(np.hypot(*(loop-c).T))) for c in (con[0], con[-1])]
ax.plot(*loop[min(k)-6:max(k)+7].T, color='#f28c28', lw=5, zorder=3.5)
ax.annotate('Əlavə etdiyim birləşdirici\n(OSM-də yoxdur)', con[2], (212, 8), fontsize=8, color='#b35a00', weight='bold', zorder=9)
for i in range(12, len(loop), 34):
    d = loop[(i+2) % len(loop)]-loop[i]; ax.annotate('', loop[i]+d, loop[i]-d, arrowprops=dict(arrowstyle='-|>', color='white', lw=1.3), zorder=6)
for i, c in enumerate(M['checkpoints'], 1): ax.text(*c, str(i), ha='center', va='center', color='white', fontsize=9, weight='bold', bbox=dict(boxstyle='circle,pad=.3', fc='#1d7a4a', ec='white'), zorder=7)
d = loop[1]-loop[0]; d /= np.hypot(*d); nrm = np.array([-d[1], d[0]])*6; ax.plot(*np.array([loop[0]-nrm, loop[0]+nrm]).T, color='red', lw=4, zorder=8)
ax.text(loop[0][0], loop[0][1]+34, 'START / FİNİŞ', ha='center', color='red', fontsize=10, weight='bold', zorder=9)
s = .431; x0, x1, y1, y0 = -460.5*s, 460.5*s, (858-336)*s, (858-1380)*s
ax.add_patch(Rectangle((x0, y0), x1-x0, y1-y0, fill=False, ls='--', ec='#555', lw=1, zorder=5)); ax.text(x0+3, y1+4, 'skrinşotun sərhədi', fontsize=8, color='#555', zorder=9)
ax.set(xlim=(-300, 300), ylim=(-300, 300), xlabel='şərq, m', ylabel='şimal, m')
ax.set_title(f"Kiş – 2D plan, 600 × 600 m · dövrə {M['loop']['length']:.0f} m · {len(M['buildings'])} bina · üfüqi xətlər 10 m\nmərkəz {M['center'][0]}, {M['center'][1]}", fontsize=11)
fig.text(.5, .012, '© OpenStreetMap contributors · Relyef: Mapzen Terrain Tiles; SRTM, GMTED2010 – U.S. Geological Survey', ha='center', fontsize=8)
fig.tight_layout(rect=(0, .025, 1, 1)); fig.savefig(sys.argv[1])
if len(sys.argv) > 3:
    from PIL import Image
    im = Image.open(sys.argv[2]).convert('RGB'); k = im.width/921; im = im.crop((0, int(336*k), im.width, int(1380*k)))
    f, ax = plt.subplots(figsize=(9, 10.2), dpi=150); ax.imshow(im, extent=(x0, x1, y0, y1)); draw(ax, False); ax.set(xlim=(x0, x1), ylim=(y0, y1)); ax.axis('off'); f.tight_layout(pad=0); f.savefig(sys.argv[3])
