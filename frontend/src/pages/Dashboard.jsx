import React, { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Activity, ArrowRight, CircleAlert, FileText, LogOut, Plus, RefreshCw, ShieldCheck, Users } from 'lucide-react'
import toast from 'react-hot-toast'

import apiClient from '../api/apiClient'
import useStore from '../store/useStore'
import { t } from '../lib/i18n'
import SeverityBadge from '../components/SeverityBadge'
import HealthTimeline from '../components/HealthTimeline'
import CareCompanion from '../components/CareCompanion'

const Dashboard = () => {
  const navigate = useNavigate()
  const { user, logout, language, pendingSubmissions } = useStore()
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)

  const loadHistory = async () => {
    setLoading(true)
    try {
      const response = await apiClient.get('/triage/history')
      setSessions(response.data.sessions || [])
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to load history.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadHistory()
  }, [])

  const summary = useMemo(() => {
    const emergency = sessions.filter((session) => session.severity === 'emergency').length
    const high = sessions.filter((session) => session.severity === 'high').length
    return {
      total: sessions.length,
      emergency,
      high,
    }
  }, [sessions])

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(16,185,129,0.1),_transparent_28%),linear-gradient(180deg,_#f8fafc,_#eef2ff)]">
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-8">
        <header className="mb-6 flex flex-col gap-4 rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-slate-400">MediFirst</p>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950">
              Welcome, {user?.name || 'there'}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Review triage history, start a new assessment, or switch into rural assistance mode.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={loadHistory}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
            <Link
              to="/chat"
              className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              {t(language, 'startNew')}
            </Link>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </header>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Total sessions', value: summary.total, icon: Activity, tone: 'bg-slate-950 text-white' },
            { label: 'Emergency flags', value: summary.emergency, icon: CircleAlert, tone: 'bg-rose-600 text-white' },
            { label: 'High risk', value: summary.high, icon: ShieldCheck, tone: 'bg-amber-500 text-white' },
            { label: 'Pending sync', value: pendingSubmissions.length, icon: FileText, tone: 'bg-emerald-600 text-white' },
          ].map((card) => {
            const Icon = card.icon
            return (
              <div key={card.label} className="rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm">
                <div className={`inline-flex rounded-2xl p-3 ${card.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <p className="mt-4 text-sm font-medium text-slate-500">{card.label}</p>
                <p className="mt-2 text-3xl font-black tracking-tight text-slate-950">{card.value}</p>
              </div>
            )
          })}
        </section>

        <div className="mt-6 grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <div className="space-y-6">
            <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-[2rem] border border-slate-200 bg-slate-950 p-6 text-white shadow-2xl shadow-slate-200/60"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">Assessment entry point</p>
                <h2 className="mt-3 text-3xl font-black leading-tight">Start a new AI triage in seconds.</h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">
                  Open the chat, speak the symptoms, add a photo if helpful, and get an urgency-focused assessment.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    to="/chat"
                    className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-100"
                  >
                    <Plus className="h-4 w-4" />
                    {t(language, 'startNew')}
                  </Link>
                  <Link
                    to="/worker"
                    className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    <Users className="h-4 w-4" />
                    {t(language, 'communityWorker')}
                  </Link>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.06 }}
                className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Quick status</p>
                    <h3 className="mt-2 text-xl font-semibold text-slate-950">System ready</h3>
                  </div>
                  <ShieldCheck className="h-7 w-7 text-emerald-500" />
                </div>

                <div className="mt-5 space-y-3">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-sm font-semibold text-slate-800">Offline queue</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {pendingSubmissions.length
                        ? `${pendingSubmissions.length} item${pendingSubmissions.length === 1 ? '' : 's'} waiting to sync`
                        : 'No pending triage drafts right now.'}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-sm font-semibold text-slate-800">Recommended next step</p>
                    <p className="mt-1 text-sm text-slate-500">
                      Use the triage chat for patients, then download the report once the session is complete.
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>

            <HealthTimeline sessions={sessions} />
          </div>

          <div className="space-y-6">
            <CareCompanion />

            <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">
                    {t(language, 'previousReports')}
                  </p>
                  <h3 className="mt-2 text-xl font-semibold text-slate-950">{t(language, 'recentHistory')}</h3>
                </div>
                <button
                  onClick={loadHistory}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  Refresh
                </button>
              </div>

              <div className="mt-5 space-y-3">
                {loading ? (
                  <div className="space-y-3">
                    {[0, 1, 2].map((index) => (
                      <div key={index} className="h-24 animate-pulse rounded-2xl bg-slate-100" />
                    ))}
                  </div>
                ) : sessions.length ? (
                  sessions.slice(0, 4).map((session) => (
                    <Link
                      key={session.id}
                      to={`/result/${session.id}`}
                      className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 transition hover:border-slate-300 hover:bg-white"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-slate-950">{session.patient_name || session.user_name || 'Triage session'}</p>
                          <SeverityBadge severity={session.severity || 'low'} />
                        </div>
                        <p className="max-h-12 overflow-hidden text-sm leading-6 text-slate-500">
                          {session.symptoms_text || 'No symptoms text available'}
                        </p>
                        <p className="text-xs text-slate-400">
                          {session.updated_at ? new Date(session.updated_at).toLocaleString() : 'Just now'}
                        </p>
                      </div>
                      <ArrowRight className="mt-1 h-4 w-4 flex-shrink-0 text-slate-400" />
                    </Link>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
                    {t(language, 'noReports')}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
