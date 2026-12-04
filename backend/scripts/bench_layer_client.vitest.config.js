// Config of bench_layer_client.test.js: vitest's default `include` only looks under src/.
import { fileURLToPath } from 'node:url'

export default {
  root: fileURLToPath(new URL('../..', import.meta.url)),
  test: { environment: 'node', include: ['backend/scripts/bench_layer_client.test.js'], testTimeout: 120000 },
}
