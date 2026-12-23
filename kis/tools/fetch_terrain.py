"""AWS Terrain Tiles (terrarium) -> kis/data/terrain_raw.json. Bir dəfə işlədilir."""
import io, json, math, os, urllib.request
import numpy as np
from PIL import Image
LAT, LON, HALF, STEP, Z = 41.246679, 47.180845, 2400, 20, 14   # skrinşotun mərkəzi, m, m
MX = 111320*math.cos(math.radians(LAT)); MY = 111132
N = 2**Z*256
def px(lat, lon):
    s = math.radians(lat)
    return (lon+180)/360*N, (1-math.asinh(math.tan(s))/math.pi)/2*N
cache = {}
def tile(x, y):
    if (x, y) not in cache:
        u = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png'
        a = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(u, timeout=60).read())).convert('RGB')).astype(float)
        cache[x, y] = a[..., 0]*256+a[..., 1]+a[..., 2]/256-32768
    return cache[x, y]
def at(ix, iy): return tile(ix//256, iy//256)[iy % 256, ix % 256]
def sample(lat, lon):
    x, y = px(lat, lon); x -= .5; y -= .5
    i, j = int(x), int(y); fx, fy = x-i, y-j
    return (at(i,j)*(1-fx)+at(i+1,j)*fx)*(1-fy)+(at(i,j+1)*(1-fx)+at(i+1,j+1)*fx)*fy
n = 2*HALF//STEP+1
rows = [[round(sample(LAT+(HALF-r*STEP)/MY, LON+(-HALF+c*STEP)/MX), 2) for c in range(n)] for r in range(n)]
out = os.path.join(os.path.dirname(__file__), '..', 'data', 'terrain_raw.json')
json.dump(dict(source='AWS Terrain Tiles (terrarium), z14', centerLat=LAT, centerLon=LON, half=HALF, step=STEP,
               order='rows north->south, cols west->east', heights=rows), open(out, 'w'), separators=(',', ':'))
a = np.array(rows); print(a.shape, a.min(), a.max(), 'merkez', a[n//2, n//2])
m = a[n//2-15:n//2+16, n//2-15:n//2+16]; print('600m:', m.min(), m.max(), 'NW/NE/SW/SE', m[0,0], m[0,-1], m[-1,0], m[-1,-1])
