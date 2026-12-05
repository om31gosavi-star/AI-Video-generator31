import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Sparkles,
  ImagePlus,
  Scissors,
  Cpu,
  HardDrive,
  Video,
  ArrowRight,
  FolderKanban,
  Activity,
} from 'lucide-react'
import { studioApi } from '../services/api'
import { useStudio } from '../hooks/useStudioContext'
import HardwareBanner from '../components/HardwareBanner'
import VideoCard from '../components/VideoCard'

export default function HomeDashboard() {
  const { hardware, models, projects, notify } = useStudio()
  const [recent, setRecent] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    studioApi
      .getHistory({ limit: 6 })
      .then((res) => setRecent(res.items || []))
      .catch((err) => notify('error', 'Failed to load recent videos', err.message))
      .finally(() => setLoading(false))
  }, [notify])

  const gpu = hardware?.gpu
  const vramPct =
    gpu?.available && gpu.vram_total_mb > 0
      ? Math.round((gpu.vram_used_mb / gpu.vram_total_mb) * 100)
      : 0

  const handleDelete = async (id) => {
    try {
      await studioApi.deleteGeneration(id)
      setRecent((prev) => prev.filter((item) => item.id !== id))
      notify('success', 'Generation deleted')
    } catch (err) {
      notify('error', 'Delete failed', err.message)
    }
  }

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-violet-500/25 bg-gradient-to-br from-[#121026] via-[#0c1222] to-[#081526] p-6 sm:p-8 shadow-2xl">
        <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-violet-600/20 blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-24 w-64 h-64 rounded-full bg-blue-600/20 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-200 text-xs font-medium">
              <Sparkles className="w-3.5 h-3.5 text-violet-400" />
              AI Video Generator • Local GPU Diffusion Suite
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight">
              Direct Cinema-Grade AI Video on Your Own Hardware
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Generate videos from text or reference images using open-weight models like{' '}
              <span className="text-white font-medium">Wan 2.2</span> and{' '}
              <span className="text-white font-medium">LTX-Video</span> via ComfyUI, enhance prompts locally, and cut final MP4 reels with FFmpeg.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/text-to-video" className="studio-btn-primary">
              <Sparkles className="w-4 h-4" />
              Text-to-Video
            </Link>
            <Link to="/image-to-video" className="studio-btn-secondary">
              <ImagePlus className="w-4 h-4" />
              Image-to-Video
            </Link>
          </div>
        </div>
      </section>

      <HardwareBanner />

      {/* Quick Action Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/text-to-video"
          className="studio-card p-5 hover:border-violet-500/50 transition-all group space-y-3"
        >
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-600/30 to-indigo-600/20 border border-violet-500/30 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-violet-300" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-white flex items-center justify-between">
              Text-to-Video Studio
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-violet-400 group-hover:translate-x-0.5 transition-all" />
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Craft prompts with local AI enhancement, pick 16:9 / 9:16 / 1:1, and render via ComfyUI.
            </p>
          </div>
        </Link>

        <Link
          to="/image-to-video"
          className="studio-card p-5 hover:border-blue-500/50 transition-all group space-y-3"
        >
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600/30 to-cyan-600/20 border border-blue-500/30 flex items-center justify-center">
            <ImagePlus className="w-5 h-5 text-blue-300" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-white flex items-center justify-between">
              Image-to-Video Animator
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all" />
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Upload JPG, PNG, or WEBP frames and animate them with camera pans, dollies, and motion cues.
            </p>
          </div>
        </Link>

        <Link
          to="/editor"
          className="studio-card p-5 hover:border-cyan-500/50 transition-all group space-y-3"
        >
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-600/30 to-emerald-600/20 border border-cyan-500/30 flex items-center justify-center">
            <Scissors className="w-5 h-5 text-cyan-300" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-white flex items-center justify-between">
              FFmpeg AI Video Editor
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all" />
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Trim clips, cut middle sections, add text overlays, fade transitions, and mix audio tracks.
            </p>
          </div>
        </Link>
      </section>

      {/* Telemetry & Stats Row */}
      <section className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="studio-card p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>NVIDIA GPU</span>
            <Cpu className="w-4 h-4 text-violet-400" />
          </div>
          <p className="text-sm font-semibold text-white truncate">
            {gpu?.available ? gpu.name : 'Not Detected'}
          </p>
          <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-500 to-cyan-400"
              style={{ width: `${Math.max(4, vramPct)}%` }}
            />
          </div>
          <p className="text-[11px] font-mono text-slate-400">
            {gpu?.available ? `${gpu.vram_free_gb} GB free / ${gpu.vram_total_gb} GB` : 'Requires CUDA GPU'}
          </p>
        </div>

        <div className="studio-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Recommended Model</span>
            <Activity className="w-4 h-4 text-blue-400" />
          </div>
          <p className="text-base font-bold font-display text-white">
            {hardware?.recommended_model_id || 'ltx-video-2b'}
          </p>
          <p className="text-[11px] text-slate-400">
            {models.length} open-weight models registered
          </p>
        </div>

        <div className="studio-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Projects</span>
            <FolderKanban className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-bold font-display text-white">{projects.length}</p>
          <Link to="/projects" className="text-[11px] text-violet-400 hover:underline inline-block">
            Manage projects →
          </Link>
        </div>

        <div className="studio-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Storage &amp; Memory</span>
            <HardDrive className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-base font-bold font-display text-white">
            {hardware?.disk_free_gb ?? '—'} GB Disk Free
          </p>
          <p className="text-[11px] text-slate-400">
            System RAM: {hardware?.ram_total_gb ?? '—'} GB
          </p>
        </div>
      </section>

      {/* Recent Generations */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-white">Recent Generations</h3>
          <Link to="/history" className="text-xs font-medium text-violet-400 hover:text-violet-300">
            View all history →
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="studio-card h-64 animate-pulse bg-slate-900/50" />
            ))}
          </div>
        ) : recent.length === 0 ? (
          <div className="studio-card p-10 text-center space-y-3">
            <Video className="w-10 h-10 text-slate-600 mx-auto" />
            <h4 className="text-sm font-semibold text-slate-200">No generated videos yet</h4>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Launch Text-to-Video or Image-to-Video with ComfyUI connected, or test the FFmpeg AI Video Editor with any local clip.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recent.map((item) => (
              <VideoCard key={item.id} item={item} onDelete={handleDelete} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
