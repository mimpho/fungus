import { Link } from 'react-router-dom'
import { useApp } from '../contexts/AppContext'
import { ForestMessage, MESSAGE_PRIMARY } from '../components/errors/ForestMessage'

export default function NotFound() {
  const { t } = useApp()
  return (
    <ForestMessage scene="forest-empty" title={t.notFoundTitle} text={t.notFoundText}>
      <Link to="/" className={MESSAGE_PRIMARY}>{t.goHome}</Link>
    </ForestMessage>
  )
}
