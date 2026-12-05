# Perf run 2026-12-05T09-53-30

web https://fungus-ashen.vercel.app · api https://fungus-api.onrender.com/api/v1 · network none · idle-wait 0 min

| Profile | Scenario | Phase | DOM ready ms | Settled ms | Steps (settled ms) |
|---|---|---|---:|---:|---|
| desktop | health | cold | 628 | 673 |  |
| desktop | health | warm | 621 | 662 |  |
| desktop | health | repeat | 15 | 50 |  |
| desktop | home | cold | 654 | 1790 |  |
| desktop | home | warm | 394 | 1270 |  |
| desktop | home | repeat | 309 | 1077 |  |
| desktop | map-default | cold | 417 | 5071 |  |
| desktop | map-default | warm | 371 | 4667 |  |
| desktop | map-default | repeat | 257 | 3987 |  |
| desktop | layer-rain | cold | 388 | 3840 |  |
| desktop | layer-rain | warm | 486 | 2187 |  |
| desktop | layer-rain | repeat | 395 | 1299 |  |
| desktop | layer-temperature | cold | 319 | 3774 |  |
| desktop | layer-temperature | warm | 375 | 1671 |  |
| desktop | layer-temperature | repeat | 444 | 1376 |  |
| desktop | layer-wind | cold | 345 | 2800 |  |
| desktop | layer-wind | warm | 349 | 1854 |  |
| desktop | layer-wind | repeat | 455 | 1482 |  |
| desktop | map-old-date | cold | 376 | 31507 |  |
| desktop | map-old-date | warm | 829 | 71414 |  |
| desktop | map-old-date | repeat | 703 | 5473 |  |
| desktop | map-scrub | cold | 368 | 5329 | 33 / 24 / 26 / 24 / 27 |
| desktop | map-scrub | warm | 315 | 4349 | 33 / 30 / 23 / 25 / 29 |
| desktop | map-scrub | repeat | 254 | 3842 | 32 / 29 / 25 / 25 / 28 |
| desktop | map-species | cold | 459 | 7935 |  |
| desktop | map-species | warm | 427 | 4256 |  |
| desktop | map-species | repeat | 241 | 3378 |  |
| desktop | zone-open | cold | 403 | 6200 |  |
| desktop | zone-open | warm | 378 | 6717 |  |
| desktop | zone-open | repeat | 214 | 4458 |  |
| desktop | zone-date | cold | 383 | 5991 | 2178 / 2323 / 2145 |
| desktop | zone-date | warm | 472 | 5551 | 2220 / 2105 / 2211 |
| desktop | zone-date | repeat | 373 | 4257 | 1733 / 1661 / 1749 |
| desktop | zone-species | cold | 351 | 5580 | 60 |
| desktop | zone-species | warm | 375 | 5634 | 52 |
| desktop | zone-species | repeat | 244 | 4736 | 52 |
| phone | health | cold | 501 | 597 |  |
| phone | health | warm | 455 | 538 |  |
| phone | health | repeat | 32 | 122 |  |
| phone | home | cold | 501 | 1959 |  |
| phone | home | warm | 425 | 1674 |  |
| phone | home | repeat | 310 | 1096 |  |
| phone | map-default | cold | 453 | 11782 |  |
| phone | map-default | warm | 572 | 5855 |  |
| phone | map-default | repeat | 3246 | 13378 |  |
| phone | layer-rain | cold | 769 | 2530 |  |
| phone | layer-rain | warm | 396 | 3301 |  |
| phone | layer-rain | repeat | 324 | 2476 |  |
| phone | layer-temperature | cold | 448 | 2553 |  |
| phone | layer-temperature | warm | 593 | 3673 |  |
| phone | layer-temperature | repeat | 322 | 2313 |  |
| phone | layer-wind | cold | 413 | 2238 |  |
| phone | layer-wind | warm | 359 | 2156 |  |
| phone | layer-wind | repeat | 286 | 2289 |  |
| phone | map-old-date | cold | 448 | 23139 |  |
| phone | map-old-date | warm | 684 | 24059 |  |
| phone | map-old-date | repeat | 627 | 15910 |  |
| phone | map-scrub | cold | 735 | 12857 | 70 / 63 / 68 / 60 / 58 |
| phone | map-scrub | warm | 732 | 13571 | 80 / 61 / 54 / 83 / 54 |
| phone | map-scrub | repeat | 449 | 10879 | 69 / 56 / 62 / 57 / 53 |
| phone | map-species | cold | 740 | 8689 |  |
| phone | map-species | warm | 479 | 9447 |  |
| phone | map-species | repeat | 341 | 7470 |  |
| phone | zone-open | cold | 622 | 13551 |  |
| phone | zone-open | warm | 432 | 11588 |  |
| phone | zone-open | repeat | 335 | 13856 |  |
| phone | zone-date | cold | 475 | 11335 | 2967 / 2817 / 2745 |
| phone | zone-date | warm | 472 | 11147 | 2374 / 2856 / 3077 |
| phone | zone-date | repeat | 370 | 12990 | 2769 / 2795 / 1879 |
| phone | zone-species | cold | 695 | 11728 | 233 |
| phone | zone-species | warm | 530 | 11144 | 230 |
| phone | zone-species | repeat | 341 | 10159 | 199 |

## Requests (API and app files), slowest first

### desktop · health · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /health | 200 | 5 | 393 | 2 | 0.2 | br |  |

### desktop · health · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /health | 200 | 3 | 543 | 1 | 0.2 | br |  |

### desktop · health · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /health | 200 | 3 | 0 | 1 | 0 | br | browser |

### desktop · home · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 759 | 778 | 66 | 10.2 | br |  |
| API /zones | 200 | 759 | 532 | 18 | 27.1 | br |  |
| API /auth/refresh | 401 | 1104 | 361 | 337 | 0 | br |  |

### desktop · home · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 467 | 560 | 17 | 10.2 | br |  |
| API /zones | 200 | 466 | 466 | 2 | 27.1 | br |  |
| API /auth/refresh | 401 | 934 | 179 | 461 | 0 | br |  |

### desktop · home · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 357 | 559 | 2 | 10.2 | br |  |
| API /auth/refresh | 401 | 362 | 207 | 1 | 0 | br |  |
| API /zones | 200 | 356 | 0 | 1 | 0 | br | browser |

### desktop · map-default · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent | 200 | 1436 | 863 | 270 | 28.5 | br |  |
| API /species ?limit=500&lang=es | 200 | 577 | 596 | 68 | 10.2 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1578 | 596 | 410 | 0.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1627 | 533 | 646 | 3580.4 |  |  |
| API /observatory/saved-points | 200 | 1434 | 390 | 267 | 0 | br |  |
| API /me/followed-zones | 200 | 1424 | 329 | 259 | 0 | br |  |
| API /me/fav-species | 200 | 1365 | 327 | 200 | 0 | br |  |
| API /observatory/layer/forest-raster | 200 | 1549 | 326 | 1806 | 13128 |  |  |
| API /observatory/layer/forest-raster/meta | 200 | 1539 | 316 | 371 | 0.3 | br |  |
| API /auth/refresh | 200 | 808 | 307 | 367 | 0.3 | br |  |

### desktop · map-default · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent | 200 | 1750 | 1158 | 308 | 28.5 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1913 | 660 | 406 | 0.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1919 | 651 | 1491 | 3580.4 |  |  |
| API /auth/refresh | 200 | 965 | 470 | 570 | 0.3 | br |  |
| API /species ?limit=500&lang=es | 200 | 634 | 420 | 1 | 10.2 | br |  |
| API /me/followed-zones | 200 | 1714 | 384 | 209 | 0 | br |  |
| API /observatory/saved-points | 200 | 1716 | 338 | 208 | 0 | br |  |
| API /me/fav-species | 200 | 1695 | 335 | 190 | 0 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1727 | 311 | 219 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 1751 | 305 | 911 | 13128 |  |  |

### desktop · map-default · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/forest-raster | 200 | 638 | 481 | 1069 | 13128 |  |  |
| API /species ?limit=500&lang=es | 200 | 386 | 423 | 1 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 636 | 377 | 1 | 0 | br |  |
| API /auth/refresh | 200 | 266 | 299 | 4 | 0.3 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 638 | 1 | 2 | 0 | br | browser |
| API /me/fav-species | 200 | 634 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 634 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/probability-excellent | 200 | 636 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/substrate-raster/meta | 200 | 638 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 638 | 0 | 18 | 0 |  | browser |

### desktop · layer-rain · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/rain ?window=7d | 200 | 1328 | 2126 | 216 | 6.6 | br |  |
| API /species ?limit=500&lang=es | 200 | 553 | 409 | 1 | 10.2 | br |  |
| API /me/fav-species | 200 | 1297 | 334 | 188 | 0 | br |  |
| API /auth/refresh | 200 | 713 | 327 | 295 | 0.3 | br |  |
| API /observatory/saved-points | 200 | 1316 | 324 | 204 | 0 | br |  |
| API /me/followed-zones | 200 | 1296 | 300 | 187 | 0 | br |  |

### desktop · layer-rain · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /auth/refresh | 200 | 743 | 507 | 229 | 0.3 | br |  |
| API /observatory/layer/rain ?window=7d | 200 | 1589 | 475 | 267 | 6.6 | br |  |
| API /species ?limit=500&lang=es | 200 | 654 | 413 | 2 | 10.2 | br |  |
| API /me/followed-zones | 200 | 1540 | 342 | 220 | 0 | br |  |
| API /observatory/saved-points | 200 | 1740 | 323 | 418 | 0 | br |  |
| API /me/fav-species | 200 | 1509 | 311 | 189 | 0 | br |  |

### desktop · layer-rain · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 526 | 414 | 1 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 774 | 347 | 1 | 0 | br |  |
| API /auth/refresh | 200 | 414 | 288 | 18 | 0.3 | br |  |
| API /me/fav-species | 200 | 773 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 773 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/rain ?window=7d | 200 | 774 | 0 | 1 | 0 | br | browser |

### desktop · layer-temperature · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/temperature | 200 | 1258 | 2181 | 213 | 9.3 | br |  |
| API /species ?limit=500&lang=es | 200 | 508 | 431 | 1 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 1273 | 361 | 229 | 0 | br |  |
| API /me/fav-species | 200 | 1257 | 341 | 215 | 0 | br |  |
| API /me/followed-zones | 200 | 1425 | 341 | 382 | 0 | br |  |
| API /auth/refresh | 200 | 700 | 295 | 355 | 0.3 | br |  |

### desktop · layer-temperature · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 512 | 427 | 1 | 10.2 | br |  |
| API /observatory/layer/temperature | 200 | 1161 | 396 | 229 | 9.3 | br |  |
| API /me/followed-zones | 200 | 1146 | 321 | 217 | 0 | br |  |
| API /me/fav-species | 200 | 1118 | 309 | 188 | 0 | br |  |
| API /observatory/saved-points | 200 | 1145 | 303 | 214 | 0 | br |  |
| API /auth/refresh | 200 | 582 | 300 | 183 | 0.3 | br |  |

### desktop · layer-temperature · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 602 | 404 | 1 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 823 | 334 | 1 | 0 | br |  |
| API /auth/refresh | 200 | 472 | 297 | 1 | 0.3 | br |  |
| API /me/fav-species | 200 | 821 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 822 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/temperature | 200 | 823 | 0 | 1 | 0 | br | browser |

### desktop · layer-wind · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/wind | 200 | 1241 | 1397 | 221 | 8.5 | br |  |
| API /species ?limit=500&lang=es | 200 | 486 | 436 | 1 | 10.2 | br |  |
| API /me/fav-species | 200 | 1221 | 328 | 204 | 0 | br |  |
| API /observatory/saved-points | 200 | 1429 | 327 | 409 | 0 | br |  |
| API /me/followed-zones | 200 | 1225 | 325 | 208 | 0 | br |  |
| API /auth/refresh | 200 | 680 | 289 | 308 | 0.3 | br |  |

### desktop · layer-wind · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 527 | 494 | 1 | 10.2 | br |  |
| API /observatory/layer/wind | 200 | 1329 | 410 | 212 | 8.5 | br |  |
| API /me/fav-species | 200 | 1307 | 325 | 193 | 0 | br |  |
| API /me/followed-zones | 200 | 1306 | 319 | 192 | 0 | br |  |
| API /auth/refresh | 200 | 736 | 311 | 362 | 0.3 | br |  |
| API /observatory/saved-points | 200 | 1307 | 311 | 191 | 0 | br |  |

### desktop · layer-wind · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 577 | 586 | 83 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 825 | 316 | 1 | 0 | br |  |
| API /auth/refresh | 200 | 477 | 297 | 1 | 0.3 | br |  |
| API /me/fav-species | 200 | 823 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 824 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/wind | 200 | 826 | 0 | 2 | 0 | br | browser |

### desktop · map-old-date · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/substrate-raster/meta | 200 | 1569 | 4647 | 416 | 0.2 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1402 | 740 | 249 | 0.3 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1605 | 461 | 7302 | 3580.4 |  |  |
| API /auth/refresh | 200 | 650 | 448 | 238 | 0.3 | br |  |
| API /species ?limit=500&lang=es | 200 | 528 | 395 | 1 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 1369 | 345 | 217 | 0 | br |  |
| API /me/fav-species | 200 | 1343 | 302 | 194 | 0 | br |  |
| API /observatory/layer/forest-raster | 200 | 1400 | 299 | 757 | 13128 |  |  |
| API /me/followed-zones | 200 | 1360 | 295 | 210 | 0 | br |  |

### desktop · map-old-date · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent ?date=2026-10-26 | 200 | 4283 | 63963 | 1013 | 74.6 | br |  |
| API /observatory/layer/forest-raster | 200 | 4577 | 17568 | 18166 | 13128 |  |  |
| API /observatory/saved-points | 200 | 4189 | 17230 | 901 | 0 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 4485 | 16757 | 1196 | 0.3 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 5890 | 14669 | 2602 | 0.3 | br |  |
| API /observatory/layer/substrate-raster | 200 | 5294 | 13542 | 10305 | 3580.4 |  |  |
| API /me/fav-species | 200 | 3992 | 5961 | 707 | 0 | br |  |
| API /me/followed-zones | 200 | 3996 | 4935 | 710 | 0 | br |  |
| API /auth/refresh | 200 | 1372 | 1865 | 515 | 0.3 | br |  |
| API /species ?limit=500&lang=es | 200 | 1013 | 1819 | 1 | 10.2 | br |  |

### desktop · map-old-date · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 877 | 459 | 1 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 1293 | 335 | 1 | 0 | br |  |
| API /observatory/layer/forest-raster | 200 | 1298 | 315 | 1247 | 13128 |  |  |
| API /auth/refresh | 200 | 711 | 297 | 1 | 0.3 | br |  |
| API /observatory/layer/probability-excellent ?date=2026-10-26 | 200 | 1295 | 1 | 4 | 0 | br | browser |
| API /observatory/layer/forest-raster/meta | 200 | 1295 | 1 | 2 | 0 | br | browser |
| API /me/fav-species | 200 | 1291 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 1292 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/substrate-raster/meta | 200 | 1298 | 0 | 5 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 1299 | 0 | 21 | 0 |  | browser |

### desktop · map-scrub · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 515 | 612 | 1 | 10.2 | br |  |
| API /observatory/layer/probability-excellent | 200 | 1318 | 506 | 264 | 28.5 | br |  |
| API /me/fav-species | 200 | 1250 | 489 | 180 | 0 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1461 | 472 | 389 | 0.2 | br |  |
| API /observatory/layer/forest-raster | 200 | 1436 | 470 | 1370 | 13128 |  |  |
| API /observatory/layer/forest-raster/meta | 200 | 1307 | 334 | 235 | 0.3 | br |  |
| API /me/followed-zones | 200 | 1291 | 333 | 221 | 0 | br |  |
| API /observatory/saved-points | 200 | 1330 | 303 | 258 | 0 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1672 | 294 | 1026 | 3580.4 |  |  |
| API /auth/refresh | 200 | 734 | 287 | 341 | 0.3 | br |  |

### desktop · map-scrub · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent | 200 | 1483 | 989 | 284 | 28.5 | br |  |
| API /species ?limit=500&lang=es | 200 | 475 | 599 | 69 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 1482 | 516 | 208 | 0 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1520 | 472 | 245 | 0.3 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1676 | 378 | 401 | 0.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1711 | 366 | 748 | 3580.4 |  |  |
| API /me/followed-zones | 200 | 1471 | 354 | 200 | 0 | br |  |
| API /me/fav-species | 200 | 1465 | 346 | 194 | 0 | br |  |
| API /auth/refresh | 200 | 916 | 305 | 578 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 1472 | 294 | 888 | 13128 |  |  |

### desktop · map-scrub · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 415 | 429 | 1 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 618 | 348 | 1 | 0 | br |  |
| API /auth/refresh | 200 | 260 | 302 | 1 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 621 | 297 | 1066 | 13128 |  |  |
| API /observatory/layer/forest-raster/meta | 200 | 621 | 1 | 3 | 0 | br | browser |
| API /observatory/layer/substrate-raster/meta | 200 | 622 | 1 | 3 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 622 | 1 | 24 | 0 |  | browser |
| API /me/fav-species | 200 | 617 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 618 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/probability-excellent | 200 | 619 | 0 | 2 | 0 | br | browser |

### desktop · map-species · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability ?species=esp-001 | 200 | 1454 | 5983 | 405 | 6.4 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1690 | 471 | 1606 | 3580.4 |  |  |
| API /species ?limit=500&lang=es | 200 | 645 | 385 | 1 | 10.2 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1470 | 376 | 420 | 0.2 | br |  |
| API /me/fav-species | 200 | 1255 | 320 | 207 | 0 | br |  |
| API /observatory/saved-points | 200 | 1267 | 312 | 235 | 0 | br |  |
| API /me/followed-zones | 200 | 1248 | 306 | 201 | 0 | br |  |
| API /auth/refresh | 200 | 697 | 300 | 215 | 0.3 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1288 | 293 | 238 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 1310 | 278 | 859 | 13128 |  |  |

### desktop · map-species · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /me/fav-species | 200 | 1197 | 718 | 189 | 0 | br |  |
| API /me/followed-zones | 200 | 1202 | 713 | 194 | 0 | br |  |
| API /observatory/layer/probability ?species=esp-001 | 200 | 1405 | 693 | 395 | 6.4 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1387 | 607 | 1554 | 3580.4 |  |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1382 | 537 | 372 | 0.2 | br |  |
| API /species ?limit=500&lang=es | 200 | 635 | 387 | 1 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 1203 | 321 | 194 | 0 | br |  |
| API /auth/refresh | 200 | 648 | 309 | 191 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 1257 | 295 | 1128 | 13128 |  |  |
| API /observatory/layer/forest-raster/meta | 200 | 1252 | 281 | 242 | 0.3 | br |  |

### desktop · map-species · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/saved-points | 200 | 614 | 500 | 1 | 0 | br |  |
| API /observatory/layer/forest-raster | 200 | 616 | 496 | 1020 | 13128 |  |  |
| API /species ?limit=500&lang=es | 200 | 362 | 439 | 2 | 10.2 | br |  |
| API /auth/refresh | 200 | 248 | 310 | 1 | 0.3 | br |  |
| API /observatory/layer/probability ?species=esp-001 | 200 | 615 | 1 | 1 | 0 | br | browser |
| API /observatory/layer/forest-raster/meta | 200 | 615 | 1 | 1 | 0 | br | browser |
| API /me/fav-species | 200 | 613 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 614 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/substrate-raster/meta | 200 | 617 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 617 | 0 | 28 | 0 |  | browser |

### desktop · zone-open · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 2343 | 3682 | 205 | 9.2 | br |  |
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2549 | 2763 | 410 | 0.6 | br |  |
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 2348 | 2690 | 209 | 11.7 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2521 | 2515 | 382 | 0.7 | br |  |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 2424 | 1195 | 285 | 0.5 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2351 | 1127 | 212 | 0 | br | browser |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2349 | 1057 | 211 | 0.6 | br |  |
| API /me/fav-species | 200 | 1140 | 887 | 189 | 0 | br |  |
| API /observatory/layer/probability-excellent | 200 | 1169 | 573 | 215 | 28.5 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1355 | 538 | 399 | 0.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1430 | 506 | 1617 | 3580.4 |  |  |
| API /species ?limit=500&lang=es | 200 | 564 | 383 | 1 | 10.2 | br |  |

### desktop · zone-open · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 2654 | 3778 | 212 | 9.2 | br |  |
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2825 | 2252 | 383 | 0.6 | br |  |
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 2712 | 2116 | 271 | 11.7 | br |  |
| API /observatory/layer/probability-excellent | 200 | 1345 | 1097 | 229 | 28.5 | br |  |
| API /me/followed-zones | 200 | 1332 | 1019 | 200 | 0 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2634 | 803 | 192 | 0.7 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2634 | 639 | 192 | 0 | br | browser |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2628 | 595 | 187 | 0.6 | br |  |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 2651 | 583 | 208 | 0.5 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1561 | 453 | 1509 | 3580.4 |  |  |
| API /species ?limit=500&lang=es | 200 | 594 | 433 | 1 | 10.2 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1530 | 418 | 396 | 0.2 | br |  |

### desktop · zone-open · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 595 | 1666 | 2 | 9.2 | br |  |
| API /species ?limit=500&lang=es | 200 | 361 | 442 | 1 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 572 | 437 | 1 | 0 | br |  |
| API /observatory/layer/forest-raster | 200 | 574 | 315 | 635 | 13128 |  |  |
| API /auth/refresh | 200 | 237 | 277 | 1 | 0.3 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 574 | 1 | 2 | 0 | br | browser |
| API /me/fav-species | 200 | 570 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 571 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/probability-excellent | 200 | 572 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/substrate-raster/meta | 200 | 574 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 574 | 0 | 33 | 0 |  | browser |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 595 | 0 | 1 | 0 | br | browser |

### desktop · zone-date · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2237 | 3236 | 637 | 0.6 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 1871 | 3152 | 274 | 9.2 | br |  |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 2057 | 2931 | 458 | 0.5 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2279 | 2297 | 680 | 0 | br | browser |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 1858 | 2258 | 260 | 0.7 | br |  |
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 1857 | 2072 | 259 | 11.7 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 1873 | 2050 | 276 | 0.6 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-11-29 | 200 | 509 | 1476 | 220 | 10 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-11-26 | 200 | 487 | 1450 | 212 | 10.2 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-12-02 | 200 | 504 | 1435 | 211 | 9.2 | br |  |
| API /observatory/layer/probability-excellent | 200 | 1409 | 890 | 451 | 28.5 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1361 | 649 | 386 | 0.2 | br |  |

### desktop · zone-date · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2366 | 2813 | 457 | 0.6 | br |  |
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 2167 | 2584 | 260 | 11.7 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 2166 | 2574 | 258 | 9.2 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2182 | 2347 | 274 | 0.7 | br |  |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 2371 | 2005 | 461 | 0.5 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&date=2026-11-26&species=excellent | 200 | 546 | 1512 | 271 | 0.7 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-12-02 | 200 | 532 | 1456 | 238 | 9.2 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-11-26 | 200 | 484 | 1377 | 210 | 10.2 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-11-29 | 200 | 505 | 1357 | 214 | 10 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2192 | 755 | 283 | 0 | br | browser |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2165 | 730 | 257 | 0.6 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&date=2026-11-29&species=excellent | 200 | 504 | 660 | 212 | 0.7 | br |  |

### desktop · zone-date · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 867 | 1467 | 1 | 9.2 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-11-26 | 200 | 277 | 1218 | 2 | 10.2 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-12-02 | 200 | 285 | 1183 | 18 | 9.2 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-11-29 | 200 | 282 | 1144 | 20 | 10 | br |  |
| API /species ?limit=500&lang=es | 200 | 502 | 412 | 19 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 840 | 313 | 1 | 0 | br |  |
| API /observatory/layer/forest-raster | 200 | 841 | 311 | 1170 | 13128 |  |  |
| API /auth/refresh | 200 | 392 | 289 | 1 | 0.3 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&date=2026-11-26&species=excellent | 200 | 278 | 3 | 1 | 0 | br | browser |
| API /observatory/layer/forest-raster/meta | 200 | 841 | 1 | 2 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 842 | 1 | 38 | 0 |  | browser |
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 867 | 1 | 2 | 0 | br | browser |

### desktop · zone-species · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 2198 | 2717 | 283 | 9.2 | br |  |
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2461 | 2637 | 545 | 0.6 | br |  |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 2383 | 2540 | 467 | 0.5 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2182 | 1763 | 267 | 0.7 | br |  |
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 2184 | 1762 | 269 | 11.7 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2193 | 594 | 277 | 0 | br | browser |
| API /observatory/layer/probability-excellent | 200 | 1475 | 575 | 244 | 28.5 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2181 | 547 | 267 | 0.6 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1668 | 503 | 1713 | 3580.4 |  |  |
| API /auth/refresh | 200 | 747 | 448 | 368 | 0.3 | br |  |
| API /species ?limit=500&lang=es | 200 | 518 | 428 | 1 | 10.2 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1689 | 423 | 438 | 0.2 | br |  |

### desktop · zone-species · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 2632 | 2809 | 286 | 11.7 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 2626 | 1407 | 215 | 9.2 | br |  |
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2857 | 1243 | 446 | 0.6 | br |  |
| API /observatory/layer/probability-excellent | 200 | 1573 | 826 | 264 | 28.5 | br |  |
| API /observatory/saved-points | 200 | 1546 | 782 | 219 | 0 | br |  |
| API /me/followed-zones | 200 | 1569 | 744 | 243 | 0 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2630 | 708 | 219 | 0.7 | br |  |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 2667 | 676 | 256 | 0.5 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1752 | 614 | 424 | 0.2 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2642 | 550 | 230 | 0 | br | browser |
| API /species ?limit=500&lang=es | 200 | 548 | 536 | 1 | 10.2 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2608 | 532 | 200 | 0.6 | br |  |

### desktop · zone-species · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 684 | 1361 | 2 | 9.2 | br |  |
| API /species ?limit=500&lang=es | 200 | 377 | 460 | 1 | 10.2 | br |  |
| API /observatory/layer/forest-raster | 200 | 646 | 450 | 1374 | 13128 |  |  |
| API /observatory/saved-points | 200 | 643 | 359 | 1 | 0 | br |  |
| API /auth/refresh | 200 | 266 | 310 | 1 | 0.3 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 645 | 1 | 3 | 0 | br | browser |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 685 | 1 | 2 | 0 | br | browser |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 685 | 1 | 2 | 0 | br | browser |
| API /me/fav-species | 200 | 641 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 642 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/probability-excellent | 200 | 643 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/substrate-raster/meta | 200 | 647 | 0 | 4 | 0 | br | browser |

### phone · health · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /health | 200 | 4 | 402 | 2 | 0.2 | br |  |

### phone · health · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /health | 200 | 2 | 364 | 1 | 0.2 | br |  |

### phone · health · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /health | 200 | 3 | 0 | 1 | 0 | br | browser |

### phone · home · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /zones | 200 | 817 | 757 | 19 | 27.1 | br |  |
| API /species ?limit=500&lang=es | 200 | 818 | 485 | 1 | 10.2 | br |  |
| API /auth/refresh | 401 | 1350 | 344 | 496 | 0 | br |  |

### phone · home · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /zones | 200 | 787 | 603 | 3 | 27.1 | br |  |
| API /species ?limit=500&lang=es | 200 | 793 | 422 | 6 | 10.2 | br |  |
| API /auth/refresh | 401 | 1271 | 173 | 441 | 0 | br |  |

### phone · home · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 485 | 435 | 2 | 10.2 | br |  |
| API /auth/refresh | 401 | 507 | 175 | 2 | 0 | br |  |
| API /zones | 200 | 485 | 0 | 2 | 0 | br | browser |

### phone · map-default · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/saved-points | 200 | 1316 | 785 | 202 | 0 | br |  |
| API /observatory/layer/probability-excellent | 200 | 1360 | 729 | 265 | 28.5 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1523 | 477 | 405 | 0.2 | br |  |
| API /species ?limit=500&lang=es | 200 | 664 | 458 | 1 | 10.2 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1392 | 428 | 275 | 0.3 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1542 | 419 | 3184 | 3580.4 |  |  |
| API /me/fav-species | 200 | 1292 | 326 | 186 | 0 | br |  |
| API /me/followed-zones | 200 | 1350 | 299 | 243 | 0 | br |  |
| API /auth/refresh | 200 | 771 | 283 | 215 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 1372 | 278 | 3333 | 13128 |  |  |

### phone · map-default · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent | 200 | 1477 | 828 | 233 | 28.5 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1500 | 752 | 238 | 0.3 | br |  |
| API /me/fav-species | 200 | 1610 | 621 | 364 | 0 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1683 | 555 | 420 | 0.2 | br |  |
| API /species ?limit=500&lang=es | 200 | 822 | 468 | 2 | 10.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1670 | 460 | 754 | 3580.4 |  |  |
| API /me/followed-zones | 200 | 1483 | 348 | 236 | 0 | br |  |
| API /observatory/saved-points | 200 | 1468 | 325 | 209 | 0 | br |  |
| API /observatory/layer/forest-raster | 200 | 1539 | 304 | 1058 | 13128 |  |  |
| API /auth/refresh | 200 | 905 | 278 | 221 | 0.3 | br |  |

### phone · map-default · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 3596 | 406 | 2 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 3770 | 324 | 1 | 0 | br |  |
| API /auth/refresh | 200 | 3383 | 311 | 1 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 3772 | 286 | 2792 | 13128 |  |  |
| API /me/followed-zones | 200 | 3764 | 0 | 1 | 0 | br | browser |
| API /me/fav-species | 200 | 3765 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/probability-excellent | 200 | 3770 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/forest-raster/meta | 200 | 3771 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/substrate-raster/meta | 200 | 3774 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 3774 | 0 | 28 | 0 |  | browser |

### phone · layer-rain · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 1032 | 498 | 2 | 10.2 | br |  |
| API /observatory/layer/rain ?window=7d | 200 | 1938 | 414 | 236 | 6.6 | br |  |
| API /auth/refresh | 200 | 1159 | 368 | 237 | 0.3 | br |  |
| API /me/fav-species | 200 | 1894 | 333 | 202 | 0 | br |  |
| API /observatory/saved-points | 200 | 1937 | 319 | 236 | 0 | br |  |
| API /me/followed-zones | 200 | 1885 | 312 | 193 | 0 | br |  |

### phone · layer-rain · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/rain ?window=7d | 200 | 1522 | 470 | 256 | 6.6 | br |  |
| API /species ?limit=500&lang=es | 200 | 623 | 384 | 2 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 1465 | 364 | 181 | 0 | br |  |
| API /me/followed-zones | 200 | 1473 | 323 | 196 | 0 | br |  |
| API /me/fav-species | 200 | 1477 | 313 | 201 | 0 | br |  |
| API /auth/refresh | 200 | 924 | 303 | 417 | 0.3 | br |  |

### phone · layer-rain · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 549 | 566 | 1 | 10.2 | br |  |
| API /auth/refresh | 200 | 448 | 477 | 2 | 0.3 | br |  |
| API /observatory/saved-points | 200 | 990 | 344 | 1 | 0 | br |  |
| API /me/fav-species | 200 | 984 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 984 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/rain ?window=7d | 200 | 990 | 0 | 1 | 0 | br | browser |

### phone · layer-temperature · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/temperature | 200 | 1618 | 577 | 204 | 9.3 | br |  |
| API /me/fav-species | 200 | 1612 | 512 | 206 | 0 | br |  |
| API /me/followed-zones | 200 | 1616 | 498 | 210 | 0 | br |  |
| API /species ?limit=500&lang=es | 200 | 730 | 407 | 1 | 10.2 | br |  |
| API /auth/refresh | 200 | 998 | 322 | 387 | 0.3 | br |  |
| API /observatory/saved-points | 200 | 1634 | 312 | 222 | 0 | br |  |

### phone · layer-temperature · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 836 | 593 | 1 | 10.2 | br |  |
| API /auth/refresh | 200 | 1083 | 440 | 377 | 0.3 | br |  |
| API /observatory/layer/temperature | 200 | 1849 | 412 | 246 | 9.3 | br |  |
| API /observatory/saved-points | 200 | 2001 | 340 | 400 | 0 | br |  |
| API /me/followed-zones | 200 | 1809 | 308 | 216 | 0 | br |  |
| API /me/fav-species | 200 | 1788 | 305 | 195 | 0 | br |  |

### phone · layer-temperature · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 564 | 429 | 2 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 838 | 326 | 2 | 0 | br |  |
| API /auth/refresh | 200 | 479 | 297 | 2 | 0.3 | br |  |
| API /me/followed-zones | 200 | 832 | 1 | 1 | 0 | br | browser |
| API /me/fav-species | 200 | 833 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/temperature | 200 | 840 | 0 | 3 | 0 | br | browser |

### phone · layer-wind · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /me/followed-zones | 200 | 1365 | 490 | 216 | 0 | br |  |
| API /species ?limit=500&lang=es | 200 | 742 | 476 | 3 | 10.2 | br |  |
| API /observatory/layer/wind | 200 | 1408 | 423 | 250 | 8.5 | br |  |
| API /auth/refresh | 200 | 773 | 314 | 241 | 0.3 | br |  |
| API /me/fav-species | 200 | 1376 | 306 | 227 | 0 | br |  |
| API /observatory/saved-points | 200 | 1391 | 298 | 234 | 0 | br |  |

### phone · layer-wind · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/wind | 200 | 1417 | 417 | 209 | 8.5 | br |  |
| API /species ?limit=500&lang=es | 200 | 595 | 402 | 1 | 10.2 | br |  |
| API /me/followed-zones | 200 | 1400 | 321 | 202 | 0 | br |  |
| API /auth/refresh | 200 | 843 | 304 | 371 | 0.3 | br |  |
| API /me/fav-species | 200 | 1394 | 299 | 211 | 0 | br |  |
| API /observatory/saved-points | 200 | 1410 | 298 | 203 | 0 | br |  |

### phone · layer-wind · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 505 | 421 | 2 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 777 | 319 | 1 | 0 | br |  |
| API /auth/refresh | 200 | 416 | 302 | 2 | 0.3 | br |  |
| API /me/fav-species | 200 | 771 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 772 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/wind | 200 | 779 | 0 | 2 | 0 | br | browser |

### phone · map-old-date · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent ?date=2026-10-26 | 200 | 1620 | 1113 | 290 | 74.6 | br |  |
| API /me/fav-species | 200 | 1579 | 543 | 188 | 0 | br |  |
| API /auth/refresh | 200 | 838 | 495 | 231 | 0.3 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1789 | 447 | 877 | 3580.4 |  |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1769 | 437 | 349 | 0.2 | br |  |
| API /observatory/saved-points | 200 | 1625 | 405 | 213 | 0 | br |  |
| API /species ?limit=500&lang=es | 200 | 789 | 399 | 2 | 10.2 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1621 | 305 | 203 | 0.3 | br |  |
| API /me/followed-zones | 200 | 1597 | 297 | 205 | 0 | br |  |
| API /observatory/layer/forest-raster | 200 | 1622 | 297 | 1036 | 13128 |  |  |

### phone · map-old-date · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent ?date=2026-10-26 | 200 | 1636 | 1901 | 321 | 74.6 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1637 | 474 | 234 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 1663 | 468 | 1273 | 13128 |  |  |
| API /species ?limit=500&lang=es | 200 | 970 | 460 | 1 | 10.2 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1804 | 398 | 400 | 0.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 2058 | 379 | 832 | 3580.4 |  |  |
| API /me/followed-zones | 200 | 1614 | 343 | 223 | 0 | br |  |
| API /observatory/saved-points | 200 | 1652 | 338 | 253 | 0 | br |  |
| API /me/fav-species | 200 | 1595 | 308 | 205 | 0 | br |  |
| API /auth/refresh | 200 | 1037 | 299 | 243 | 0.3 | br |  |

### phone · map-old-date · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/forest-raster | 200 | 1113 | 478 | 3773 | 13128 |  |  |
| API /species ?limit=500&lang=es | 200 | 853 | 428 | 1 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 1108 | 320 | 2 | 0 | br |  |
| API /auth/refresh | 200 | 742 | 299 | 2 | 0.3 | br |  |
| API /me/fav-species | 200 | 1096 | 0 | 2 | 0 | br | browser |
| API /me/followed-zones | 200 | 1097 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/probability-excellent ?date=2026-10-26 | 200 | 1109 | 0 | 3 | 0 | br | browser |
| API /observatory/layer/forest-raster/meta | 200 | 1113 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/substrate-raster/meta | 200 | 1115 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 1117 | 0 | 42 | 0 |  | browser |

### phone · map-scrub · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent | 200 | 2036 | 710 | 410 | 28.5 | br |  |
| API /observatory/saved-points | 200 | 2074 | 529 | 433 | 0 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 2056 | 472 | 411 | 0.2 | br |  |
| API /species ?limit=500&lang=es | 200 | 1177 | 469 | 2 | 10.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 2110 | 424 | 3354 | 3580.4 |  |  |
| API /me/followed-zones | 200 | 1884 | 329 | 249 | 0 | br |  |
| API /me/fav-species | 200 | 1840 | 327 | 206 | 0 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1895 | 321 | 250 | 0.3 | br |  |
| API /auth/refresh | 200 | 1283 | 297 | 301 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 1909 | 280 | 3628 | 13128 |  |  |

### phone · map-scrub · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/probability-excellent | 200 | 2066 | 847 | 412 | 28.5 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 2143 | 587 | 470 | 0.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 2229 | 561 | 4804 | 3580.4 |  |  |
| API /species ?limit=500&lang=es | 200 | 989 | 420 | 2 | 10.2 | br |  |
| API /me/followed-zones | 200 | 2087 | 340 | 423 | 0 | br |  |
| API /observatory/saved-points | 200 | 2051 | 323 | 379 | 0 | br |  |
| API /me/fav-species | 200 | 2044 | 321 | 379 | 0 | br |  |
| API /auth/refresh | 200 | 1301 | 307 | 406 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 2088 | 300 | 973 | 13128 |  |  |
| API /observatory/layer/forest-raster/meta | 200 | 1901 | 288 | 228 | 0.3 | br |  |

### phone · map-scrub · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/saved-points | 200 | 959 | 496 | 2 | 0 | br |  |
| API /species ?limit=500&lang=es | 200 | 642 | 427 | 2 | 10.2 | br |  |
| API /auth/refresh | 200 | 573 | 305 | 1 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 967 | 287 | 2933 | 13128 |  |  |
| API /me/fav-species | 200 | 942 | 0 | 2 | 0 | br | browser |
| API /me/followed-zones | 200 | 943 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/probability-excellent | 200 | 961 | 0 | 3 | 0 | br | browser |
| API /observatory/layer/forest-raster/meta | 200 | 965 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/substrate-raster/meta | 200 | 968 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 970 | 0 | 49 | 0 |  | browser |

### phone · map-species · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 1003 | 625 | 87 | 10.2 | br |  |
| API /observatory/layer/probability ?species=esp-001 | 200 | 1784 | 553 | 252 | 6.4 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1977 | 465 | 857 | 3580.4 |  |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1991 | 400 | 454 | 0.2 | br |  |
| API /auth/refresh | 200 | 1064 | 390 | 225 | 0.3 | br |  |
| API /observatory/saved-points | 200 | 1788 | 331 | 256 | 0 | br |  |
| API /me/followed-zones | 200 | 1761 | 323 | 239 | 0 | br |  |
| API /me/fav-species | 200 | 1702 | 318 | 181 | 0 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1795 | 317 | 261 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 1926 | 276 | 896 | 13128 |  |  |

### phone · map-species · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/layer/forest-raster/meta | 200 | 1432 | 671 | 274 | 0.3 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1769 | 488 | 611 | 0.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1793 | 466 | 931 | 3580.4 |  |  |
| API /observatory/layer/probability ?species=esp-001 | 200 | 1386 | 451 | 231 | 6.4 | br |  |
| API /species ?limit=500&lang=es | 200 | 703 | 414 | 26 | 10.2 | br |  |
| API /me/fav-species | 200 | 1371 | 320 | 227 | 0 | br |  |
| API /observatory/saved-points | 200 | 1359 | 305 | 205 | 0 | br |  |
| API /auth/refresh | 200 | 786 | 297 | 210 | 0.3 | br |  |
| API /me/followed-zones | 200 | 1357 | 296 | 228 | 0 | br |  |
| API /observatory/layer/forest-raster | 200 | 1602 | 284 | 1800 | 13128 |  |  |

### phone · map-species · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /species ?limit=500&lang=es | 200 | 650 | 425 | 19 | 10.2 | br |  |
| API /observatory/layer/forest-raster | 200 | 928 | 406 | 786 | 13128 |  |  |
| API /observatory/saved-points | 200 | 924 | 355 | 1 | 0 | br |  |
| API /auth/refresh | 200 | 528 | 309 | 2 | 0.3 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 928 | 4 | 3 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 929 | 4 | 171 | 0 |  | browser |
| API /observatory/layer/forest-raster/meta | 200 | 928 | 1 | 5 | 0 | br | browser |
| API /me/fav-species | 200 | 912 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 913 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/probability ?species=esp-001 | 200 | 926 | 0 | 2 | 0 | br | browser |

### phone · zone-open · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2461 | 2972 | 214 | 0.6 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2616 | 2882 | 373 | 0 | br | browser |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 2661 | 2779 | 412 | 0.5 | br |  |
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 2462 | 2745 | 233 | 11.7 | br |  |
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2738 | 2723 | 488 | 0.6 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 2477 | 1430 | 249 | 9.2 | br |  |
| API /observatory/layer/probability-excellent | 200 | 1559 | 667 | 246 | 28.5 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2437 | 599 | 191 | 0.7 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1756 | 502 | 440 | 0.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1985 | 446 | 3368 | 3580.4 |  |  |
| API /species ?limit=500&lang=es | 200 | 852 | 427 | 2 | 10.2 | br |  |
| API /me/followed-zones | 200 | 1532 | 324 | 226 | 0 | br |  |

### phone · zone-open · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2927 | 3593 | 497 | 0.6 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 2627 | 3122 | 203 | 9.2 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2806 | 3121 | 378 | 0.7 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2661 | 3120 | 229 | 0 | br | browser |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2610 | 3106 | 185 | 0.6 | br |  |
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 2670 | 3064 | 241 | 11.7 | br |  |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 2690 | 3029 | 258 | 0.5 | br |  |
| API /observatory/layer/probability-excellent | 200 | 1379 | 1005 | 315 | 28.5 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1585 | 765 | 450 | 0.2 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 1412 | 628 | 278 | 0.3 | br |  |
| API /me/fav-species | 200 | 1506 | 538 | 383 | 0 | br |  |
| API /species ?limit=500&lang=es | 200 | 685 | 446 | 2 | 10.2 | br |  |

### phone · zone-open · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 1046 | 1395 | 2 | 9.2 | br |  |
| API /species ?limit=500&lang=es | 200 | 641 | 426 | 2 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 852 | 331 | 2 | 0 | br |  |
| API /observatory/layer/forest-raster | 200 | 855 | 311 | 3542 | 13128 |  |  |
| API /auth/refresh | 200 | 459 | 292 | 2 | 0.3 | br |  |
| API /me/fav-species | 200 | 843 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 844 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/probability-excellent | 200 | 853 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/forest-raster/meta | 200 | 855 | 0 | 2 | 0 | br | browser |
| API /observatory/layer/substrate-raster/meta | 200 | 856 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 856 | 0 | 34 | 0 |  | browser |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 1046 | 0 | 2 | 0 | br | browser |

### phone · zone-date · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 2563 | 2765 | 403 | 11.7 | br |  |
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2899 | 2684 | 737 | 0.6 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2392 | 1898 | 229 | 0 | br | browser |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2391 | 1836 | 237 | 0.6 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 2390 | 1465 | 343 | 9.2 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-12-02 | 200 | 724 | 1377 | 246 | 9.2 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&date=2026-12-02&species=excellent | 200 | 766 | 1300 | 287 | 0.7 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-11-29 | 200 | 659 | 1277 | 188 | 10 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&date=2026-11-26&species=excellent | 200 | 754 | 1261 | 390 | 0.7 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-11-26 | 200 | 566 | 1248 | 203 | 10.2 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&date=2026-11-29&species=excellent | 200 | 971 | 1178 | 499 | 0.7 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2366 | 755 | 207 | 0.7 | br |  |

### phone · zone-date · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2539 | 3014 | 375 | 0.6 | br |  |
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 2385 | 2854 | 222 | 11.7 | br |  |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 2497 | 2500 | 332 | 0.5 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2365 | 1784 | 203 | 0.7 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2355 | 1777 | 196 | 0.6 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 2375 | 1757 | 213 | 9.2 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2473 | 1719 | 308 | 0 | br | browser |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-11-26 | 200 | 574 | 1562 | 209 | 10.2 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-12-02 | 200 | 633 | 1551 | 243 | 9.2 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&date=2026-12-02&species=excellent | 200 | 691 | 1493 | 282 | 0.7 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-11-29 | 200 | 828 | 1296 | 393 | 10 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&date=2026-11-26&species=excellent | 200 | 595 | 679 | 213 | 0.7 | br |  |

### phone · zone-date · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 1037 | 1749 | 2 | 9.2 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-11-29 | 200 | 428 | 1603 | 3 | 10 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-12-02 | 200 | 413 | 1589 | 2 | 9.2 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978&date=2026-11-26 | 200 | 368 | 1366 | 3 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 889 | 586 | 1 | 0 | br |  |
| API /species ?limit=500&lang=es | 200 | 601 | 580 | 82 | 10.2 | br |  |
| API /observatory/layer/forest-raster | 200 | 893 | 385 | 3354 | 13128 |  |  |
| API /auth/refresh | 200 | 504 | 301 | 1 | 0.3 | br |  |
| API /observatory/layer/forest-raster/meta | 200 | 893 | 1 | 2 | 0 | br | browser |
| API /me/fav-species | 200 | 884 | 0 | 1 | 0 | br | browser |
| API /me/followed-zones | 200 | 885 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/probability-excellent | 200 | 890 | 0 | 1 | 0 | br | browser |

### phone · zone-species · cold

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 3000 | 3187 | 601 | 0.6 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2784 | 3036 | 389 | 0.7 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2608 | 2932 | 217 | 0.6 | br |  |
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 2610 | 2919 | 216 | 9.2 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2845 | 2750 | 447 | 0 | br | browser |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 2866 | 2574 | 467 | 0.5 | br |  |
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 2599 | 1946 | 203 | 11.7 | br |  |
| API /observatory/layer/probability-excellent | 200 | 1740 | 1098 | 293 | 28.5 | br |  |
| API /observatory/saved-points | 200 | 1762 | 590 | 245 | 0 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1890 | 495 | 369 | 0.2 | br |  |
| API /species ?limit=500&lang=es | 200 | 970 | 475 | 2 | 10.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1971 | 465 | 864 | 3580.4 |  |  |

### phone · zone-species · warm

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 2313 | 2468 | 226 | 9.2 | br |  |
| API /observatory/point/series ?lat=41.7679&lon=2.3978&days=180&species=excellent | 200 | 2371 | 2456 | 347 | 11.7 | br |  |
| API /observatory/point/calendar ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2987 | 2228 | 892 | 0.6 | br |  |
| API /observatory/saved-points | 200 | 1486 | 772 | 246 | 0 | br |  |
| API /observatory/layer/probability-excellent | 200 | 1492 | 750 | 311 | 28.5 | br |  |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2389 | 737 | 296 | 0 | br | browser |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 2306 | 735 | 222 | 0.6 | br |  |
| API /observatory/point/forecast ?lat=41.7679&lon=2.3978 | 200 | 2532 | 659 | 439 | 0.5 | br |  |
| API /observatory/point/snapshot ?lat=41.7679&lon=2.3978&species=excellent | 200 | 2292 | 646 | 202 | 0.7 | br |  |
| API /observatory/layer/substrate-raster/meta | 200 | 1637 | 532 | 391 | 0.2 | br |  |
| API /species ?limit=500&lang=es | 200 | 806 | 406 | 2 | 10.2 | br |  |
| API /observatory/layer/substrate-raster | 200 | 1967 | 393 | 1074 | 3580.4 |  |  |

### phone · zone-species · repeat

| Request | Status | Start | Wait | Download | KB | Enc | Cache |
|---|---:|---:|---:|---:|---:|---|---|
| API /observatory/point/species ?lat=41.7679&lon=2.3978 | 200 | 1024 | 1435 | 2 | 9.2 | br |  |
| API /species ?limit=500&lang=es | 200 | 534 | 408 | 2 | 10.2 | br |  |
| API /observatory/saved-points | 200 | 830 | 306 | 2 | 0 | br |  |
| API /auth/refresh | 200 | 465 | 297 | 3 | 0.3 | br |  |
| API /observatory/layer/forest-raster | 200 | 834 | 294 | 588 | 13128 |  |  |
| API /me/fav-species | 200 | 823 | 0 | 2 | 0 | br | browser |
| API /me/followed-zones | 200 | 824 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/probability-excellent | 200 | 831 | 0 | 1 | 0 | br | browser |
| API /observatory/layer/forest-raster/meta | 200 | 833 | 0 | 0 | 0 | br | browser |
| API /observatory/layer/substrate-raster/meta | 200 | 834 | 0 | 0 | 0 | br | browser |
| API /observatory/layer/substrate-raster | 200 | 835 | 0 | 41 | 0 |  | browser |
| API /observatory/point/forest ?lat=41.7679&lon=2.3978 | 200 | 1022 | 0 | 1 | 0 | br | browser |
