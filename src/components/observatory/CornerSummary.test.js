import { describe, expect, it } from 'vitest'
import { emptySpots } from './CornerSummary'

describe('emptySpots', () => {
  it('offers the description and the photos for a corner saved with nothing', () => {
    expect(emptySpots({ notes: null, photo_count: 0 })).toEqual(['notes', 'photo'])
    expect(emptySpots({ notes: '   ', photo_count: 0 })).toEqual(['notes', 'photo'])
  })
  it('offers only what is missing', () => {
    expect(emptySpots({ notes: 'Pinar', photo_count: 0 })).toEqual(['photo'])
    expect(emptySpots({ notes: null, photo_count: 3 })).toEqual(['notes'])
    expect(emptySpots({ notes: 'Pinar', photo_count: 3 })).toEqual([])
  })
  it('counts a description that is only the species\' names as no description', () => {
    expect(emptySpots({ notes: 'Boletus edulis', photo_count: 1 }, ['Boletus edulis'])).toEqual(['notes'])
  })
})
