import React, { useState } from 'react'
import { User, ShieldCheck, LogIn, UserPlus, LogOut, Sparkles } from 'lucide-react'
import { studioApi, setToken } from '../services/api'
import { useStudio } from '../hooks/useStudioContext'

const AVATAR_COLORS = ['#7c3aed', '#2563eb', '#0891b2', '#059669', '#db2777']

export default function ProfilePage() {
  const { profile, refreshSystem, notify } = useStudio()
  const user = profile?.user
  const stats = profile?.stats || {}

  const [name, setName] = useState(user?.name || '')
  const [avatarColor, setAvatarColor] = useState(user?.avatar_color || '#7c3aed')
  const [authTab, setAuthTab] = useState('login')
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)

  const handleProfileSave = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await studioApi.updateProfile({ name: name || user?.name, avatar_color: avatarColor })
      await refreshSystem()
      notify('success', 'Profile updated')
    } catch (err) {
      notify('error', 'Update failed', err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleAuth = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const res =
        authTab === 'register'
          ? await studioApi.register(authForm)
          : await studioApi.login({ email: authForm.email, password: authForm.password })
      setToken(res.access_token)
      await refreshSystem()
      notify('success', authTab === 'register' ? 'Account created' : 'Signed in', res.user?.email)
    } catch (err) {
      notify('error', 'Authentication error', err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleLogoutToLocal = async () => {
    setToken('')
    await refreshSystem()
    notify('info', 'Switched to default local creator profile')
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
          <User className="w-6 h-6 text-violet-400" />
          User Profile &amp; Workspace Account
        </h2>
        <p className="text-sm text-slate-400 mt-0.5">
          Manage your studio profile and local SQLite account credentials.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile Card */}
        <div className="lg:col-span-7 studio-card p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-lg font-bold text-white shadow-lg"
              style={{ backgroundColor: avatarColor || user?.avatar_color || '#7c3aed' }}
            >
              {(user?.name || 'OM').slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-white">{user?.name}</h3>
              <p className="text-xs text-slate-400 font-mono">{user?.email}</p>
              <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <ShieldCheck className="w-3 h-3" />
                {user?.subscription_tier || 'open-source-local'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-[#070911] border border-slate-800 text-center">
              <p className="text-xl font-bold text-white">{stats.projects ?? 0}</p>
              <p className="text-[11px] text-slate-400">Projects</p>
            </div>
            <div className="p-3 rounded-xl bg-[#070911] border border-slate-800 text-center">
              <p className="text-xl font-bold text-white">{stats.total_generations ?? 0}</p>
              <p className="text-[11px] text-slate-400">Total Jobs</p>
            </div>
            <div className="p-3 rounded-xl bg-[#070911] border border-slate-800 text-center">
              <p className="text-xl font-bold text-emerald-400">{stats.completed_generations ?? 0}</p>
              <p className="text-[11px] text-slate-400">Completed</p>
            </div>
          </div>

          <form onSubmit={handleProfileSave} className="space-y-4 pt-2 border-t border-slate-800">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Display Name</label>
              <input
                type="text"
                value={name || user?.name || ''}
                onChange={(e) => setName(e.target.value)}
                className="studio-input"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Avatar Accent</label>
              <div className="flex gap-2">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAvatarColor(c)}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      avatarColor === c ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy} className="studio-btn-primary text-xs">
                Save Profile
              </button>
              {user?.id !== 'local-creator' && (
                <button type="button" onClick={handleLogoutToLocal} className="studio-btn-secondary text-xs">
                  <LogOut className="w-3.5 h-3.5" />
                  Switch to Default Local User
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Account Auth & Future Startup Architecture */}
        <div className="lg:col-span-5 space-y-4">
          <div className="studio-card p-5 space-y-4">
            <div className="flex gap-2 border-b border-slate-800 pb-3">
              <button
                onClick={() => setAuthTab('login')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
                  authTab === 'login' ? 'bg-violet-600/25 text-white border border-violet-500/40' : 'text-slate-400'
                }`}
              >
                <LogIn className="w-3.5 h-3.5 inline mr-1" /> Sign In
              </button>
              <button
                onClick={() => setAuthTab('register')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
                  authTab === 'register' ? 'bg-violet-600/25 text-white border border-violet-500/40' : 'text-slate-400'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 inline mr-1" /> Register
              </button>
            </div>

            <form onSubmit={handleAuth} className="space-y-3">
              {authTab === 'register' && (
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  className="studio-input text-xs"
                />
              )}
              <input
                type="email"
                required
                placeholder="Email"
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                className="studio-input text-xs"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password (min 6 chars)"
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                className="studio-input text-xs"
              />
              <button type="submit" disabled={busy} className="studio-btn-secondary w-full text-xs">
                {authTab === 'register' ? 'Create Local Account' : 'Sign In'}
              </button>
            </form>
          </div>

          <div className="studio-card p-4 space-y-2 border-slate-800/70">
            <p className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              Future Startup Expansion Ready
            </p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Schema includes <code className="font-mono text-slate-300">credits_balance</code>,{' '}
              <code className="font-mono text-slate-300">subscription_tier</code>,{' '}
              <code className="font-mono text-slate-300">workspace_id</code>, and{' '}
              <code className="font-mono text-slate-300">api_keys</code> tables for future cloud GPU queues and team workspaces. Billing is disabled in ₹0 local mode.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
