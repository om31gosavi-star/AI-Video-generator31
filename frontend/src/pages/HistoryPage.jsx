import React, { useCallback, useEffect, useState } from 'react'
import { History, RefreshCw, Video } from 'lucide-react'
import { studioApi } from '../services/api'
import { useStudio } from '../hooks/useStudioContext'
import VideoCard from '../components/VideoCard'

export default function HistoryPage() {
  const { notify } = useStudio()
  const [items, setItems] = useState([])
  const [modeFilter, setModeFilter] = useState('')
  const [loading, setLoading] = useState(true)

  const loadHistory = useCallback(async () => {
    setLoading(true)
    try {
      const res = await studioApi.getHistory({ mode: modeFilter || undefined, limit: 100 })
      setItems(res.items || [])
    } catch (err) {
      notify('error', 'Failed to load history', err.message)
    } finally {
      setLoading(false)
    }
  }, [modeFilter, notify])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const handleDelete = async (id) => {
    try {
      await studioApi.deleteGeneration(id)
      setItems((prev) => prev.filter((x) => x.id !== id))
      notify('success', 'Entry removed from history')
    } catch (err) {
      notify('error', 'Delete failed', err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <History className="w-6 h-6 text-violet-400" />
            Generation History
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            All real video generation jobs recorded in SQLite.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="studio-input w-auto text-xs py-2"
          >
            <option value="">All Modes</option>
            <option value="text-to-video">Text-to-Video</option>
            <option value="image-to-video">Image-to-Video</option>
          </select>
          <button onClick={loadHistory} className="studio-btn-secondary text-xs py-2">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="studio-card h-64 animate-pulse bg-slate-900/50" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="studio-card p-12 text-center space-y-2">
          <Video className="w-10 h-10 text-slate-600 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-200">No generation history yet</h3>
          <p className="text-xs text-slate-500">
            Completed and failed generation jobs from ComfyUI will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <VideoCard key={item.id} item={item} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  )
}
