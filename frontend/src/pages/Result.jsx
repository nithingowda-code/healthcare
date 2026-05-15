import React, { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  MapPin,
  Navigation,
  ShieldAlert,
  Smartphone,
} from 'lucide-react'
import toast from 'react-hot-toast'

import apiClient from '../api/apiClient'
import useStore from '../store/useStore'
import SeverityBadge from '../components/SeverityBadge'
import NearbyCentersMap from '../components/NearbyCentersMap'
import { t } from '../lib/i18n'

const meterStyleForSeverity = (severity) => {
  if (severity === 'emergency') return 'from-red-500 to-red-600'
  if (severity === 'high') return 'from-rose-500 to-rose-600'
  if (severity === 'moderate') return 'from-amber-400 to-amber-500'
  return 'from-emerald-500 to-emerald-600'
}

const Result = () => {
  const navigate = useNavigate()
  const { sessionId } = useParams()
  const location = useLocation()
  const { lastAnalysis, language } = useStore()

  const [analysis, setAnalysis] = useState(location.state?.analysis || lastAnalysis || null)
  const [session, setSession] = useState(location.state?.session || null)
  const [centers, setCenters] = useState([])
  const [userLocation, setUserLocation] = useState(null)
  const [loading, setLoading] = useState(Boolean(sessionId && !analysis))
  const [downloadLoading, setDownloadLoading] = useState(false)

  useEffect(() => {
    let mounted = true
    if (!sessionId) {
      return () => {
        mounted = false
      }
    }

    setLoading(true)
    apiClient
      .get(`/triage/session/${sessionId}`)
      .then((response) => {
        if (!mounted) return
        setSession(response.data.session)
        setAnalysis(response.data.session.analysis || response.data.session.analysis_json || response.data.session)
        if (response.data.session.location_lat != null && response.data.session.location_lng != null) {
          setUserLocation([Number(response.data.session.location_lat), Number(response.data.session.location_lng)])
        }
      })
      .catch((error) => {
        if (!mounted) return
        toast.error(error.response?.data?.message || 'Unable to load result.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [sessionId])

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation([position.coords.latitude, position.coords.longitude])
        },
        () => {
          if (session?.location_lat != null && session?.location_lng != null) {
            setUserLocation([Number(session.location_lat), Number(session.location_lng)])
          }
        },
        { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 },
      )
    }
  }, [session])

  useEffect(() => {
    const loadCenters = async () => {
      try {
        const response = await apiClient.get('/rural/centers', {
          params: userLocation
            ? { latitude: userLocation[0], longitude: userLocation[1], limit: 6 }
            : { limit: 6 },
        })
        setCenters(response.data.centers || [])
      } catch {
        setCenters([])
      }
    }

    loadCenters()
  }, [userLocation])

  const severity = analysis?.severity || 'low'
  const score = analysis?.score || 0
  const sessionLabel = session?.patient_name || location.state?.patient_name || lastAnalysis?.patient_name || 'Triage session'

  const meter = useMemo(() => {
    const value = Math.max(0, Math.min(100, score))
    return {
    background: `conic-gradient(#0f172a ${value * 3.6}deg, rgba(148,163,184,0.18) 0deg)`,
    }
  }, [score])

  const downloadPdf = async () => {
    if (!sessionId) {
      toast.error('Save or sync the session first to download a PDF report.')
      return
    }

    setDownloadLoading(true)
    try {
      const response = await apiClient.get(`/reports/${sessionId}/pdf`, {
        responseType: 'blob',
      })
      const fileUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }))
      const anchor = document.createElement('a')
      anchor.href = fileUrl
      anchor.download = `medifirst-triage-report-${sessionId}.pdf`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.URL.revokeObjectURL(fileUrl)
      toast.success('PDF report downloaded.')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to generate PDF.')
    } finally {
      setDownloadLoading(false)
    }
  }

  if (loading && !analysis) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-slate-950" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(14,165,233,0.12),_transparent_30%),linear-gradient(180deg,_#f8fafc,_#eef2ff)] pb-10">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-slate-700 transition hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">{t(language, 'result')}</p>
              <h1 className="text-xl font-semibold text-slate-950">{sessionLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {analysis && <SeverityBadge severity={severity} />}
            <button
              onClick={downloadPdf}
              disabled={!sessionId || downloadLoading}
              className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {downloadLoading ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {t(language, 'downloadPdf')}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 md:px-8">
        {analysis?.severity === 'emergency' && (
          <div className="mb-6 rounded-[1.75rem] border border-red-200 bg-red-50 p-5">
            <div className="flex items-center gap-3 text-red-700">
              <ShieldAlert className="h-5 w-5" />
              <p className="text-sm font-semibold">{t(language, 'emergencyAlert')}</p>
            </div>
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
          <section className="space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                <div className="flex items-center gap-5">
                  <div
                    className="flex h-40 w-40 items-center justify-center rounded-full p-4"
                    style={meter}
                  >
                    <div className="flex h-full w-full items-center justify-center rounded-full bg-white text-center shadow-inner">
                      <div>
                        <p className="text-4xl font-black text-slate-950">{score}</p>
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Risk score</p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Assessment summary</p>
                    <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
                      {analysis?.risk_summary || 'Assessment loaded successfully.'}
                    </h2>
                    <p className="mt-3 max-w-xl text-sm leading-6 text-slate-500">
                      {analysis?.assistant_message ||
                        'This triage focuses on urgency and next steps rather than diagnosis.'}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">
                  Extracted symptoms
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {(analysis?.extracted_symptoms || []).length ? (
                    analysis.extracted_symptoms.map((symptom) => (
                      <span
                        key={symptom}
                        className="rounded-full bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700"
                      >
                        {symptom.replace(/_/g, ' ')}
                      </span>
                    ))
                  ) : (
                    <p className="text-sm text-slate-500">No symptoms extracted yet.</p>
                  )}
                </div>
              </div>

              <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">
                  Follow-up question
                </p>
                <p className="mt-4 text-sm leading-6 text-slate-600">
                  {analysis?.follow_up_question || 'No follow-up question is required right now.'}
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">
                  {t(language, 'recommendations')}
                </p>
                <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-600">
                  {(analysis?.recommendations || []).map((item) => (
                    <li key={item} className="flex gap-3">
                      <span className="mt-1 h-2 w-2 rounded-full bg-slate-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">
                  {t(language, 'precautions')}
                </p>
                <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-600">
                  {(analysis?.precautions || []).map((item) => (
                    <li key={item} className="flex gap-3">
                      <span className="mt-1 h-2 w-2 rounded-full bg-emerald-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">
                    {t(language, 'nearbyCenters')}
                  </p>
                  <h3 className="mt-2 text-xl font-semibold text-slate-950">Leaflet map and care options</h3>
                </div>
                <MapPin className="h-6 w-6 text-slate-400" />
              </div>
              <div className="mt-5">
                <NearbyCentersMap centers={centers} userLocation={userLocation} />
              </div>
            </div>

            <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Nearby options</p>
                  <h3 className="mt-2 text-xl font-semibold text-slate-950">OpenStreetMap-friendly list</h3>
                </div>
                <Navigation className="h-6 w-6 text-slate-400" />
              </div>

              <div className="mt-5 space-y-3">
                {centers.length ? (
                  centers.map((center) => {
                    const osmLink = `https://www.openstreetmap.org/?mlat=${center.latitude}&mlon=${center.longitude}#map=15/${center.latitude}/${center.longitude}`
                    return (
                      <div key={`${center.name}-${center.latitude}`} className="rounded-2xl bg-slate-50 p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="font-semibold text-slate-950">{center.name}</p>
                            <p className="mt-1 text-sm text-slate-500">{center.type}</p>
                            {center.address && <p className="mt-1 text-sm text-slate-500">{center.address}</p>}
                          </div>
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm">
                            {center.distance_km} km
                          </span>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                          <a
                            href={osmLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Open in OSM
                          </a>
                          {center.phone && (
                            <a
                              href={`tel:${center.phone}`}
                              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                              Call
                            </a>
                          )}
                        </div>
                      </div>
                    )
                  })
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
                    Nearby centers will appear once location access is available.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-[2rem] border border-slate-200 bg-slate-950 p-5 text-white shadow-2xl shadow-slate-300/40">
              <div className="flex items-center gap-3">
                <Smartphone className="h-5 w-5 text-emerald-300" />
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Rural guidance</p>
              </div>
              <p className="mt-4 text-lg font-semibold">
                Use the PDF report, show it to a health worker, or save it in your local language for the next visit.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  onClick={downloadPdf}
                  disabled={!sessionId || downloadLoading}
                  className="rounded-full bg-white px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t(language, 'downloadPdf')}
                </button>
                <Link
                  to="/chat"
                  className="rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  New triage
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>

    </div>
  )
}

export default Result
