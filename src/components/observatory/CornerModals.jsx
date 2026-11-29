import { useEffect, useRef } from 'react'
import { useApp } from '../../contexts/AppContext'
import { buildChanges, buildCreate, formFromSaved } from '../../lib/savedPoints'
import { DEFAULT_KIND } from '../../lib/cornerKinds'
import { RemoveConfirm, SavePointForm } from './SavedPointParts'
import { ObsModal } from './ObsModal'
import { CornerPhotos } from './CornerPhotos'
import { CornerView } from './CornerView'

const EMPTY = { name: '', notes: '', kind: DEFAULT_KIND, species_ids: [] }

/**
 * The dialogs of a corner: `mode` is 'create' (the point is not saved), 'view', 'edit' or 'remove'
 * (it is), anything else shows nothing. The last three are one window whose content changes. The
 * caller owns `mode` so that any button can open them (the zone's header, the map's point panel)
 * and says where each way out goes: `onClose` (×, Esc, outside, «keep it»), `onSaved` (a form that
 * saved) and `onRemoved`; the last two are `onClose` when not given. With `setMode` the edit dialog
 * offers «Eliminar rincón» (it switches to 'remove') and the view «Editar».
 * `intro`: a line over the form of a new corner. `view`: what 'view' needs ({ toponym, onOpenList }).
 */
export function CornerModals({ mode, setMode, onClose, onSaved = onClose, onRemoved = onClose, point, saved, suggestedName, intro = null, view = null }) {
  const { t } = useApp()
  const existing = saved.find(point)
  const bodyRef = useRef(null)
  const cameFrom = useRef(mode)

  // Back from the form or from the confirmation, the focus returns to the button that led there
  useEffect(() => {
    const from = cameFrom.current
    cameFrom.current = mode
    const id = from === 'edit' && mode === 'view' ? 'edit' : from === 'remove' && mode === 'edit' ? 'remove' : null
    if (id) bodyRef.current?.querySelector(`[data-focus="${id}"]`)?.focus()
  }, [mode])

  async function create(form) {
    await saved.add(buildCreate(point, form))
    onSaved()
  }

  async function edit(form) {
    const changes = buildChanges(existing, form)
    if (Object.keys(changes).length) await saved.update(existing.id, changes)
    onSaved()
  }

  async function remove() {
    await saved.remove(existing.id)
    onRemoved()
  }

  if (mode === 'create' && !existing) {
    return (
      <ObsModal title={t.obsSaveZoneTitle} onClose={onClose} size="lg" titleNowrap>
        <SavePointForm
          key="new"
          intro={intro}
          photos={(
            <div>
              <span className="block text-xs font-medium text-cream/70 mb-2">{t.obsPhotos}</span>
              <p className="text-xs text-cream/60">{t.obsPhotoAfterSave}</p>
            </div>
          )}
          initial={EMPTY}
          suggestedName={suggestedName}
          submitLabel={t.obsSaveSubmit}
          onSubmit={create}
        />
      </ObsModal>
    )
  }
  if (!existing || !['view', 'edit', 'remove'].includes(mode)) return null
  const title = mode === 'view' ? t.obsCornerCardTitle : mode === 'edit' ? t.obsSavedEditTitle : t.obsSavedRemove
  // With a view behind it the confirmation keeps the window's width, so it does not jump
  return (
    <ObsModal key="corner" title={title} onClose={onClose} size={mode === 'remove' && !view ? 'md' : 'lg'} titleNowrap contentKey={mode}>
      <div ref={bodyRef}>
        {mode === 'view' && (
          <CornerView corner={existing} saved={saved} toponym={view?.toponym} onOpenList={view?.onOpenList} onEdit={() => setMode('edit')} />
        )}
        {mode === 'edit' && (
          <SavePointForm
            key={`edit-${existing.id}`}
            // Photos act at once (upload, tag, delete), not with «Guardar cambios»: a section of the form between the species and the notes
            photos={<CornerPhotos variant="form" key={`photos-${existing.id}`} corner={existing} onChanged={() => saved.refresh(existing.id)} />}
            initial={formFromSaved(existing)}
            cornerSpecies={existing.species_ids}
            suggestedName={suggestedName}
            // Back from the confirmation the focus is for «Eliminar rincón», not for the name
            focusName={cameFrom.current !== 'remove'}
            submitLabel={t.obsSavedUpdate}
            onRemove={setMode ? () => setMode('remove') : null}
            onSubmit={edit}
          />
        )}
        {mode === 'remove' && <RemoveConfirm name={existing.name} onConfirm={remove} onCancel={onClose} />}
      </div>
    </ObsModal>
  )
}
