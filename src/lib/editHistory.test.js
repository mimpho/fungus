import { describe, expect, it } from 'vitest'
import { canRedo, canUndo, current, newHistory, record, redo, undo } from './editHistory'

const s = text => ({ text, start: text.length, end: text.length })

describe('editHistory', () => {
  it('undoes and redoes a button edit', () => {
    let h = newHistory(s('a'))
    h = record(h, s('**a**'))
    expect(canUndo(h)).toBe(true)
    h = undo(h)
    expect(current(h).text).toBe('a')
    expect(canRedo(h)).toBe(true)
    expect(current(redo(h)).text).toBe('**a**')
  })

  it('does nothing at either end', () => {
    const h = newHistory(s('a'))
    expect(undo(h)).toBe(h)
    expect(redo(h)).toBe(h)
  })

  it('groups keys typed one after another, but not after a pause', () => {
    let h = newHistory(s(''))
    h = record(h, s('h'), { typing: true, now: 0 })
    h = record(h, s('ho'), { typing: true, now: 100 })
    h = record(h, s('hol'), { typing: true, now: 200 })
    h = record(h, s('hola'), { typing: true, now: 2000 })
    expect(h.stack.map(x => x.text)).toEqual(['', 'hol', 'hola'])
  })

  it('a button closes a typing step', () => {
    let h = newHistory(s(''))
    h = record(h, s('a'), { typing: true, now: 0 })
    h = record(h, s('**a**'), { now: 10 })
    h = record(h, s('**ab**'), { typing: true, now: 20 })
    expect(h.stack.map(x => x.text)).toEqual(['', 'a', '**a**', '**ab**'])
  })

  it('drops what could be redone after a new edit', () => {
    let h = newHistory(s('a'))
    h = record(h, s('ab'))
    h = undo(h)
    h = record(h, s('ac'))
    expect(canRedo(h)).toBe(false)
    expect(h.stack.map(x => x.text)).toEqual(['a', 'ac'])
  })

  it('ignores a state with the same text and keeps at most 300 steps', () => {
    let h = newHistory(s('a'))
    expect(record(h, s('a'))).toBe(h)
    for (let i = 0; i < 400; i += 1) h = record(h, s(`a${i}`))
    expect(h.stack.length).toBe(300)
    expect(current(h).text).toBe('a399')
  })
})
