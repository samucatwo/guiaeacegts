import { useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck, Clock, RefreshCw, Sparkles, X } from 'lucide-react'
import { APP_VERSION, formatVersionLabel } from '../data/appVersion'
import './notifications.css'

export function NotificationsMenu({ updatesState }) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef(null)

  const {
    updates = [],
    readIds = [],
    unreadCount = 0,
    isChecking = false,
    hasError = false,
    checkNow,
    markOneRead,
    markAllRead,
  } = updatesState || {}

  useEffect(() => {
    if (!isOpen) return undefined

    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const readSet = new Set(readIds.map(String))

  return (
    <div className="notifications-wrap" ref={containerRef}>
      <button
        type="button"
        className={`notifications-trigger ${isOpen ? 'is-open' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={
          unreadCount > 0
            ? `Notificações (${unreadCount} não lida${unreadCount > 1 ? 's' : ''})`
            : 'Notificações'
        }
        title="Notificações e Updates"
      >
        <Bell size={17} />
        {unreadCount > 0 && (
          <span className="notifications-badge">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section className="notifications-popover" aria-label="Central de notificações">
          <div className="notifications-pop-header">
            <div className="notifications-pop-title">
              <Bell size={16} />
              <strong>Notificações</strong>
            </div>

            <div className="notifications-pop-actions">
              {unreadCount > 0 && (
                <button
                  type="button"
                  className="notifications-mark-btn"
                  onClick={markAllRead}
                  title="Marcar todas como lidas"
                >
                  <CheckCheck size={13} />
                  <span>Marcar lidas</span>
                </button>
              )}
              <button
                type="button"
                className="notifications-close-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Fechar notificações"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          <div className="notifications-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected="true"
              className="notifications-tab is-active"
            >
              <Sparkles size={13} />
              <span>Updates</span>
              <span className="notifications-tab-count">{updates.length}</span>
            </button>
          </div>

          <div className="notifications-list">
            {updates.length === 0 ? (
              <div className="notifications-empty">
                <Sparkles size={22} />
                <span>
                  {hasError
                    ? 'Não foi possível carregar os updates. Verifique se a tabela app_updates foi criada no Supabase.'
                    : 'Nenhuma atualização publicada até o momento.'}
                </span>
              </div>
            ) : (
              updates.map((item) => {
                const isUnread = !readSet.has(String(item.id))
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`update-item ${isUnread ? 'is-unread' : ''}`}
                    onClick={() => markOneRead?.(item.id)}
                  >
                    <div className="update-item-top">
                      <div className="update-item-badges">
                        <span className="update-version-badge">
                          {formatVersionLabel(item.version)}
                        </span>
                        {isUnread && <span className="update-new-pill">Novo</span>}
                        {item.force_reload && (
                          <span className="update-force-pill">Reload obrigatório</span>
                        )}
                      </div>
                      <span className="update-date">
                        <Clock size={11} />
                        {formatUpdateDate(item.published_at)}
                      </span>
                    </div>
                    <strong className="update-title">{item.title}</strong>
                    <p className="update-message">{item.message}</p>
                  </button>
                )
              })
            )}
          </div>

          <div className="notifications-pop-footer">
            <span>Versão instalada: {formatVersionLabel(APP_VERSION)}</span>
            <button
              type="button"
              className="notifications-check-btn"
              onClick={checkNow}
              disabled={isChecking}
            >
              <RefreshCw size={12} className={isChecking ? 'notifications-spin' : ''} />
              <span>{isChecking ? 'Verificando...' : 'Verificar'}</span>
            </button>
          </div>
        </section>
      )}
    </div>
  )
}

function formatUpdateDate(value) {
  if (!value) return 'Agora'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Data indisponível'
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
