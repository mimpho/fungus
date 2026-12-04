// =====================================================
// Undo and redo for the description editor
//
// The browser's own undo breaks as soon as a button writes into the textarea by code, so the editor keeps
// its own list of states (`{ text, start, end }`: the text and the selection). Pure and immutable: every
// function gives a new history. Keys typed one after another count as one step (a pause or a button
// closes it). Used by `components/observatory/MarkdownEditor.jsx`.
// =====================================================

const GAP_MS = 1000 // typing separated by more than this is another step
const MAX_STEPS = 300

export const newHistory = state => ({ stack: [state], index: 0, typing: false, at: 0 })

export const current = h => h.stack[h.index]
export const canUndo = h => h.index > 0
export const canRedo = h => h.index < h.stack.length - 1

/**
 * Records the state after an edit and drops whatever could be redone. `typing: true` for the keys of the
 * user: if the last step was also typing and recent, it is replaced instead of added. A state with the same
 * text as the current one changes nothing.
 */
export function record(h, state, { typing = false, now = 0 } = {}) {
  if (state.text === current(h).text) return h
  const kept = h.stack.slice(0, h.index + 1)
  if (typing && h.typing && h.index > 0 && now - h.at < GAP_MS) {
    kept[kept.length - 1] = state
    return { ...h, stack: kept, at: now }
  }
  kept.push(state)
  const stack = kept.length > MAX_STEPS ? kept.slice(kept.length - MAX_STEPS) : kept
  return { stack, index: stack.length - 1, typing, at: now }
}

export const undo = h => (canUndo(h) ? { ...h, index: h.index - 1, typing: false } : h)
export const redo = h => (canRedo(h) ? { ...h, index: h.index + 1, typing: false } : h)
