import { i18n } from '../../data/i18n'
import { ForestMessage, MESSAGE_BUTTON, MESSAGE_PRIMARY } from './ForestMessage'

/** The language chosen in the app, read from storage: this screen may show when the app's state is gone */
function savedLang() {
  try { return JSON.parse(localStorage.getItem('fungus_v3'))?.lang } catch { return null }
}

/** Something failed while drawing a page. Both ways out load the app again, so nothing broken is kept. */
export function ErrorScreen() {
  const t = i18n[savedLang()] ?? i18n.es
  return (
    <ForestMessage scene="forest-fallen" title={t.errorTitle} text={t.errorText}>
      <button type="button" onClick={() => window.location.reload()} className={MESSAGE_PRIMARY}>{t.errorReload}</button>
      <a href="/" className={`${MESSAGE_BUTTON} btn-secondary`}>{t.goHome}</a>
    </ForestMessage>
  )
}
