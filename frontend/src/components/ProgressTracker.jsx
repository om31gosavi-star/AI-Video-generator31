import React from 'react'
import { AlertCircle, CheckCircle2, Loader2, Download, Scissors } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export default function ProgressTracker({ job, error }) {
  const navigate = useNavigate()

  if (error) {
    return (
      <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-950/30 text-rose-100 space-y-2">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold">Generation Failed — Real Engine Error</p>
            <p className="text-xs text-rose-200/90 mt-1 leading-relaxed">{error}</p>
          </div>
        </div>
      </div>
    )
  }

  if (!job) return null

  const isFailed = job.status === 'failed'
  const isDone = job.status === 'completed'
  const isActive = !isFailed && !isDone

  return (
    <div className="studio-card p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {isActive && <Loader2 className="w-5 h-5 text-violet-400 animate-spin" />}
          {isDone && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
          {isFailed && <AlertCircle className="w-5 h-5 text-rose-400" />}
          <div>
            <p className="text-sm font-semibold text-white capitalize">
              Status: {job.status}
            </p>
            <p className="text-xs text-slate-400">{job.status_message || 'Waiting...'}</p>
          </div>
        </div>
        <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
          {job.progress}%
        </span>
      </div>

      <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
        <div
          className={`h-full transition-all duration-300 ${
            isFailed
              ? 'bg-rose-500'
              : isDone
              ? 'bg-emerald-500'
              : 'bg-gradient-to-r from-violet-500 via-indigo-500 to-cyan-400'
          }`}
          style={{ width: `${Math.max(2, job.progress || 0)}%` }}
        />
      </div>

      {isFailed && job.error_message && (
        <p className="text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-lg p-3">
          {job.error_message}
        </p>
      )}

      {isDone && job.output_url && (
        <div className="space-y-3 pt-1">
          <video
            src={job.output_url}
            controls
            autoPlay
            loop
            className="w-full rounded-xl border border-slate-800 bg-black max-h-[420px]"
          />
          <div className="flex flex-wrap items-center gap-2.5">
            <a href={job.download_url} download className="studio-btn-primary text-xs">
              <Download className="w-4 h-4" />
              Download MP4
            </a>
            <button
              onClick={() => navigate(`/editor?file=${encodeURIComponent(job.output_file)}`)}
              className="studio-btn-secondary text-xs"
            >
              <Scissors className="w-4 h-4" />
              Open in AI Video Editor
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
