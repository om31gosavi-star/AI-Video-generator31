import React from 'react'
import { Download, Scissors, Trash2, Clock, Film, AlertCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export default function VideoCard({ item, onDelete }) {
  const navigate = useNavigate()
  const isCompleted = item.status === 'completed' && item.output_url
  const isFailed = item.status === 'failed'

  return (
    <div className="studio-card overflow-hidden flex flex-col group hover:border-violet-500/40 transition-all">
      <div className="relative aspect-video bg-[#060810] border-b border-slate-800/80 flex items-center justify-center overflow-hidden">
        {isCompleted ? (
          <video
            src={item.output_url}
            controls
            preload="metadata"
            className="w-full h-full object-cover"
          />
        ) : isFailed ? (
          <div className="p-4 text-center space-y-1.5">
            <AlertCircle className="w-7 h-7 text-rose-400 mx-auto" />
            <p className="text-xs font-medium text-rose-300">Generation Failed</p>
            <p className="text-[11px] text-slate-400 line-clamp-2">{item.error_message}</p>
          </div>
        ) : (
          <div className="p-4 text-center space-y-1.5">
            <Film className="w-7 h-7 text-violet-400 mx-auto animate-pulse" />
            <p className="text-xs text-slate-300 capitalize">{item.status} ({item.progress}%)</p>
          </div>
        )}
        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-black/70 backdrop-blur-md border border-white/10 text-slate-200">
          {item.mode}
        </span>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <p className="text-sm text-slate-100 font-medium line-clamp-2" title={item.prompt}>
            {item.prompt}
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] text-slate-400 font-mono">
            <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-violet-300">
              {item.model}
            </span>
            <span>{item.resolution}</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {item.duration}s
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-800/70">
          <div className="flex items-center gap-1.5">
            {isCompleted && (
              <>
                <a
                  href={item.download_url}
                  download
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-violet-600/20 hover:bg-violet-600/35 text-violet-200 border border-violet-500/30 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  MP4
                </a>
                <button
                  onClick={() => navigate(`/editor?file=${encodeURIComponent(item.output_file)}`)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  Edit
                </button>
              </>
            )}
          </div>
          {onDelete && (
            <button
              onClick={() => onDelete(item.id)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition-colors"
              title="Delete entry"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
