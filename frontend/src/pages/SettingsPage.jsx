import React, { useEffect, useState } from 'react'
import { Settings as SettingsIcon, Save, RefreshCw } from 'lucide-react'
import { studioApi } from '../services/api'
import { useStudio } from '../hooks/useStudioContext'

export default function SettingsPage() {
  const { settings, models, refreshSystem, notify } = useStudio()
  const [form, setForm] = useState({
    comfyui_url: 'http://127.0.0.1:8188',
    comfyui_models_dir: '',
    default_model: 'ltx-video-2b',
    prompt_enhancer_mode: 'local_cinematic',
    ollama_url: 'http://127.0.0.1:11434',
    ollama_model: 'llama3.2',
    default_aspect_ratio: '16:9',
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (settings && Object.keys(settings).length > 0) {
      setForm((prev) => ({ ...prev, ...settings }))
    }
  }, [settings])

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await studioApi.updateSettings(form)
      await refreshSystem()
      notify('success', 'Studio settings saved')
    } catch (err) {
      notify('error', 'Failed to save settings', err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
          <SettingsIcon className="w-6 h-6 text-violet-400" />
          Studio Settings
        </h2>
        <p className="text-sm text-slate-400 mt-0.5">
          Configure local ComfyUI endpoint, model paths, and free prompt enhancement defaults.
        </p>
      </div>

      <form onSubmit={handleSave} className="studio-card p-6 space-y-5">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            ComfyUI Server URL
          </label>
          <input
            type="url"
            value={form.comfyui_url}
            onChange={(e) => setForm({ ...form, comfyui_url: e.target.value })}
            className="studio-input font-mono text-xs"
            placeholder="http://127.0.0.1:8188"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Local ComfyUI Models Directory (Optional fallback scan)
          </label>
          <input
            type="text"
            value={form.comfyui_models_dir}
            onChange={(e) => setForm({ ...form, comfyui_models_dir: e.target.value })}
            className="studio-input font-mono text-xs"
            placeholder="e.g. C:\ComfyUI\models"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Default Model
            </label>
            <select
              value={form.default_model}
              onChange={(e) => setForm({ ...form, default_model: e.target.value })}
              className="studio-input"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Default Aspect Ratio
            </label>
            <select
              value={form.default_aspect_ratio}
              onChange={(e) => setForm({ ...form, default_aspect_ratio: e.target.value })}
              className="studio-input"
            >
              <option value="16:9">16:9 (Landscape)</option>
              <option value="9:16">9:16 (Vertical Reels)</option>
              <option value="1:1">1:1 (Square)</option>
            </select>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Prompt Enhancement Engine (₹0 Local Mode)
            </label>
            <select
              value={form.prompt_enhancer_mode}
              onChange={(e) => setForm({ ...form, prompt_enhancer_mode: e.target.value })}
              className="studio-input"
            >
              <option value="local_cinematic">Local Cinematic Rule Engine (Zero Dependencies)</option>
              <option value="ollama">Local Ollama LLM (Auto-fallback to Local Engine if offline)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400">Ollama URL</label>
              <input
                type="text"
                value={form.ollama_url}
                onChange={(e) => setForm({ ...form, ollama_url: e.target.value })}
                className="studio-input font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400">Ollama Model</label>
              <input
                type="text"
                value={form.ollama_model}
                onChange={(e) => setForm({ ...form, ollama_model: e.target.value })}
                className="studio-input font-mono text-xs"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button type="submit" disabled={saving} className="studio-btn-primary text-xs">
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
          <button type="button" onClick={refreshSystem} className="studio-btn-secondary text-xs">
            <RefreshCw className="w-4 h-4" />
            Test ComfyUI Connection
          </button>
        </div>
      </form>
    </div>
  )
}
