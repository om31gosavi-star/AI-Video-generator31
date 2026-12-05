import React from 'react'
import { AlertTriangle, Cpu, ServerOff, CheckCircle2, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useStudio } from '../hooks/useStudioContext'

export default function HardwareBanner({ compact = false }) {
  const { health, hardware, refreshSystem, loadingSystem } = useStudio()

  const gpu = hardware?.gpu
  const comfyOnline = health?.comfyui?.online

  if (!health && !hardware) return null

  return (
    <div className="space-y-3">
      {!comfyOnline && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl border border-amber-500/35 bg-amber-950/25 text-amber-100">
          <div className="flex items-start gap-3">
            <ServerOff className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">ComfyUI AI Engine Offline</p>
              <p className="text-xs text-amber-200/80 mt-0.5">
                Start ComfyUI locally at <code className="font-mono bg-black/40 px-1.5 py-0.5 rounded">{health?.comfyui?.url || 'http://127.0.0.1:8188'}</code> to run video generation. Prompt Enhancement, Video Editor, Projects &amp; Model Library remain fully operational.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/models"
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 transition-colors"
            >
              Setup Guide
            </Link>
            <button
              onClick={refreshSystem}
              className="p-1.5 rounded-lg bg-black/30 hover:bg-black/50 border border-amber-400/20"
              title="Re-check connection"
            >
              <RefreshCw className={`w-4 h-4 ${loadingSystem ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      )}

      {!compact && gpu && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-slate-800 bg-[#0b0f1b]/80 text-xs">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-4 h-4 text-violet-400" />
            <span className="font-medium text-slate-200">
              {gpu.available ? gpu.name : 'No NVIDIA GPU detected'}
            </span>
            {gpu.available && (
              <span className="px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30 font-mono">
                {gpu.vram_free_gb} / {gpu.vram_total_gb} GB VRAM Free
              </span>
            )}
            {gpu.available && gpu.vram_total_gb <= 6.5 && (
              <span className="inline-flex items-center gap-1 text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5" />
                6GB Low-VRAM mode recommended (LTX-Video 2B / Wan 2.2 5B GGUF + --lowvram)
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className={`w-3.5 h-3.5 ${health?.ffmpeg?.available ? 'text-emerald-400' : 'text-rose-400'}`} />
              FFmpeg {health?.ffmpeg?.available ? 'Ready' : 'Missing'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${comfyOnline ? 'bg-emerald-400' : 'bg-rose-400'}`} />
              ComfyUI {comfyOnline ? 'Connected' : 'Offline'}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
