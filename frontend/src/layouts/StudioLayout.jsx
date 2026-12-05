import React, { useState } from 'react'
import { NavLink, Outlet, Link } from 'react-router-dom'
import {
  LayoutDashboard,
  Sparkles,
  ImagePlus,
  Scissors,
  FolderKanban,
  History,
  Cpu,
  Settings,
  User,
  Menu,
  X,
  Film,
  Plus,
} from 'lucide-react'
import { useStudio } from '../hooks/useStudioContext'
import ToastContainer from '../components/ToastContainer'

const NAV_ITEMS = [
  { to: '/', label: 'Home Dashboard', icon: LayoutDashboard, end: true },
  { to: '/text-to-video', label: 'Text-to-Video', icon: Sparkles },
  { to: '/image-to-video', label: 'Image-to-Video', icon: ImagePlus },
  { to: '/editor', label: 'AI Video Editor', icon: Scissors },
  { to: '/projects', label: 'My Projects', icon: FolderKanban },
  { to: '/history', label: 'Generation History', icon: History },
  { to: '/models', label: 'Model Library', icon: Cpu },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/profile', label: 'User Profile', icon: User },
]

export default function StudioLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { health, hardware, profile } = useStudio()

  const comfyOnline = health?.comfyui?.online
  const gpu = hardware?.gpu

  return (
    <div className="min-h-screen flex bg-[#05060b] text-slate-100">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-68 shrink-0 bg-[#080b14]/95 backdrop-blur-2xl border-r border-slate-800/80 flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 space-y-6 overflow-y-auto">
          {/* Brand */}
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-3 group" onClick={() => setSidebarOpen(false)}>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-violet-600/30">
                <Film className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="font-display font-bold text-sm tracking-wide text-white leading-tight">
                  AI VIDEO
                </h1>
                <p className="text-[10px] font-semibold tracking-[0.22em] text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-cyan-400">
                  GENERATOR
                </p>
              </div>
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="space-y-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-violet-600/25 via-indigo-600/15 to-transparent text-white border border-violet-500/35 shadow-sm shadow-violet-900/20'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Sidebar footer telemetry */}
        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <div className="p-3 rounded-xl bg-[#0c1120] border border-slate-800/80 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">ComfyUI Engine</span>
              <span className={`inline-flex items-center gap-1.5 font-medium ${comfyOnline ? 'text-emerald-400' : 'text-amber-400'}`}>
                <span className={`w-2 h-2 rounded-full ${comfyOnline ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                {comfyOnline ? 'Online' : 'Offline'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">GPU VRAM</span>
              <span className="font-mono text-slate-200">
                {gpu?.available ? `${gpu.vram_total_gb} GB` : 'None'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              {gpu?.available ? gpu.name : 'Local CPU fallback'}
            </p>
          </div>

          <Link
            to="/profile"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-slate-800/50 transition-colors"
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white"
              style={{ backgroundColor: profile?.user?.avatar_color || '#7c3aed' }}
            >
              {(profile?.user?.name || 'OM').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-200 truncate">
                {profile?.user?.name || 'OM Creator'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">Open-Source Local Mode</p>
            </div>
          </Link>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 border-b border-slate-800/80 bg-[#05060b]/80 backdrop-blur-xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
              <span className="px-2 py-0.5 rounded-md bg-violet-500/10 text-violet-300 border border-violet-500/20 font-medium">
                ₹0 Open-Source Local Stack
              </span>
              <span>Wan 2.2 • LTX-Video • ComfyUI • FFmpeg</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link to="/text-to-video" className="studio-btn-primary text-xs py-2 px-3.5">
              <Plus className="w-4 h-4" />
              Create Video
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ToastContainer />
    </div>
  )
}
