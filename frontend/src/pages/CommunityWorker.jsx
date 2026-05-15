import React, { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  RotateCcw,
  ShieldAlert,
  Users,
  FileClock,
  Trash2,
} from 'lucide-react'
import toast from 'react-hot-toast'

import apiClient from '../api/apiClient'
import useStore from '../store/useStore'
import { analyzeLocally } from '../lib/localTriage'
import SeverityBadge from '../components/SeverityBadge'
import { t } from '../lib/i18n'

const createRow = () => ({
  id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
  name: '',
  age: '',
  gender: '',
  symptoms: '',
  duration: '',
})

const CommunityWorker = () => {
  const navigate = useNavigate()
  const { language, queuePendingSubmission } = useStore()
  const [patients, setPatients] = useState([createRow(), createRow()])
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)

  const summary = useMemo(
    () => ({
      total: results.length,
      emergency: results.filter((item) => item.severity === 'emergency').length,
      high: results.filter((item) => item.severity === 'high').length,
    }),
    [results],
  )

  const updatePatient = (id, field, value) => {
    setPatients((current) => current.map((patient) => (patient.id === id ? { ...patient, [field]: value } : patient)))
  }

  const addPatient = () => setPatients((current) => [...current, createRow()])
  const removePatient = (id) => setPatients((current) => current.filter((patient) => patient.id !== id))

  const analyzePatients = async () => {
    const payloads = patients
      .filter((patient) => patient.symptoms.trim())
      .map((patient) => ({
        patient_name: patient.name,
        age: Number(patient.age) || 0,
        gender: patient.gender,
        message: patient.symptoms,
        duration: patient.duration,
        language,
        source: 'worker_batch',
      }))

    if (!payloads.length) {
      toast.error('Add at least one symptom description before analyzing.')
      return
    }

    setLoading(true)
    try {
      let responseResults = []
      if (!navigator.onLine) {
        responseResults = payloads.map((payload) => {
          queuePendingSubmission(payload)
          const analysis = analyzeLocally({
            message: payload.message,
            age: payload.age,
            durationText: payload.duration,
          })
          return {
            session_id: null,
            analysis,
            severity: analysis.severity,
            score: analysis.score,
            assistant_message: analysis.assistant_message,
            recommendations: analysis.recommendations,
            precautions: analysis.precautions,
            patient_name: payload.patient_name,
          }
        })
      } else {
        const response = await apiClient.post('/triage/batch', { patients: payloads })
        responseResults = response.data.results || []
      }

      responseResults.sort(
        (left, right) =>
          Number(right.severity === 'emergency') - Number(left.severity === 'emergency') || right.score - left.score,
      )
      setResults(responseResults)
      toast.success('Batch triage completed.')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to analyze the current batch.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(249,115,22,0.09),_transparent_30%),linear-gradient(180deg,_#f8fafc,_#eef2ff)]">
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-8">
        <header className="flex flex-col gap-4 rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-slate-700 transition hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">MediFirst</p>
              <h1 className="text-2xl font-black tracking-tight text-slate-950">{t(language, 'startCommunity')}</h1>
              <p className="mt-1 text-sm text-slate-500">
                Screen multiple patients quickly and prioritise the highest-risk cases first.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={addPatient}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <Plus className="h-4 w-4" />
              {t(language, 'addPatient')}
            </button>
            <button
              onClick={analyzePatients}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )}
              {t(language, 'analyzeAll')}
            </button>
          </div>
        </header>

        <section className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            { label: 'Patients queued', value: patients.length, icon: Users, tone: 'bg-slate-950 text-white' },
            { label: 'Emergency hits', value: summary.emergency, icon: ShieldAlert, tone: 'bg-rose-600 text-white' },
            { label: 'High risk', value: summary.high, icon: FileClock, tone: 'bg-amber-500 text-white' },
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

        <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_0.95fr]">
          <section className="space-y-4">
            {patients.map((patient, index) => (
              <motion.div
                key={patient.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">
                      Patient {index + 1}
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-slate-950">
                      {patient.name || 'Unnamed patient'}
                    </h2>
                  </div>
                  <button
                    onClick={() => removePatient(patient.id)}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-slate-500 transition hover:bg-slate-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <input
                    value={patient.name}
                    onChange={(event) => updatePatient(patient.id, 'name', event.target.value)}
                    placeholder="Patient name"
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-slate-400"
                  />
                  <input
                    value={patient.age}
                    onChange={(event) => updatePatient(patient.id, 'age', event.target.value)}
                    type="number"
                    placeholder="Age"
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-slate-400"
                  />
                  <select
                    value={patient.gender}
                    onChange={(event) => updatePatient(patient.id, 'gender', event.target.value)}
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-slate-400"
                  >
                    <option value="">Gender</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="other">Other</option>
                  </select>
                  <input
                    value={patient.duration}
                    onChange={(event) => updatePatient(patient.id, 'duration', event.target.value)}
                    placeholder="Duration"
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-slate-400"
                  />
                </div>

                <textarea
                  value={patient.symptoms}
                  onChange={(event) => updatePatient(patient.id, 'symptoms', event.target.value)}
                  rows={4}
                  placeholder="Describe the symptoms clearly..."
                  className="mt-3 w-full rounded-[1.5rem] border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-slate-400"
                />
              </motion.div>
            ))}
          </section>

          <section className="space-y-4">
            <div className="rounded-[2rem] border border-slate-200 bg-slate-950 p-6 text-white shadow-2xl shadow-slate-300/40">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Prioritised output</p>
              <h2 className="mt-2 text-3xl font-black">Emergency cases rise to the top.</h2>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                This view helps a field worker screen several patients quickly and focus on the most urgent people first.
              </p>
            </div>

            <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Batch results</p>
                  <h3 className="mt-2 text-xl font-semibold text-slate-950">Sorted by urgency</h3>
                </div>
                <SeverityBadge severity={results[0]?.severity || 'low'} />
              </div>

              <div className="mt-5 space-y-3">
                {results.length ? (
                  results.map((result, index) => (
                    <div key={`${result.session_id || index}-${result.patient_name || index}`} className="rounded-2xl bg-slate-50 p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-semibold text-slate-950">{result.patient_name || `Patient ${index + 1}`}</p>
                          <p className="mt-1 text-sm text-slate-500">{result.assistant_message || result.analysis?.assistant_message}</p>
                        </div>
                        <SeverityBadge severity={result.severity || result.analysis?.severity || 'low'} />
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          onClick={() =>
                            navigate(result.session_id ? `/result/${result.session_id}` : '/result', {
                              state: {
                                analysis: result.analysis || result,
                                sessionId: result.session_id || null,
                                patient_name: result.patient_name,
                              },
                            })
                          }
                          className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                        >
                          Open result
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
                    Analyze the queued patients to see prioritised results here.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">{t(language, 'quickTips')}</p>
              <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-600">
                <li>Ask whether the patient can breathe, drink, and stand safely.</li>
                <li>Prioritise chest pain, breathlessness, seizure, and unconsciousness immediately.</li>
                <li>Use short questions and confirm duration for moderate symptoms.</li>
              </ul>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

export default CommunityWorker
