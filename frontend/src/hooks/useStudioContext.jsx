import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { studioApi } from '../services/api'

const StudioContext = createContext(null)

export function StudioProvider({ children }) {
  const [health, setHealth] = useState(null)
  const [hardware, setHardware] = useState(null)
  const [models, setModels] = useState([])
  const [projects, setProjects] = useState([])
  const [profile, setProfile] = useState(null)
  const [settings, setSettings] = useState({})
  const [loadingSystem, setLoadingSystem] = useState(true)
  const [toasts, setToasts] = useState([])

  const notify = useCallback((type, title, message = '') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    setToasts((prev) => [...prev, { id, type, title, message }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 6000)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const refreshSystem = useCallback(async () => {
    setLoadingSystem(true)
    try {
      const [hRes, hwRes, mRes, pRes, profRes, sRes] = await Promise.allSettled([
        studioApi.getHealth(),
        studioApi.getHardware(),
        studioApi.getModels(),
        studioApi.getProjects(),
        studioApi.getProfile(),
        studioApi.getSettings(),
      ])

      if (hRes.status === 'fulfilled') setHealth(hRes.value)
      if (hwRes.status === 'fulfilled') setHardware(hwRes.value)
      if (mRes.status === 'fulfilled') setModels(mRes.value.models || [])
      if (pRes.status === 'fulfilled') setProjects(pRes.value.projects || [])
      if (profRes.status === 'fulfilled') setProfile(profRes.value)
      if (sRes.status === 'fulfilled') setSettings(sRes.value.settings || {})
    } finally {
      setLoadingSystem(false)
    }
  }, [])

  useEffect(() => {
    refreshSystem()
  }, [refreshSystem])

  return (
    <StudioContext.Provider
      value={{
        health,
        hardware,
        models,
        projects,
        profile,
        settings,
        loadingSystem,
        refreshSystem,
        toasts,
        notify,
        dismissToast,
      }}
    >
      {children}
    </StudioContext.Provider>
  )
}

export function useStudio() {
  const ctx = useContext(StudioContext)
  if (!ctx) throw new Error('useStudio must be used within StudioProvider')
  return ctx
}
