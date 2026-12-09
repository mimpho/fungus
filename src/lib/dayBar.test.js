import { describe, expect, it } from 'vitest'
import { outOfSeasonSpans } from './dayBar'

describe('the stretches of the day bar out of a species\' months', () => {
  it('marks the days of the other months, as [from, to) indexes', () => {
    // 2026-10-30 → 2026-11-02: two days of October, two of November
    expect(outOfSeasonSpans('2026-10-30', 4, [9, 10])).toEqual([[2, 4]])
    expect(outOfSeasonSpans('2026-10-30', 4, [11])).toEqual([[0, 2]])
  })

  it('finds a season in the middle of the axis, with both ends out', () => {
    // 2026-08-31 (Aug), 09-01..09-30 (Sep), 10-01 (Oct)
    expect(outOfSeasonSpans('2026-08-31', 32, [9])).toEqual([[0, 1], [31, 32]])
  })

  it('marks nothing for a species of the whole year', () => {
    expect(outOfSeasonSpans('2026-06-01', 200, [])).toEqual([])
    expect(outOfSeasonSpans('2026-06-01', 200, null)).toEqual([])
    expect(outOfSeasonSpans('2026-06-01', 200, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toEqual([])
  })
})
