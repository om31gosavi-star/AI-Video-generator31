import React, { useEffect, useMemo, useState } from 'react'
import { ImagePlus, Upload, Sparkles, Play, Video, Wand2 } from 'lucide-react'
import { studioApi } from '../services/api'
import { useStudio } from '../hooks/useStudioContext'
import HardwareBanner from '../components/HardwareBanner'
import ProgressTracker from '../components/ProgressTracker'

const CAMERA_PRESETS = [
  'Slow dolly push-in',
  'Gentle orbital pan left',
  'Drone pull-back reveal',
  'Static tripod with parallax',
  'Handheld cinematic tracking',
]

export default function ImageToVideoPage() {
  const { models, projects, notify } = useStudio()
  const i2vModels = useMemo(
    () => models.filter((m) => m.modes?.includes('image-to-video')),
    [models]
  )

  const [imageFile, setImageFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [prompt, setPrompt] = useState(
    'Animate the scene with lifelike motion, gentle wind through hair and clothing, natural atmospheric lighting'
  )
  const [cameraMovement, setCameraMovement] = useState('Slow dolly push-in')
  const [motionDescription, setMotionDescription] = useState('Smooth organic subject motion and subtle environment sway')
  const [motionStrength, setMotionStrength] = useState(0.85)
  const [modelId, setModelId] = useState('ltx-video-2b')
  const [aspectRatio, setAspectRatio] = useState('16:9')
  const [duration, setDuration] = useState(3.0)
  const [projectId, setProjectId] = useState('')

  const [enhancing, setEnhancing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [job, setJob] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')

  const selectedModel = useMemo(
    () => i2vModels.find((m) => m.id === modelId) || i2vModels[0],
    [i2vModels, modelId]
  )

  useEffect(() => {
    if (!job || job.status === 'completed' || job.status === 'failed') return
    const timer = setInterval(async () => {
      try {
        const updated = await studioApi.getJobStatus(job.id)
        setJob(updated)
        if (updated.status === 'completed') notify('success', 'Image-to-Video complete!')
        if (updated.status === 'failed') notify('error', 'I2V generation failed', updated.error_message)
      } catch (err) {
        notify('error', 'Polling error', err.message)
      }
    }, 1500)
    return () => clearInterval(timer)
  }, [job, notify])

  const handleFileSelect = (file) => {
    if (!file) return
    const valid = ['image/jpeg', 'image/png', 'image/webp']
    if (!valid.includes(file.type)) {
      notify('error', 'Invalid file format', 'Please upload JPG, PNG, or WEBP.')
      return
    }
    setImageFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const handleEnhance = async () => {
    setEnhancing(true)
    try {
      const res = await studioApi.enhancePrompt({
        prompt,
        mode: 'image-to-video',
        camera_movement: cameraMovement,
        motion_description: motionDescription,
      })
      setPrompt(res.enhanced_prompt)
      notify('success', 'Animation prompt enhanced')
    } catch (err) {
      notify('error', 'Enhancement failed', err.message)
    } finally {
      setEnhancing(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!imageFile) {
      notify('warning', 'Image required', 'Upload a JPG, PNG, or WEBP reference image first.')
      return
    }
    setErrorMsg('')
    setJob(null)
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('image', imageFile)
      fd.append('prompt', prompt)
      fd.append('camera_movement', cameraMovement)
      fd.append('motion_description', motionDescription)
      fd.append('motion_strength', String(motionStrength))
      fd.append('model_id', modelId)
      fd.append('aspect_ratio', aspectRatio)
      fd.append('duration', String(duration))
      if (projectId) fd.append('project_id', projectId)

      const res = await studioApi.generateImageToVideo(fd)
      setJob(res)
      notify('info', 'Image uploaded & I2V queued', `Job ID: ${res.id.slice(0, 8)}`)
    } catch (err) {
      setErrorMsg(err.message)
      notify('error', 'Image-to-Video error', err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
          <ImagePlus className="w-6 h-6 text-blue-400" />
          Image-to-Video Animator
        </h2>
        <p className="text-sm text-slate-400 mt-0.5">
          Bring still frames (JPG, PNG, WEBP) to life using ComfyUI LTX-Video &amp; Wan 2.2 I2V pipelines.
        </p>
      </div>

      <HardwareBanner compact />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-7 studio-card p-5 sm:p-6 space-y-5">
          {/* Upload Dropzone */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Reference Keyframe (JPG, PNG, WEBP)
            </label>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                handleFileSelect(e.dataTransfer.files?.[0])
              }}
              className="block cursor-pointer rounded-2xl border-2 border-dashed border-slate-700 hover:border-blue-500/60 bg-[#070911] p-4 transition-colors"
            >
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
              />
              {previewUrl ? (
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <img
                    src={previewUrl}
                    alt="Reference preview"
                    className="w-40 h-28 object-cover rounded-xl border border-slate-700"
                  />
                  <div className="text-left space-y-1">
                    <p className="text-sm font-medium text-white">{imageFile?.name}</p>
                    <p className="text-xs text-slate-400">
                      {(imageFile?.size / 1024).toFixed(1)} KB • Click or drop another image to replace
                    </p>
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center space-y-2">
                  <Upload className="w-8 h-8 text-blue-400 mx-auto" />
                  <p className="text-sm font-medium text-slate-200">
                    Click to upload or drag &amp; drop an image
                  </p>
                  <p className="text-xs text-slate-500">Supports JPG, PNG, WEBP up to 200 MB</p>
                </div>
              )}
            </label>
          </div>

          {/* Animation Prompt */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Animation Prompt
              </label>
              <button
                type="button"
                onClick={handleEnhance}
                disabled={enhancing}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-blue-600/20 hover:bg-blue-600/35 text-blue-200 border border-blue-500/35"
              >
                <Wand2 className="w-3.5 h-3.5" />
                {enhancing ? 'Enhancing...' : 'Enhance Animation Prompt'}
              </button>
            </div>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              required
              className="studio-input"
            />
          </div>

          {/* Camera Movement */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Camera Movement
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CAMERA_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCameraMovement(preset)}
                  className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                    cameraMovement === preset
                      ? 'bg-blue-600/30 border-blue-500 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={cameraMovement}
              onChange={(e) => setCameraMovement(e.target.value)}
              className="studio-input text-xs"
              placeholder="Custom camera movement..."
            />
          </div>

          {/* Motion Description & Strength */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Motion Description</label>
              <input
                type="text"
                value={motionDescription}
                onChange={(e) => setMotionDescription(e.target.value)}
                className="studio-input text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Motion Strength</span>
                <span className="font-mono">{motionStrength.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="1.0"
                step="0.05"
                value={motionStrength}
                onChange={(e) => setMotionStrength(Number(e.target.value))}
                className="w-full accent-blue-500"
              />
            </div>
          </div>

          {/* Model, Aspect, Duration, Project */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-medium text-slate-300">I2V Model</label>
              <select value={modelId} onChange={(e) => setModelId(e.target.value)} className="studio-input text-xs">
                {i2vModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.compatibility?.badge})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Aspect</label>
              <select value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)} className="studio-input text-xs">
                <option value="16:9">16:9</option>
                <option value="9:16">9:16</option>
                <option value="1:1">1:1</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Duration</label>
              <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="studio-input text-xs">
                {(selectedModel?.supported_durations || [2, 3, 4, 5]).map((d) => (
                  <option key={d} value={d}>
                    {d}s
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Assign to Project (Optional)</label>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="studio-input text-xs">
              <option value="">No project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <button type="submit" disabled={submitting} className="studio-btn-primary w-full py-3">
            <Play className="w-4 h-4" />
            {submitting ? 'Uploading & Queuing...' : 'Animate Image'}
          </button>
        </form>

        <div className="lg:col-span-5 studio-card p-5 space-y-4">
          <h3 className="font-display font-semibold text-white flex items-center gap-2">
            <Video className="w-4 h-4 text-blue-400" />
            Animated Video Output
          </h3>
          {!job && !errorMsg && (
            <div className="aspect-video rounded-xl border border-dashed border-slate-800 bg-[#060810] flex flex-col items-center justify-center p-6 text-center space-y-2">
              <Sparkles className="w-8 h-8 text-slate-600" />
              <p className="text-xs text-slate-400">
                Upload a frame and submit to animate via ComfyUI {selectedModel?.name}.
              </p>
            </div>
          )}
          <ProgressTracker job={job} error={errorMsg} />
        </div>
      </div>
    </div>
  )
}
