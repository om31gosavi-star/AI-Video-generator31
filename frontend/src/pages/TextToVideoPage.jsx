import React, { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Sparkles, Wand2, Shuffle, AlertTriangle, Play, SlidersHorizontal } from 'lucide-react'
import { studioApi } from '../services/api'
import { useStudio } from '../hooks/useStudioContext'
import HardwareBanner from '../components/HardwareBanner'
import ProgressTracker from '../components/ProgressTracker'

const ASPECT_RATIOS = ['16:9', '9:16', '1:1']
const STYLES = ['cinematic', 'sci-fi', 'anime', 'nature', 'commercial']

export default function TextToVideoPage() {
  const location = useLocation()
  const { models, projects, settings, notify } = useStudio()

  const t2vModels = useMemo(
    () => models.filter((m) => m.modes?.includes('text-to-video')),
    [models]
  )

  const [prompt, setPrompt] = useState(
    location.state?.prompt ||
      'A sleek cybernetic explorer walking through a neon-lit rain-soaked Tokyo alley at night, volumetric fog, reflections on wet asphalt, cinematic 35mm camera tracking shot'
  )
  const [negativePrompt, setNegativePrompt] = useState(
    'blurry, low quality, distorted anatomy, flickering, watermark, text artifacts, static frame'
  )
  const [modelId, setModelId] = useState(settings.default_model || 'ltx-video-2b')
  const [aspectRatio, setAspectRatio] = useState(settings.default_aspect_ratio || '16:9')
  const [duration, setDuration] = useState(3.0)
  const [resolution, setResolution] = useState('')
  const [seed, setSeed] = useState(-1)
  const [projectId, setProjectId] = useState('')
  const [style, setStyle] = useState('cinematic')

  const [enhancing, setEnhancing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [job, setJob] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')

  const selectedModel = useMemo(
    () => t2vModels.find((m) => m.id === modelId) || t2vModels[0],
    [t2vModels, modelId]
  )

  const resolutionChoices = useMemo(() => {
    if (!selectedModel) return ['512x288']
    return selectedModel.resolutions_by_aspect?.[aspectRatio] || ['512x288']
  }, [selectedModel, aspectRatio])

  useEffect(() => {
    if (resolutionChoices.length && !resolutionChoices.includes(resolution)) {
      setResolution(resolutionChoices[0])
    }
  }, [resolutionChoices, resolution])

  useEffect(() => {
    if (selectedModel && !selectedModel.supported_durations.includes(duration)) {
      setDuration(selectedModel.supported_durations[0])
    }
  }, [selectedModel, duration])

  // Real polling while job is active
  useEffect(() => {
    if (!job || job.status === 'completed' || job.status === 'failed') return
    const timer = setInterval(async () => {
      try {
        const updated = await studioApi.getJobStatus(job.id)
        setJob(updated)
        if (updated.status === 'completed') {
          notify('success', 'Video generation complete!', updated.output_file)
        } else if (updated.status === 'failed') {
          notify('error', 'Generation failed', updated.error_message)
        }
      } catch (err) {
        notify('error', 'Polling error', err.message)
      }
    }, 1500)
    return () => clearInterval(timer)
  }, [job, notify])

  const handleEnhance = async () => {
    if (!prompt.trim()) return
    setEnhancing(true)
    try {
      const res = await studioApi.enhancePrompt({
        prompt,
        mode: 'text-to-video',
        style,
      })
      setPrompt(res.enhanced_prompt)
      if (res.suggested_negative_prompt) setNegativePrompt(res.suggested_negative_prompt)
      notify('success', 'Prompt enhanced', `Engine: ${res.engine_used}`)
    } catch (err) {
      notify('error', 'Prompt enhancement failed', err.message)
    } finally {
      setEnhancing(false)
    }
  }

  const handleGenerate = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setJob(null)
    setSubmitting(true)
    try {
      const res = await studioApi.generateTextToVideo({
        prompt,
        negative_prompt: negativePrompt,
        model: modelId,
        aspect_ratio: aspectRatio,
        duration: Number(duration),
        resolution,
        seed: Number(seed),
        project_id: projectId || null,
      })
      setJob(res)
      notify('info', 'Job queued in ComfyUI', `Job ID: ${res.id.slice(0, 8)}`)
    } catch (err) {
      setErrorMsg(err.message)
      notify('error', 'Generation blocked', err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const compat = selectedModel?.compatibility
  const avail = selectedModel?.availability

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-violet-400" />
            Text-to-Video Studio
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Generate open-weight AI videos locally through ComfyUI workflows.
          </p>
        </div>
      </div>

      <HardwareBanner compact />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Form */}
        <form onSubmit={handleGenerate} className="lg:col-span-7 studio-card p-5 sm:p-6 space-y-5">
          {/* Prompt */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Scene Prompt
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200"
                >
                  {STYLES.map((s) => (
                    <option key={s} value={s}>
                      Style: {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleEnhance}
                  disabled={enhancing || !prompt.trim()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-violet-600/20 hover:bg-violet-600/35 text-violet-200 border border-violet-500/35 transition-colors disabled:opacity-50"
                >
                  <Wand2 className={`w-3.5 h-3.5 ${enhancing ? 'animate-spin' : ''}`} />
                  {enhancing ? 'Enhancing...' : 'AI Enhance Prompt'}
                </button>
              </div>
            </div>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              required
              placeholder="Describe subject, action, camera movement, lighting, and atmosphere..."
              className="studio-input resize-y"
            />
          </div>

          {/* Negative Prompt */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Negative Prompt
            </label>
            <textarea
              rows={2}
              value={negativePrompt}
              onChange={(e) => setNegativePrompt(e.target.value)}
              className="studio-input text-xs"
            />
          </div>

          {/* Model & Project */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                AI Model
              </label>
              <select
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                className="studio-input"
              >
                {t2vModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.compatibility?.badge || `${m.min_vram_gb}GB+`})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Project
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="studio-input"
              >
                <option value="">No project (Quick Studio)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Compatibility & Model status warning */}
          {selectedModel && (
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                compat?.can_run
                  ? 'border-blue-500/30 bg-blue-950/20 text-blue-100'
                  : 'border-rose-500/40 bg-rose-950/30 text-rose-100'
              }`}
            >
              <div className="flex items-center justify-between font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Hardware &amp; Model Check: {compat?.badge}
                </span>
                <span className="font-mono text-[11px]">
                  Weights: {avail?.installed ? 'Installed' : avail?.availability_status}
                </span>
              </div>
              <p className="opacity-85">{compat?.message}</p>
              {!avail?.installed && avail?.missing_files?.length > 0 && (
                <p className="text-amber-300 font-mono text-[11px]">
                  Missing in ComfyUI: {avail.missing_files.join(', ')}
                </p>
              )}
            </div>
          )}

          {/* Aspect Ratio, Duration, Resolution, Seed */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Aspect Ratio</label>
              <div className="grid grid-cols-3 gap-1">
                {ASPECT_RATIOS.map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    onClick={() => setAspectRatio(ar)}
                    className={`py-2 rounded-lg text-xs font-mono border transition-all ${
                      aspectRatio === ar
                        ? 'bg-violet-600/30 border-violet-500 text-white'
                        : 'bg-[#070911] border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {ar}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Duration</label>
              <select
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="studio-input py-2 text-xs"
              >
                {(selectedModel?.supported_durations || [2, 3, 4, 5]).map((d) => (
                  <option key={d} value={d}>
                    {d}s ({Math.round(d * (selectedModel?.default_fps || 24))}f)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Resolution</label>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                className="studio-input py-2 text-xs font-mono"
              >
                {resolutionChoices.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Seed (-1 random)</label>
              <div className="flex gap-1">
                <input
                  type="number"
                  value={seed}
                  onChange={(e) => setSeed(Number(e.target.value))}
                  className="studio-input py-2 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => setSeed(Math.floor(Math.random() * 99999999))}
                  className="px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                  title="Randomize seed"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <button type="submit" disabled={submitting} className="studio-btn-primary w-full py-3">
            <Play className="w-4 h-4" />
            {submitting ? 'Submitting to ComfyUI...' : 'Generate Video'}
          </button>
        </form>

        {/* Right Preview & Output */}
        <div className="lg:col-span-5 space-y-4">
          <div className="studio-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
                Live Generation Output
              </h3>
              <span className="text-[11px] font-mono text-slate-400">
                {selectedModel?.workflows?.['text-to-video'] || 'workflow.json'}
              </span>
            </div>

            {!job && !errorMsg && (
              <div className="aspect-video rounded-xl border border-dashed border-slate-800 bg-[#060810] flex flex-col items-center justify-center p-6 text-center space-y-2">
                <Sparkles className="w-8 h-8 text-slate-600" />
                <p className="text-sm font-medium text-slate-300">Ready to Render</p>
                <p className="text-xs text-slate-500 max-w-xs">
                  Real ComfyUI progress, denoising steps, and MP4 output preview appear here. Errors are reported transparently if ComfyUI or weights are missing.
                </p>
              </div>
            )}

            <ProgressTracker job={job} error={errorMsg} />
          </div>
        </div>
      </div>
    </div>
  )
}
