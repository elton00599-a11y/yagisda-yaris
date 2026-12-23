# Kiş – kənd yarışı

Mərhələ 2: relyef, yollar və evlər. `npm i`, sonra `npm run dev`; `npm run check` yoxlamaları işlədir.

`?view=houses` – ev modelləri, `?at=50` – dövrədən baxış. Şəkillər `docs/` qovluğundadır.

- `tools/fetch_osm.py`, `tools/fetch_terrain.py` – məlumatı bir dəfə yükləyir (`data/*_raw.json`)
- `data/ref_buildings_px.txt` – OSM-də olmayan, əl ilə yerləşdirilmiş binalar
- `tools/build_map.py` – hamısından `data/map.json` yığır və yoxlayır
- `tools/plan2d.py` – planı çəkir

Python: numpy, scipy, shapely, matplotlib, pillow.

Yollar: © OpenStreetMap contributors (ODbL). Relyef: Mapzen Terrain Tiles; SRTM, GMTED2010 – U.S. Geological Survey; ETOPO1 – NOAA.
