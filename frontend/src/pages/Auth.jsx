import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Eye, EyeOff, HeartPulse, Lock, Mail, ShieldCheck, UserRound, BriefcaseMedical } from 'lucide-react'
import toast from 'react-hot-toast'

import apiClient from '../api/apiClient'
import useStore from '../store/useStore'
import { languageOptions, t } from '../lib/i18n'

const Auth = () => {
  const navigate = useNavigate()
  const { token, setAuth, language, setLanguage } = useStore()
  const [mode, setMode] = useState('login')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'patient',
  })

  useEffect(() => {
    if (token) {
      navigate('/dashboard', { replace: true })
    }
  }, [navigate, token])

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)

    try {
      const payload = {
        ...form,
        language,
      }
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register'
      const response = await apiClient.post(endpoint, payload)
      setAuth({ user: response.data.user, token: response.data.token })
      toast.success(mode === 'login' ? 'Welcome back to MediFirst.' : 'Account created successfully.')
      navigate('/dashboard')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Authentication failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(16,185,129,0.14),_transparent_35%),radial-gradient(circle_at_bottom_right,_rgba(59,130,246,0.14),_transparent_34%),linear-gradient(180deg,_#f8fafc,_#eef2ff)] px-4 py-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[2.25rem] border border-slate-200 bg-slate-950 p-8 text-white shadow-2xl shadow-slate-300/30"
        >
          <Link to="/" className="inline-flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-950">
              <HeartPulse className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">MediFirst</p>
              <h1 className="text-lg font-semibold">AI triage for safer care</h1>
            </div>
          </Link>

          <div className="mt-12 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-200">
              <ShieldCheck className="h-4 w-4" />
              Rural accessibility, offline support, emergency prioritization
            </span>
            <h2 className="max-w-xl text-4xl font-black leading-[1.04] tracking-tight md:text-5xl">
              {mode === 'login' ? t(language, 'welcomeBack') : t(language, 'createAccount')}
            </h2>
            <p className="max-w-lg text-base leading-7 text-slate-300">
              Sign in to continue triaging patients, reviewing past reports, and syncing care sessions from the field.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              ['Secure JWT auth', 'Patient and worker sessions'],
              ['SQLite storage', 'Fast local persistence'],
              ['Multilingual UI', 'English, Hindi, Tamil, Telugu'],
            ].map(([title, copy]) => (
              <div key={title} className="rounded-[1.4rem] bg-white/5 p-4">
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">{copy}</p>
              </div>
            ))}
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="rounded-[2.25rem] border border-slate-200 bg-white p-6 shadow-2xl shadow-slate-200/70 md:p-8"
        >
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                  mode === 'login' ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {t(language, 'login')}
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                  mode === 'register' ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {t(language, 'register')}
              </button>
            </div>

            {mode === 'register' && (
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t(language, 'name')}</label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    required
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 outline-none transition focus:border-slate-400"
                    placeholder="Asha / Ravi / John"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">{t(language, 'email')}</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 outline-none transition focus:border-slate-400"
                  placeholder="name@example.com"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">{t(language, 'password')}</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={handleChange}
                  required
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-12 outline-none transition focus:border-slate-400"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t(language, 'role')}</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { value: 'patient', label: t(language, 'patient'), icon: UserRound },
                      { value: 'worker', label: t(language, 'worker'), icon: BriefcaseMedical },
                    ].map((option) => {
                      const Icon = option.icon
                      const active = form.role === option.value
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setForm((current) => ({ ...current, role: option.value }))}
                          className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-sm font-semibold transition ${
                            active
                              ? 'border-slate-950 bg-slate-950 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                          {option.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t(language, 'language')}</label>
                  <select
                    value={language}
                    onChange={(event) => setLanguage(event.target.value)}
                    className="h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 outline-none transition focus:border-slate-400"
                  >
                    {languageOptions.map((option) => (
                      <option key={option.code} value={option.code}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 py-4 text-base font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Please wait
                </span>
              ) : mode === 'login' ? (
                <span className="inline-flex items-center gap-2">
                  {t(language, 'login')}
                  <ArrowRight className="h-4 w-4" />
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  {t(language, 'register')}
                  <ArrowRight className="h-4 w-4" />
                </span>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            {mode === 'login' ? "Need an account? " : 'Already registered? '}
            <button
              type="button"
              onClick={() => setMode((current) => (current === 'login' ? 'register' : 'login'))}
              className="font-semibold text-slate-950 underline decoration-slate-300 underline-offset-4"
            >
              {mode === 'login' ? t(language, 'register') : t(language, 'login')}
            </button>
          </p>
        </motion.section>
      </div>
    </div>
  )
}

export default Auth

