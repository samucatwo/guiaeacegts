import { RefreshCw, Sparkles } from 'lucide-react'
import { formatVersionLabel } from '../data/appVersion'
import { ModalPortal } from './notes/ModalPortal'
import './notifications.css'

export function ForceUpdateModal({ update, onReload }) {
  if (!update) return null

  const formattedDate = formatDateTime(update.published_at)

  return (
    <ModalPortal>
      <div className="force-update-backdrop">
        <section
          className="force-update-modal"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="force-update-title"
        >
          <div className="force-update-head">
            <div className="force-update-icon">
              <Sparkles size={22} />
            </div>
            <div>
              <div className="force-update-meta">
                <span className="eyebrow">Nova atualização disponível</span>
                <span className="update-version-badge">
                  {formatVersionLabel(update.version)}
                </span>
              </div>
              <h2 id="force-update-title">Atualização do GUIA EACE</h2>
              {formattedDate && <span className="update-date">Publicado em {formattedDate}</span>}
            </div>
          </div>

          <div className="force-update-box">
            <strong>{update.title}</strong>
            <p>{update.message}</p>
          </div>

          <p className="force-update-note">
            Para aplicar as novidades e evitar inconsistências na versão em cache, é necessário
            recarregar a página agora.
          </p>

          <button type="button" className="force-update-btn" onClick={onReload}>
            <RefreshCw size={15} />
            <span>Atualizar e recarregar agora</span>
          </button>
        </section>
      </div>
    </ModalPortal>
  )
}

function formatDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
