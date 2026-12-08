import { useEffect } from 'react'
import { createPortal } from 'react-dom'

let openModalCount = 0

export function ModalPortal({ children, onEscape }) {
  useEffect(() => {
    openModalCount += 1
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      openModalCount = Math.max(0, openModalCount - 1)
      if (openModalCount === 0) {
        document.body.style.overflow = previousOverflow
      }
    }
  }, [])

  useEffect(() => {
    if (!onEscape) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onEscape()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onEscape])

  return createPortal(children, document.body)
}
