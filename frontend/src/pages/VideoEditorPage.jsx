import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Scissors,
  Upload,
  Type,
  Music,
  Download,
  Sparkles,
  CheckCircle2,
  Clock,
  Wand2,
} from 'lucide-react'
import { studioApi } from '../services/api'
import { useStudio } from '../hooks/useStudioContext'

export default function VideoEditorPage() {
  const [searchParams] = useSearchParams()
  const { notify } = useStudio()

  const [sourceFile, setSourceFile] = useState(searchParams.get('file') || '')
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState('')
  const [meta, setMeta] = useState(null)
  const [historyVideos, setHistoryVideos] = useState([])

  // Trim & Cut
  const [startTime, setStartTime] = useState(0)
  const [endTime, setEndTime] = useState(3)
  const [enableCut, setEnableCut] = useState(false)
  const [cutStart, setCutStart] = useState(1.0)
  const [cutEnd, setCutEnd] = useState(1.5)

  // Overlay & Transitions
  const [overlayText, setOverlayText] = useState('')
  const [overlayPosition, setOverlayPosition] = useState('bottom')
  const [overlayColor, setOverlayColor] = useState('white')
  const [overlayFontSize, setOverlayFontSize] = useState(36)
  const [fadeIn, setFadeIn] = useState(0.0)
  const [fadeOut, setFadeOut] = useState(0.0)

  // Audio
  const [audioFilename, setAudioFilename] = useState('')
  const [audioOriginalName, setAudioOriginalName] = useState('')
  const [audioMode, setAudioMode] = useState('replace')
  const [audioVolume, setAudioVolume] = useState(1.0)

  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [exported, setExported] = useState(null)

  useEffect(() => {
    studioApi
      .getHistory({ limit: 20 })
      .then((res) =>
        setHistoryVideos((res.items || []).filter((x) => x.status === 'completed' && x.output_file))
      )
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!sourceFile) return
    const isGenerated = !sourceFile.startsWith('edit_')
    setSourcePreviewUrl(isGenerated ? `/api/videos/${sourceFile}` : `/api/uploads/${sourceFile}`)
    studioApi
      .probeMedia(sourceFile)
      .then((info) => {
        setMeta(info)
        if (info.duration > 0) {
          setStartTime(0)
          setEndTime(Number(info.duration.toFixed(2)))
        }
      })
      .catch(() => {})
  }, [sourceFile])

  const handleVideoUpload = async (file) => {
    if (!file) return
    setUploading(true)
    try {
      const res = await studioApi.uploadEditorMedia(file)
      setSourceFile(res.filename)
      setSourcePreviewUrl(res.preview_url)
      setMeta(res.meta)
      if (res.meta?.duration > 0) {
        setStartTime(0)
        setEndTime(Number(res.meta.duration.toFixed(2)))
      }
      setExported(null)
      notify('success', 'Video loaded into editor', file.name)
    } catch (err) {
      notify('error', 'Upload failed', err.message)
    } finally {
      setUploading(false)
    }
  }

  const handleAudioUpload = async (file) => {
    if (!file) return
    try {
      const res = await studioApi.uploadEditorMedia(file)
      setAudioFilename(res.filename)
      setAudioOriginalName(file.name)
      notify('success', 'Audio track attached', file.name)
    } catch (err) {
      notify('error', 'Audio upload failed', err.message)
    }
  }

  const handleQuickTrim = async () => {
    if (!sourceFile) return
    setProcessing(true)
    try {
      const res = await studioApi.trimVideo({
        filename: sourceFile,
        start_time: Number(startTime),
        end_time: Number(endTime),
      })
      setExported(res)
      notify('success', 'Video trimmed via FFmpeg', res.filename)
    } catch (err) {
      notify('error', 'Trim failed', err.message)
    } finally {
      setProcessing(false)
    }
  }

  const handleFullExport = async () => {
    if (!sourceFile) return
    setProcessing(true)
    try {
      const res = await studioApi.processVideoEdit({
        filename: sourceFile,
        start_time: Number(startTime),
        end_time: Number(endTime),
        cut_start: enableCut ? Number(cutStart) : null,
        cut_end: enableCut ? Number(cutEnd) : null,
        overlay_text: overlayText.trim() || null,
        overlay_position: overlayPosition,
        overlay_color: overlayColor,
        overlay_font_size: Number(overlayFontSize),
        fade_in: Number(fadeIn),
        fade_out: Number(fadeOut),
        audio_filename: audioFilename || null,
        audio_mode: audioMode,
        audio_volume: Number(audioVolume),
      })
      setExported(res)
      notify('success', 'Final video exported!', res.filename)
    } catch (err) {
      notify('error', 'Export failed', err.message)
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
          <Scissors className="w-6 h-6 text-cyan-400" />
          AI Video Editor (FFmpeg Engine)
        </h2>
        <p className="text-sm text-slate-400 mt-0.5">
          Server-side FFmpeg trimming, section cutting, text overlays, fade transitions, and audio mixing.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Preview + Source Picker */}
        <div className="lg:col-span-7 space-y-4">
          <div className="studio-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="studio-btn-secondary text-xs cursor-pointer">
                <Upload className="w-4 h-4" />
                {uploading ? 'Uploading...' : 'Upload Video (MP4/WEBM/MOV)'}
                <input
                  type="file"
                  accept=".mp4,.webm,.mov,.mkv"
                  className="hidden"
                  onChange={(e) => handleVideoUpload(e.target.files?.[0])}
                />
              </label>

              {historyVideos.length > 0 && (
                <select
                  value={sourceFile}
                  onChange={(e) => setSourceFile(e.target.value)}
                  className="studio-input w-auto text-xs py-2"
                >
                  <option value="">Load from Generated Videos...</option>
                  {historyVideos.map((v) => (
                    <option key={v.id} value={v.output_file}>
                      {v.output_file} ({v.duration}s)
                    </option>
                  ))}
                </select>
              )}
            </div>

            {sourcePreviewUrl ? (
              <div className="space-y-3">
                <video
                  key={sourcePreviewUrl}
                  src={sourcePreviewUrl}
                  controls
                  className="w-full rounded-xl border border-slate-800 bg-black max-h-[380px]"
                />
                {meta && (
                  <div className="flex flex-wrap gap-3 text-xs font-mono text-slate-400">
                    <span>Duration: {meta.duration}s</span>
                    <span>Resolution: {meta.width}x{meta.height}</span>
                    <span>FPS: {meta.fps}</span>
                    <span>Audio: {meta.has_audio ? 'Yes' : 'Silent'}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="aspect-video rounded-xl border border-dashed border-slate-800 bg-[#060810] flex flex-col items-center justify-center p-6 text-center space-y-2">
                <Upload className="w-8 h-8 text-slate-600" />
                <p className="text-sm text-slate-300">No video loaded</p>
                <p className="text-xs text-slate-500">
                  Upload any MP4/WebM/MOV clip or pick a generated video above to start editing.
                </p>
              </div>
            )}
          </div>

          {exported && (
            <div className="studio-card p-5 border-emerald-500/35 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  Exported Video Ready: {exported.filename}
                </h3>
                <a href={exported.download_url} download className="studio-btn-primary text-xs py-1.5 px-3">
                  <Download className="w-3.5 h-3.5" />
                  Download MP4
                </a>
              </div>
              <video
                src={exported.output_url}
                controls
                className="w-full rounded-xl border border-slate-800 bg-black max-h-[320px]"
              />
            </div>
          )}
        </div>

        {/* Editing Controls */}
        <div className="lg:col-span-5 space-y-4">
          <div className="studio-card p-5 space-y-5">
            <h3 className="font-display font-semibold text-white">Editing Pipeline (Implemented)</h3>

            {/* Trim */}
            <div className="space-y-2 pb-4 border-b border-slate-800">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                Trim Range (seconds)
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400">Start (s)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="studio-input text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400">End (s)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="studio-input text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Cut unwanted section */}
            <div className="space-y-2 pb-4 border-b border-slate-800">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableCut}
                  onChange={(e) => setEnableCut(e.target.checked)}
                  className="accent-violet-500"
                />
                Cut Unwanted Section (Remove Middle Segment)
              </label>
              {enableCut && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="text-[11px] text-slate-400">Cut From (s)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={cutStart}
                      onChange={(e) => setCutStart(e.target.value)}
                      className="studio-input text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">Cut To (s)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={cutEnd}
                      onChange={(e) => setCutEnd(e.target.value)}
                      className="studio-input text-xs font-mono"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Text Overlay */}
            <div className="space-y-2 pb-4 border-b border-slate-800">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5 text-violet-400" />
                Text Overlay
              </p>
              <input
                type="text"
                value={overlayText}
                onChange={(e) => setOverlayText(e.target.value)}
                placeholder="Optional caption or title..."
                className="studio-input text-xs"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={overlayPosition}
                  onChange={(e) => setOverlayPosition(e.target.value)}
                  className="studio-input text-xs py-1.5"
                >
                  <option value="bottom">Bottom</option>
                  <option value="center">Center</option>
                  <option value="top">Top</option>
                </select>
                <select
                  value={overlayColor}
                  onChange={(e) => setOverlayColor(e.target.value)}
                  className="studio-input text-xs py-1.5"
                >
                  <option value="white">White</option>
                  <option value="yellow">Yellow</option>
                  <option value="cyan">Cyan</option>
                </select>
                <input
                  type="number"
                  min="14"
                  max="96"
                  value={overlayFontSize}
                  onChange={(e) => setOverlayFontSize(e.target.value)}
                  className="studio-input text-xs py-1.5 font-mono"
                  title="Font size"
                />
              </div>
            </div>

            {/* Transitions */}
            <div className="grid grid-cols-2 gap-3 pb-4 border-b border-slate-800">
              <div>
                <label className="text-[11px] text-slate-400">Fade In (s)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="5"
                  value={fadeIn}
                  onChange={(e) => setFadeIn(e.target.value)}
                  className="studio-input text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Fade Out (s)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="5"
                  value={fadeOut}
                  onChange={(e) => setFadeOut(e.target.value)}
                  className="studio-input text-xs font-mono"
                />
              </div>
            </div>

            {/* Audio */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-emerald-400" />
                Audio Integration
              </p>
              <label className="studio-btn-secondary w-full text-xs cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {audioOriginalName ? `Audio: ${audioOriginalName}` : 'Upload Audio (MP3 / WAV / AAC)'}
                <input
                  type="file"
                  accept=".mp3,.wav,.aac,.m4a,.ogg"
                  className="hidden"
                  onChange={(e) => handleAudioUpload(e.target.files?.[0])}
                />
              </label>
              {audioFilename && (
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={audioMode}
                    onChange={(e) => setAudioMode(e.target.value)}
                    className="studio-input text-xs py-1.5"
                  >
                    <option value="replace">Replace Audio</option>
                    <option value="mix">Mix with Original</option>
                  </select>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="3"
                    value={audioVolume}
                    onChange={(e) => setAudioVolume(e.target.value)}
                    className="studio-input text-xs py-1.5 font-mono"
                    title="Volume multiplier"
                  />
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={!sourceFile || processing}
                onClick={handleQuickTrim}
                className="studio-btn-secondary text-xs"
              >
                <Scissors className="w-4 h-4" />
                Quick Trim
              </button>
              <button
                type="button"
                disabled={!sourceFile || processing}
                onClick={handleFullExport}
                className="studio-btn-primary text-xs"
              >
                <Sparkles className="w-4 h-4" />
                {processing ? 'Processing...' : 'Export Final MP4'}
              </button>
            </div>
          </div>

          {/* Future Roadmap */}
          <div className="studio-card p-4 border-slate-800/60 bg-[#090c16]/70 space-y-2">
            <p className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-amber-400" />
              Roadmap / Future AI Editor Features (Not Yet Implemented)
            </p>
            <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-400">
              {['AI Auto-Captions (Whisper)', '4K Real-ESRGAN Upscaling', 'Multi-Track Timeline', 'AI Background Removal', 'Frame Interpolation (RIFE)'].map((feat) => (
                <span key={feat} className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800">
                  {feat}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
