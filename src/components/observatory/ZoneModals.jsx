import { useApp } from '../../contexts/AppContext'
import { CornerModals } from './CornerModals'

/**
 * The dialogs of the public point of interest at a spot (view, and for an administrator edit and remove), shared by the map's point card
 * and the observed zone's card. `mode` / `setMode`: 'idle' | 'view' | 'edit' | 'remove', owned by the card. `corner`: the user's own corner at the
 * spot, if any (the view then offers «Ver mi rincón»); `openCorner()` shows it, `startCreate()` opens the form to save the spot as a corner.
 * An administrator who unpublishes the zone from here lands on the corner it became.
 */
export function ZoneModals({ zone, mode, setMode, corner, point, saved, toponym, forest = null, forestLoading = false, onObserve, onOpenList, openCorner, startCreate }) {
  const { t, user } = useApp()
  if (!zone || mode === 'idle') return null
  const isAdmin = user?.role === 'admin'
  return (
    <CornerModals
      zone={zone}
      mode={mode}
      setMode={isAdmin ? setMode : null}
      onClose={() => setMode(m => (m === 'remove' ? 'edit' : m === 'edit' ? 'view' : 'idle'))}
      onSaved={row => {
        if (row && row.is_public === false) { setMode('idle'); openCorner() } // unpublished: it is now a corner of his
        else setMode(m => (m === 'edit' ? 'view' : 'idle'))
      }}
      onRemoved={() => setMode('idle')}
      view={{
        toponym,
        forest,
        forestLoading,
        onObserve: () => { setMode('idle'); onObserve() },
        // «Ver mis rincones» only when the user has some (a zone's dialog has none of its own to list)
        onOpenList: onOpenList && saved.points.length > 0 ? (label => { setMode('idle'); onOpenList(label) }) : undefined,
        cta: corner
          ? { ground: true, title: t.obsZoneMine, onClick: () => { setMode('idle'); openCorner() } }
          : isAdmin ? null : { ground: true, title: t.obsSaveZoneButton, onClick: () => { setMode('idle'); startCreate() } },
      }}
      point={point}
      saved={saved}
    />
  )
}
