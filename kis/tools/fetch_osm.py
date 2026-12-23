"""OSM (ODbL) -> kis/data/osm_raw.json. Bir dəfə işlədilir. Arqumentlə yerli .osm faylı da vermək olar."""
import json, math, os, sys, urllib.request, xml.etree.ElementTree as ET
LAT, LON, R = 41.246679, 47.180845, 450
MX = 111320*math.cos(math.radians(LAT)); MY = 111132
if len(sys.argv) > 1: raw = open(sys.argv[1], 'rb').read()
else:
    b = f'{LON-R/MX:.6f},{LAT-R/MY:.6f},{LON+R/MX:.6f},{LAT+R/MY:.6f}'
    raw = urllib.request.urlopen('https://api.openstreetmap.org/api/0.6/map?bbox='+b, timeout=90).read()
r = ET.fromstring(raw)
nd = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in r.findall('node')}
near = lambda i: abs((nd[i][0]-LAT)*MY) < R and abs((nd[i][1]-LON)*MX) < R
ways = []; used = set()
for w in r.findall('way'):
    t = {x.get('k'): x.get('v') for x in w.findall('tag')}; q = [x.get('ref') for x in w.findall('nd')]
    if not any(k in t for k in ('highway', 'building', 'waterway', 'natural', 'landuse')) or t.get('landuse') == 'residential': continue
    if any(near(i) for i in q): ways.append(dict(id=w.get('id'), tags=t, nodes=q)); used |= set(q)
out = os.path.join(os.path.dirname(__file__), '..', 'data', 'osm_raw.json')
json.dump(dict(attribution='© OpenStreetMap contributors', license='ODbL 1.0', centerLat=LAT, centerLon=LON,
               nodes={i: nd[i] for i in sorted(used)}, ways=ways), open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(ways), 'yol/obyekt', len(used), 'nöqtə')
