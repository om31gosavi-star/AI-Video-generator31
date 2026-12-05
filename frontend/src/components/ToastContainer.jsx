import React from 'react'
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react'
import { useStudio } from '../hooks/useStudioContext'

const ICONS = {
  success: { icon: CheckCircle2, cls: 'border-emerald-500/40 bg-emerald-950/80 text-emerald-200' },
  error: { icon: AlertCircle, cls: 'border-rose-500/40 bg-rose-950/85 text-rose-200' },
  warning: { icon: AlertTriangle, cls: 'border-amber-500/40 bg-amber-950/85 text-amber-200' },
  info: { icon: Info, cls: 'border-blue-500/40 bg-slate-900/90 text-blue-200' },
}

export default function ToastContainer() {
  const { toasts, dismissToast } = useStudio()
  if (!toasts.length) return null

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-md w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((t) => {
        const cfg = ICONS[t.type] || ICONS.info
        const Icon = cfg.icon
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border backdrop-blur-xl shadow-2xl ${cfg.cls}`}
          >
            <Icon className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.message && <p className="text-xs opacity-85 mt-0.5 break-words">{t.message}</p>}
            </div>
            <button
              onClick={() => dismissToast(t.id)}
              className="p-1 rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
