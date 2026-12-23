# Kiş – kənd yarışı

Mərhələ 1: məlumat və 2D plan (`docs/01_plan.png`).

- `tools/fetch_osm.py`, `tools/fetch_terrain.py` – məlumatı bir dəfə yükləyir (`data/*_raw.json`)
- `data/ref_buildings_px.txt` – OSM-də olmayan, əl ilə yerləşdirilmiş binalar
- `tools/build_map.py` – hamısından `data/map.json` yığır və yoxlayır
- `tools/plan2d.py` – planı çəkir

Python: numpy, scipy, shapely, matplotlib, pillow.

Yollar: © OpenStreetMap contributors (ODbL). Relyef: Mapzen Terrain Tiles; SRTM, GMTED2010 – U.S. Geological Survey; ETOPO1 – NOAA.
