import { getScoreBand } from '../../lib/scoreBands'

/**
 * How a score is drawn everywhere in the app: the figure on its band's solid colour, the same in both themes
 * (--ui-score-<band>-fill / -ink, tokens.css). The band's name, where it goes, is written beside it in the
 * theme's ink.
 * `score` picks the band; `children` is what is written when it is not the score itself (a «%», points).
 * `size`: 'sm' in a line of small text or a table, 'md' in lists, 'lg' a figure of its own, 'xl' the thermometer.
 * Other props go to the span.
 */
export function ScorePill({ score, size = 'md', className = '', children = null, ...props }) {
  return (
    <span {...props} className={`score-pill score-pill-${size} score-fill-${getScoreBand(score).key}${size === 'sm' ? ' score-fill-sm' : ''} ${className}`}>
      {children ?? score}
    </span>
  )
}
