import React, { useState } from 'react'
import { Cpu, CheckCircle2, AlertTriangle, ExternalLink, Terminal, ChevronDown, ChevronUp } from 'lucide-react'
import { useStudio } from '../hooks/useStudioContext'
import HardwareBanner from '../components/HardwareBanner'

export default function ModelLibraryPage() {
  const { models, hardware, refreshSystem, loadingSystem } = useStudio()
  const [expandedId, setExpandedId] = useState('ltx-video-2b')

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <Cpu className="w-6 h-6 text-violet-400" />
            AI Model Library &amp; Hardware Advisor
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Open-weight video diffusion models evaluated against your live GPU VRAM. No checkpoints are auto-downloaded without your action.
          </p>
        </div>
        <button onClick={refreshSystem} className="studio-btn-secondary text-xs">
          {loadingSystem ? 'Scanning...' : 'Re-scan Hardware & ComfyUI'}
        </button>
      </div>

      <HardwareBanner />

      {hardware?.recommended_model_id && (
        <div className="studio-card p-4 border-violet-500/30 bg-violet-950/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-semibold text-violet-200">Hardware Recommendation: </span>
            <span className="text-slate-200">
              Based on {hardware.gpu?.name} ({hardware.gpu?.vram_total_gb} GB VRAM), start with{' '}
              <code className="font-mono text-violet-300">{hardware.recommended_model_id}</code> using ComfyUI flags{' '}
              <code className="font-mono bg-black/40 px-1.5 py-0.5 rounded">{hardware.recommended_launch_flags}</code>.
            </span>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {models.map((m) => {
          const isExpanded = expandedId === m.id
          const compat = m.compatibility || {}
          const avail = m.availability || {}

          return (
            <div key={m.id} className="studio-card p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg font-bold text-white">{m.name}</h3>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-slate-800 text-slate-300">
                      {m.family}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        compat.status === 'optimal'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : compat.status === 'tight_with_offload'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                      }`}
                    >
                      {compat.badge}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                        avail.installed
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      {avail.installed
                        ? 'Installed & Ready'
                        : avail.availability_status === 'comfyui_offline'
                        ? 'ComfyUI Offline'
                        : 'Weights Not Installed'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">{m.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={m.huggingface_url}
                    target="_blank"
                    rel="noreferrer"
                    className="studio-btn-secondary text-xs py-2"
                  >
                    Hugging Face
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    onClick={() => setExpandedId(isExpanded ? '' : m.id)}
                    className="studio-btn-primary text-xs py-2"
                  >
                    Setup Guide
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs pt-2 border-t border-slate-800/80">
                <div>
                  <span className="text-slate-500 block">Min / Rec VRAM</span>
                  <span className="font-mono text-slate-200">{m.min_vram_gb} GB / {m.recommended_vram_gb} GB</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Disk Footprint</span>
                  <span className="font-mono text-slate-200">~{m.disk_size_gb} GB</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Modes</span>
                  <span className="text-slate-200">{m.modes.join(', ')}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Workflows</span>
                  <span className="font-mono text-violet-300">{Object.values(m.workflows || {}).join(', ')}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">License</span>
                  <span className="text-slate-200">{m.license}</span>
                </div>
              </div>

              {compat.message && (
                <div
                  className={`flex items-start gap-2 text-xs p-3 rounded-xl border ${
                    compat.can_run
                      ? 'bg-slate-900/70 border-slate-800 text-slate-300'
                      : 'bg-rose-950/25 border-rose-500/30 text-rose-200'
                  }`}
                >
                  {compat.can_run ? (
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <span>{compat.message}</span>
                </div>
              )}

              {isExpanded && (
                <div className="rounded-xl bg-[#060810] border border-slate-800 p-4 space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-violet-400" />
                    Required Weights &amp; Manual Installation Instructions
                  </h4>
                  <div className="space-y-1.5">
                    {m.required_checkpoints.map((ckpt) => {
                      const isPresent = avail.present_files?.includes(ckpt.filename)
                      return (
                        <div
                          key={ckpt.filename}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs p-2 rounded-lg bg-slate-900/70 border border-slate-800"
                        >
                          <div className="font-mono">
                            <span className={isPresent ? 'text-emerald-300' : 'text-amber-300'}>
                              {ckpt.filename}
                            </span>
                            <span className="text-slate-500 ml-2">→ ComfyUI/{ckpt.folder}/</span>
                          </div>
                          <a
                            href={ckpt.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-violet-400 hover:underline inline-flex items-center gap-1"
                          >
                            Download Page <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )
                    })}
                  </div>
                  <pre className="text-[11px] font-mono text-slate-300 bg-black/50 p-3 rounded-lg overflow-x-auto leading-relaxed">
                    {(m.install_commands || []).join('\n')}
                  </pre>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
