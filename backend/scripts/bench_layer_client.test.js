// Bench of the client's painting of the layers: paintReliefMany (Condiciones) and paintRain, on the
// answer written by bench_layer_server.py, with the real elevation raster and no forest or soil
// rasters. Node only: no canvas, no PNG encoding, no phone. Not part of `npm test`.
// Run from the repo root:
//   LAYER=/path/layer.json npx vitest run --config backend/scripts/bench_layer_client.vitest.config.js
// Context: memory/observatory-layer-speed-prd.md, «Local measurements».
import { readFileSync } from 'node:fs'
import { it } from 'vitest'
import { reliefGrid, paintReliefMany } from '../../src/lib/reliefLayer'
import { rainGrid, paintRain } from '../../src/lib/rainLayer'
import { RAIN_SCALES } from '../../src/lib/meteoLayers'

const P = new URL('../../public/data/elevation-catalonia', import.meta.url).pathname
const meta = JSON.parse(readFileSync(P + '.json', 'utf8'))
const data = new Uint8Array(readFileSync(P + '.bin'))
const raster = { bounds: meta.bounds, width: meta.width, height: meta.height, stepM: meta.step_m, data }
const layer = JSON.parse(readFileSync(process.env.LAYER, 'utf8'))
const t = (label, f) => { const a = performance.now(); const r = f(); process.stdout.write("\n"+`${label}: ${(performance.now() - a).toFixed(0)} ms`); return r }

it('client painting cost', () => {
  for (let k = 0; k < 3; k++) {
    process.stdout.write("\n"+`--- run ${k + 1}${k ? ' (warm)' : ' (cold JIT)'}`)
    const grid = t('Condiciones: grid build (cached after 1st)', () => reliefGrid(raster, layer.cells))
    const rgba = t('Condiciones: paintReliefMany, 36 species, 1100x1111 px', () => paintReliefMany(grid, layer, {}))
    const rainCells = layer.cells.map(c => ({ ...c, mm: c.score[0] == null ? null : c.score[0] }))
    const rg = t('Rain: grid build', () => rainGrid(rainCells))
    const marks = Object.values(RAIN_SCALES)[0].marks ?? Object.values(RAIN_SCALES)[0]
    t('Rain: paintRain', () => paintRain(rg, rainCells, Array.isArray(marks) ? marks : [1, 10, 20, 40, 60, 100]))
  }
})
