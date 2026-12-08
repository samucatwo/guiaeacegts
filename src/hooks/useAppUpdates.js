import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  APP_VERSION,
  cleanReloadQueryParam,
  loadAppliedUpdateId,
  loadReadUpdateIds,
  normalizeVersion,
  saveAppliedUpdateId,
  saveReadUpdateIds,
  triggerForceReload,
} from '../data/appVersion'
import { getSupabaseClient } from '../lib/supabaseClient'

const POLL_INTERVAL_MS = 120000

export function useAppUpdates() {
  const [updates, setUpdates] = useState([])
  const [readIds, setReadIds] = useState(loadReadUpdateIds)
  const [appliedUpdateId, setAppliedUpdateId] = useState(loadAppliedUpdateId)
  const [isChecking, setIsChecking] = useState(false)
  const [hasError, setHasError] = useState(false)

  const fetchUpdates = useCallback(async ({ showSpinner = false } = {}) => {
    if (showSpinner) setIsChecking(true)
    try {
      const supabase = getSupabaseClient()
      const { data, error } = await supabase
        .from('app_updates')
        .select('id, version, title, message, force_reload, published_at')
        .order('published_at', { ascending: false })
        .limit(30)

      if (error) throw error

      const list = Array.isArray(data) ? data : []
      setUpdates(list)
      setHasError(false)

      // Se a versão mais recente publicada bate com a build atual e o navegador
      // ainda não marcou nenhum update como aplicado, registra silenciosamente
      // para evitar reload redundante na 1.0.0 inicial, mantendo o aviso no sininho.
      const latest = list[0]
      if (
        latest &&
        normalizeVersion(latest.version) === normalizeVersion(APP_VERSION) &&
        !loadAppliedUpdateId()
      ) {
        saveAppliedUpdateId(latest.id)
        setAppliedUpdateId(String(latest.id))
      }
    } catch {
      setHasError(true)
    } finally {
      if (showSpinner) setIsChecking(false)
    }
  }, [])

  useEffect(() => {
    cleanReloadQueryParam()

    let active = true
    let channel = null
    let supabaseClient = null

    async function initUpdatesListener() {
      if (!active) return
      await fetchUpdates()

      try {
        supabaseClient = getSupabaseClient()
        channel = supabaseClient
          .channel('app-updates-feed')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'app_updates' },
            () => {
              if (active) fetchUpdates()
            }
          )
          .subscribe()
      } catch {
        // Supabase não configurado — segue silenciosamente
      }
    }

    initUpdatesListener()

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchUpdates()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    const intervalId = window.setInterval(() => {
      fetchUpdates()
    }, POLL_INTERVAL_MS)

    return () => {
      active = false
      document.removeEventListener('visibilitychange', handleVisibility)
      window.clearInterval(intervalId)
      if (supabaseClient && channel) {
        supabaseClient.removeChannel(channel)
      }
    }
  }, [fetchUpdates])

  const latestUpdate = updates[0] ?? null

  const unreadCount = useMemo(() => {
    const readSet = new Set(readIds.map(String))
    return updates.filter((item) => !readSet.has(String(item.id))).length
  }, [updates, readIds])

  const pendingForceUpdate = useMemo(() => {
    if (!latestUpdate || !latestUpdate.force_reload) return null
    if (String(latestUpdate.id) === String(appliedUpdateId)) return null
    if (normalizeVersion(latestUpdate.version) === normalizeVersion(APP_VERSION)) {
      return null
    }
    return latestUpdate
  }, [latestUpdate, appliedUpdateId])

  const markOneRead = useCallback((id) => {
    setReadIds((prev) => {
      const key = String(id)
      if (prev.includes(key)) return prev
      const next = [...prev, key]
      saveReadUpdateIds(next)
      return next
    })
  }, [])

  const markAllRead = useCallback(() => {
    const allIds = updates.map((item) => String(item.id))
    setReadIds((prev) => {
      const merged = Array.from(new Set([...prev, ...allIds]))
      saveReadUpdateIds(merged)
      return merged
    })
  }, [updates])

  const checkNow = useCallback(() => {
    return fetchUpdates({ showSpinner: true })
  }, [fetchUpdates])

  const applyForceUpdate = useCallback(() => {
    if (!pendingForceUpdate) return
    const id = String(pendingForceUpdate.id)
    saveAppliedUpdateId(id)
    setAppliedUpdateId(id)

    setReadIds((prev) => {
      const merged = prev.includes(id) ? prev : [...prev, id]
      saveReadUpdateIds(merged)
      return merged
    })

    triggerForceReload(pendingForceUpdate.version)
  }, [pendingForceUpdate])

  return {
    updates,
    latestUpdate,
    readIds,
    unreadCount,
    pendingForceUpdate,
    isChecking,
    hasError,
    checkNow,
    markOneRead,
    markAllRead,
    applyForceUpdate,
  }
}
