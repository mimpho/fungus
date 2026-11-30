import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { SpeciesModal } from '../modals/SpeciesModal'
import { useDialogAboveObsModal } from './ObsModal'
import { useDialogFocus } from '../../hooks/useDialogFocus'
import { useScopedBackClose } from '../../hooks/useBackClose'

/**
 * The catalogue's modal of a species, opened over the corner's form without leaving the page
 * (the global ModalRenderer would navigate to /especies/…, and the form would be lost). It is drawn
 * in a portal above the form's dialog (z 200).
 * While it is open, Esc closes it and not the form.
 */
export function SpeciesPreview({ species, onClose }) {
  useDialogAboveObsModal()
  useScopedBackClose(true, onClose)
  const ref = useRef(null)
  useDialogFocus(ref)
  return createPortal(
    <div ref={ref} tabIndex={-1} className="relative z-[300] outline-none">
      <SpeciesModal species={species} onClose={onClose} />
    </div>,
    document.body,
  )
}
