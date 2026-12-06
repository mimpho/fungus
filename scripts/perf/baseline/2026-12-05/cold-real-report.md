# Perf run 2026-12-06T07-00-38

web https://fungus-ashen.vercel.app · api https://fungus-api.onrender.com/api/v1 · network none · idle-wait 0 min

| Profile | Scenario | Phase | DOM ready ms | Settled ms | Steps (settled ms) |
|---|---|---|---:|---:|---|
| desktop | map-default | cold | 1253 | 24835 |  |
| desktop | map-default | warm | 478 | 6188 |  |
| desktop | map-old-date | cold | 446 | 36888 |  |
| desktop | map-old-date | warm | 909 | 7758 |  |
| desktop | zone-open | cold | 433 | 6024 |  |
| desktop | zone-open | warm | 403 | 5529 |  |

## Requests (API and app files), slowest first

### desktop · map-default · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent | 200 | 2318 | 21388 | 371 | 27.5 | br |  |
| API /species ?limit=500&lang=es | 200 | 1507 | 943 | 2 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 2314 | 708 | 288 | 0 | br |  |
| API /observatory/layer/substrate-raster | 200 | 2868 | 623 | 2112 | 3580.4 |  |  |
| API /observatory/layer/forest-raster/meta | 200 | 2355 | 576 | 328 | 0.3 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 2547 | 570 | 520 | 0.2 | br |  |
| API /me/fav-species | 200 | 2281 | 518 | 258 | 0 | br |  |
| API /me/followed-zones | 200 | 2335 | 489 | 312 | 0 | br |  |
| API /auth/refresh | 200 | 1614 | 353 | 308 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 2548 | 332 | 1070 | 13128 |  |  |

### desktop · map-default · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent | 200 | 1530 | 655 | 454 | 27.5 | br |  |
| API /species ?limit=500&lang=es | 200 | 686 | 556 | 1 | 10.2 | br |  |
| API /observatory/layer/forest-raster | 200 | 1593 | 494 | 2377 | 13128 |  |  |
| API /observatory/layer/substrate-raster | 200 | 1521 | 477 | 1055 | 3580.4 |  |  |
| API /observatory/saved-points | 200 | 1398 | 361 | 305 | 0 | br |  |
| API /me/fav-species | 200 | 1331 | 337 | 242 | 0 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1519 | 330 | 425 | 0.2 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1337 | 326 | 244 | 0.3 | br |  |
| API /me/followed-zones | 200 | 1294 | 304 | 205 | 0 | br |  |
| API /auth/refresh | 200 | 759 | 281 | 245 | 0.3 | br |  |

### desktop · map-old-date · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent ?date=2026-10-27 | 200 | 1376 | 31662 | 223 | 74.8 | br |  |
| API /species ?limit=500&lang=es | 200 | 629 | 620 | 2 | 10.2 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1613 | 551 | 440 | 0.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1698 | 549 | 6809 | 3580.4 |  |  |
| API /me/followed-zones | 200 | 1387 | 367 | 219 | 0 | br |  |
| API /me/fav-species | 200 | 1381 | 348 | 213 | 0 | br |  |
| API /observatory/saved-points | 200 | 1391 | 348 | 219 | 0 | br |  |
| API /observatory/layer/forest-raster | 200 | 1596 | 342 | 1037 | 13128 |  |  |
| API /observatory/layer/forest-raster/meta | 200 | 1436 | 303 | 263 | 0.3 | br |  |
| API /auth/refresh | 200 | 827 | 283 | 353 | 0.3 | br |  |

### desktop · map-old-date · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent ?date=2026-10-27 | 200 | 1832 | 1044 | 361 | 74.8 | br |  |
| API /observatory/layer/substrate-raster | 200 | 2174 | 643 | 893 | 3580.4 |  |  |
| API /observatory/layer/substrate-raster/meta | 200 | 2046 | 617 | 490 | 0.2 | br |  |
| API /species ?limit=500&lang=es | 200 | 1080 | 450 | 1 | 10.2 | br |  |
| API /me/fav-species | 200 | 1787 | 356 | 235 | 0 | br |  |
| API /me/followed-zones | 200 | 1783 | 333 | 231 | 0 | br |  |
| API /observatory/saved-points | 200 | 1820 | 324 | 265 | 0 | br |  |
| API /observatory/layer/forest-raster | 200 | 2012 | 318 | 1217 | 13128 |  |  |
| API /auth/refresh | 200 | 1194 | 299 | 257 | 0.3 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1849 | 296 | 293 | 0.3 | br |  |

### desktop · zone-open · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 1981 | 3264 | 344 | 11.7 | br |  |
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2169 | 2432 | 532 | 0.6 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 1838 | 2395 | 202 | 9.2 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 1842 | 1657 | 206 | 0.7 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 1834 | 1274 | 199 | 0.6 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 1903 | 1269 | 265 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 1653 | 999 | 1660 | 3580.4 |  |  |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 2066 | 818 | 429 | 0.5 | br |  |
| API /observatory/layer/probability-excellent | 200 | 1260 | 529 | 273 | 27.5 | br |  |
| API /species ?limit=500&lang=es | 200 | 628 | 457 | 1 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 1193 | 345 | 196 | 0 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1249 | 323 | 251 | 0.3 | br |  |

### desktop · zone-open · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 1990 | 2938 | 291 | 9.2 | br |  |
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2586 | 2647 | 886 | 0.6 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 1976 | 2163 | 277 | 0.7 | br |  |
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 1978 | 1938 | 296 | 11.7 | br |  |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 2188 | 1666 | 489 | 0.5 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 1988 | 792 | 289 | 0 | br | browser |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 1979 | 720 | 279 | 0.6 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1456 | 591 | 407 | 0.2 | br |  |
| API /observatory/layer/probability-excellent | 200 | 1334 | 511 | 286 | 27.5 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1451 | 461 | 709 | 3580.4 |  |  |
| API /species ?limit=500&lang=es | 200 | 597 | 424 | 1 | 10.2 | br |  |
| API /observatory/layer/forest-raster | 200 | 1337 | 387 | 1085 | 13128 |  |  |
