// =====================================================
// Score bands — the one scale for every score in the app (0–100)
//
// Five bands, lower bound inclusive. Decided 2026-10-09 for scoring v2:
// low values are common, and "Regular" for a 7 was misleading.
// Every place that colours or labels a score uses getScoreBand(); never
// compare a score against a threshold elsewhere.
// A figure is drawn with components/ui/ScorePill.jsx and a bar with the class score-bar-<key>, both in
// --ui-score-<key>-fill (/ -ink). The chart's lines use --ui-score-<key>-bar and its band names
// --ui-score-<key>-text (src/styles/tokens.css; classes in src/styles/semantic.css).
// =====================================================

export const SCORE_BANDS = [
  { key: 'high', min: 85, tKey: 'excelente', obsKey: 'obsBandHigh' },
  { key: 'good', min: 70, tKey: 'muyBueno', obsKey: 'obsBandGood' },
  { key: 'ok',   min: 55, tKey: 'bueno', obsKey: 'obsBandOk' },
  { key: 'mid',  min: 30, tKey: 'regular', obsKey: 'obsBandMid' },
  { key: 'low',  min: 0,  tKey: 'malo', obsKey: 'obsBandLow' },
]

/** Band of a score: { key, min, tKey, obsKey, bar } — bar is its CSS class. */
export function getScoreBand(score) {
  const s = Number.isFinite(score) ? score : 0
  const band = SCORE_BANDS.find(b => s >= b.min) ?? SCORE_BANDS[SCORE_BANDS.length - 1]
  return { ...band, bar: `score-bar-${band.key}` }
}
