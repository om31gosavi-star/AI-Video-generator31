import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FolderKanban, Plus, Trash2, Sparkles, Search, Calendar } from 'lucide-react'
import { studioApi } from '../services/api'
import { useStudio } from '../hooks/useStudioContext'

export default function ProjectsPage() {
  const navigate = useNavigate()
  const { projects, models, refreshSystem, notify } = useStudio()
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [prompt, setPrompt] = useState('')
  const [mode, setMode] = useState('text-to-video')
  const [model, setModel] = useState('ltx-video-2b')
  const [saving, setSaving] = useState(false)

  const filtered = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.prompt || '').toLowerCase().includes(search.toLowerCase())
  )

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    try {
      await studioApi.createProject({
        name: name.trim(),
        description: description.trim(),
        prompt: prompt.trim(),
        generation_mode: mode,
        model,
      })
      setName('')
      setDescription('')
      setPrompt('')
      setShowCreate(false)
      await refreshSystem()
      notify('success', 'Project created')
    } catch (err) {
      notify('error', 'Failed to create project', err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    try {
      await studioApi.deleteProject(id)
      await refreshSystem()
      notify('success', 'Project deleted')
    } catch (err) {
      notify('error', 'Delete failed', err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <FolderKanban className="w-6 h-6 text-indigo-400" />
            My Projects
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Organize video scenes, prompts, and model configurations into reusable projects.
          </p>
        </div>
        <button onClick={() => setShowCreate((v) => !v)} className="studio-btn-primary text-xs">
          <Plus className="w-4 h-4" />
          New Project
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="studio-card p-5 space-y-4 border-violet-500/35">
          <h3 className="font-display font-semibold text-white">Create Studio Project</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Project Name (e.g. Cyberpunk Short Film)"
              className="studio-input"
            />
            <select value={mode} onChange={(e) => setMode(e.target.value)} className="studio-input">
              <option value="text-to-video">Text-to-Video</option>
              <option value="image-to-video">Image-to-Video</option>
            </select>
            <select value={model} onChange={(e) => setModel(e.target.value)} className="studio-input">
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description..."
            className="studio-input"
          />
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Default scene prompt..."
            className="studio-input"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="studio-btn-secondary text-xs">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="studio-btn-primary text-xs">
              {saving ? 'Saving...' : 'Create Project'}
            </button>
          </div>
        </form>
      )}

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search projects..."
          className="studio-input pl-10"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="studio-card p-10 text-center space-y-2">
          <FolderKanban className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="text-sm font-semibold text-slate-200">No projects found</p>
          <p className="text-xs text-slate-500">Create a project to keep prompts and video takes organized.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <div key={p.id} className="studio-card p-5 flex flex-col justify-between gap-4 hover:border-indigo-500/40 transition-all">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display font-semibold text-white">{p.name}</h3>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                    {p.generation_mode}
                  </span>
                </div>
                {p.description && <p className="text-xs text-slate-400">{p.description}</p>}
                {p.prompt && (
                  <p className="text-xs text-slate-300 bg-[#070911] border border-slate-800/80 rounded-xl p-2.5 line-clamp-3">
                    {p.prompt}
                  </p>
                )}
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-800/70">
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                  <span>{p.model}</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(p.created_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() =>
                      navigate(p.generation_mode === 'image-to-video' ? '/image-to-video' : '/text-to-video', {
                        state: { prompt: p.prompt },
                      })
                    }
                    className="studio-btn-secondary text-xs py-1.5 flex-1"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                    Open in Studio
                  </button>
                  <button
                    onClick={() => handleDelete(p.id)}
                    className="p-2 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-950/40"
                    title="Delete project"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
