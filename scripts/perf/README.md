# Performance harness (`scripts/perf/`)

Loads the real app against the real API with Playwright and writes a table of what each request cost. First task (T0) of the speed epic (`memory/speed-and-pending-prds-roadmap.md`).

```
node scripts/perf/run.mjs --list
node scripts/perf/run.mjs --profile desktop --scenario health,home
node scripts/perf/run.mjs --profile both --scenario all --idle-wait 20     # a real cold start
```

Needs `playwright` resolvable from Node (preinstalled in the cloud image; on a Mac: `npm i -D playwright` and `npx playwright install chromium`). It adds nothing to the app's bundle.

**Phases:** `cold` (first load, fresh context; `--idle-wait MIN` sleeps first so Render's free instance falls asleep), `warm` (same load, new context: API awake, browser cache empty), `repeat` (same context: browser cache too).
**Profiles:** `desktop` 1440 × 900; `phone` 375 × 812, touch, CPU 4× slower (a stand-in: a real phone stays a manual check). `--net 4g|3g` shapes the network.
**Output:** `scripts/perf/results/<stamp>/results.json` and `report.md` (git-ignored). Per scenario: DOM ready, «settled» (nothing in flight and the map's progress bar gone), and per request the wait (server time), download, size, encoding and cache.

**Account:** the scenarios that open the Observatory need a signed-in session. Set `FUNGUS_PERF_EMAIL` and `FUNGUS_PERF_PASSWORD` (a dedicated account used for nothing else) as environment variables of the environment or of your shell; never in the repo or the chat. Without them only the public scenarios run. The harness is read-only: it logs in and loads; it never saves, uploads or deletes.

**Other targets:** `FUNGUS_PERF_WEB`, `FUNGUS_PERF_API` (for example a local stack).

**Known limits:** measures from the machine that runs it (the cloud container is not Marcos's network); Render's free instance varies by hour; a point in a cell that is not stored would spend Open-Meteo quota (the scenarios use a stored area); the Observatory scenarios are written but were not run until the account exists.
