# Perf run 2026-12-05T10-07-29

web https://fungus-ashen.vercel.app · api https://fungus-api.onrender.com/api/v1 · network none · idle-wait 0 min

| Profile | Scenario | Phase | DOM ready ms | Settled ms | Steps (settled ms) |
|---|---|---|---:|---:|---|
| desktop | map-scrub | cold | 401 | 5439 | 894 / 32417 / 33601 / 35496 / 44955 / 45008 |
| desktop | map-scrub | warm | 741 | 4790 | 900 / 1240 / 2041 / 1907 / 2624 / 2479 |
| desktop | map-scrub | repeat | 366 | 3936 | 461 / 973 / 163 / 172 / 625 / 669 |
| phone | map-scrub | cold | 557 | 9727 | 876 / 4833 / 4421 / 4727 / 6121 / 6581 |
| phone | map-scrub | warm | 845 | 9963 | 847 / 4639 / 4692 / 4622 / 6518 / 6489 |
| phone | map-scrub | repeat | 551 | 11491 | 626 / 3345 / 2357 / 3318 / 5958 / 5899 |

## Requests (API and app files), slowest first

### desktop · map-scrub · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent ?date=2026-11-30 | 200 | 662 | 43030 | 372 | 60.3 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-11-29 | 200 | 844 | 42881 | 550 | 60.4 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-12-01 | 200 | 664 | 34023 | 369 | 30.7 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-12-02 | 200 | 673 | 32106 | 381 | 29.7 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-12-03 | 200 | 523 | 31092 | 224 | 29.1 | br |  |
| API /observatory/layer/probability-excellent | 200 | 1307 | 584 | 201 | 28.5 | br |  |
| API /observatory/layer/forest-raster | 200 | 1558 | 511 | 1901 | 13128 |  |  |
| API /me/followed-zones | 200 | 1365 | 506 | 262 | 0 | br |  |
| API /me/fav-species | 200 | 1346 | 503 | 243 | 0 | br |  |
| API /observatory/layer/weeks ?layer=conditions | 200 | 274 | 437 | 237 | 0.4 | br |  |
| API /species ?limit=500&lang=es | 200 | 548 | 423 | 2 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 1354 | 320 | 248 | 0 | br |  |

### desktop · map-scrub · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent | 200 | 2008 | 721 | 462 | 28.5 | br |  |
| API /observatory/layer/substrate-raster | 200 | 2009 | 531 | 1694 | 3580.4 |  |  |
| API /observatory/layer/probability-excellent ?date=2026-12-03 | 200 | 549 | 519 | 248 | 29.1 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-12-02 | 200 | 688 | 514 | 378 | 29.7 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-12-01 | 200 | 522 | 509 | 233 | 30.7 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-11-30 | 200 | 690 | 507 | 399 | 60.3 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-11-29 | 200 | 515 | 506 | 225 | 60.4 | br |  |
| API /observatory/layer/weeks ?layer=conditions | 200 | 348 | 476 | 315 | 0.4 | br |  |
| API /species ?limit=500&lang=es | 200 | 903 | 467 | 1 | 10.2 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1996 | 336 | 431 | 0.2 | br |  |
| API /observatory/saved-points | 200 | 1808 | 330 | 244 | 0 | br |  |
| API /me/fav-species | 200 | 1782 | 327 | 221 | 0 | br |  |

### desktop · map-scrub · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 509 | 646 | 66 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 737 | 412 | 1 | 0 | br |  |
| API /observatory/layer/weeks ?layer=conditions | 200 | 30 | 348 | 1 | 0.4 | br |  |
| API /auth/refresh | 200 | 376 | 305 | 3 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 741 | 302 | 615 | 13128 |  |  |
| API /observatory/layer/probability-excellent | 200 | 738 | 1 | 3 | 0 | br | browser |
| API /observatory/layer/forest-raster/meta | 200 | 741 | 1 | 3 | 0 | br | browser |
| API /me/fav-species | 200 | 735 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 736 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/substrate-raster/meta | 200 | 741 | 0 | 3 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 741 | 0 | 19 | 0 |  | browser |
| API /observatory/layer/probability-excellent ?date=2026-12-03 | 200 | 309 | 0 | 2 | 0 | br | browser |

### phone · map-scrub · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent | 200 | 1523 | 915 | 310 | 28.5 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-11-29 | 200 | 561 | 782 | 300 | 60.3 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-12-03 | 200 | 546 | 688 | 265 | 29.1 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-12-01 | 200 | 546 | 662 | 272 | 30.7 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1515 | 623 | 234 | 0.3 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1719 | 534 | 437 | 0.2 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-11-30 | 200 | 641 | 523 | 328 | 60.3 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-12-02 | 200 | 599 | 497 | 293 | 29.7 | br |  |
| API /species ?limit=500&lang=es | 200 | 806 | 398 | 2 | 10.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1703 | 385 | 936 | 3580.4 |  |  |
| API /observatory/layer/weeks ?layer=conditions | 200 | 370 | 373 | 214 | 0.4 | br |  |
| API /me/followed-zones | 200 | 1466 | 332 | 193 | 0 | br |  |

### phone · map-scrub · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent | 200 | 1992 | 753 | 448 | 28.5 | br |  |
| API /observatory/saved-points | 200 | 1969 | 527 | 409 | 0 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-12-03 | 200 | 561 | 519 | 226 | 29.1 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-12-01 | 200 | 537 | 512 | 229 | 30.7 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-11-30 | 200 | 529 | 509 | 217 | 60.3 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-11-29 | 200 | 536 | 494 | 226 | 60.4 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-12-02 | 200 | 523 | 490 | 227 | 29.7 | br |  |
| API /species ?limit=500&lang=es | 200 | 1136 | 470 | 2 | 10.2 | br |  |
| API /me/followed-zones | 200 | 1796 | 433 | 248 | 0 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 2137 | 375 | 567 | 0.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 2017 | 356 | 682 | 3580.4 |  |  |
| API /observatory/layer/weeks ?layer=conditions | 200 | 408 | 330 | 225 | 0.4 | br |  |

### phone · map-scrub · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/saved-points | 200 | 1204 | 670 | 2 | 0 | br |  |
| API /species ?limit=500&lang=es | 200 | 759 | 512 | 1 | 10.2 | br |  |
| API /auth/refresh | 200 | 669 | 469 | 2 | 0.3 | br |  |
| API /observatory/layer/weeks ?layer=conditions | 200 | 99 | 329 | 1 | 0.4 | br |  |
| API /observatory/layer/forest-raster | 200 | 1208 | 294 | 2830 | 13128 |  |  |
| API /observatory/layer/substrate-raster | 200 | 1208 | 1 | 34 | 0 |  | browser |
| API /me/fav-species | 200 | 1199 | 0 | 2 | 0 | br | browser |
| API /me/followed-zones | 200 | 1199 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/probability-excellent | 200 | 1205 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/forest-raster/meta | 200 | 1207 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/substrate-raster/meta | 200 | 1208 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/probability-excellent ?date=2026-12-03 | 200 | 329 | 0 | 2 | 0 | br | browser |
