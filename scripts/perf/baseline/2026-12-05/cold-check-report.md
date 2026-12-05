# Perf run 2026-12-05T12-26-22

web https://fungus-ashen.vercel.app · api https://fungus-api.onrender.com/api/v1 · network none · idle-wait 0 min

| Profile | Scenario | Phase | DOM ready ms | Settled ms | Steps (settled ms) |
|---|---|---|---:|---:|---|
| desktop | map-default | cold | 1036 | 5656 |  |
| desktop | map-default | warm | 473 | 3611 |  |

## Requests (API and app files), slowest first

### desktop · map-default · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent | 200 | 2190 | 2246 | 349 | 28.5 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 2156 | 756 | 297 | 0.3 | br |  |
| API /species ?limit=500&lang=es | 200 | 1215 | 617 | 2 | 10.2 | br |  |
| API /me/followed-zones | 200 | 2131 | 578 | 275 | 0 | br |  |
| API /observatory/saved-points | 200 | 2122 | 511 | 264 | 0 | br |  |
| API /me/fav-species | 200 | 2069 | 474 | 213 | 0 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 2329 | 446 | 469 | 0.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 2313 | 374 | 645 | 3580.4 |  |  |
| API /auth/refresh | 200 | 1395 | 351 | 316 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 2118 | 309 | 892 | 13128 |  |  |

### desktop · map-default · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent | 200 | 1690 | 956 | 314 | 28.5 | br |  |
| API /me/followed-zones | 200 | 1828 | 741 | 384 | 0 | br |  |
| API /species ?limit=500&lang=es | 200 | 619 | 631 | 69 | 10.2 | br |  |
| API /auth/refresh | 200 | 839 | 472 | 337 | 0.3 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1897 | 416 | 1430 | 3580.4 |  |  |
| API /observatory/layer/substrate-raster/meta | 200 | 2074 | 375 | 625 | 0.2 | br |  |
| API /me/fav-species | 200 | 1692 | 345 | 248 | 0 | br |  |
| API /observatory/saved-points | 200 | 1653 | 327 | 206 | 0 | br |  |
| API /observatory/layer/forest-raster | 200 | 1653 | 317 | 694 | 13128 |  |  |
| API /observatory/layer/forest-raster/meta | 200 | 1681 | 290 | 234 | 0.3 | br |  |
