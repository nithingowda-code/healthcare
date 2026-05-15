import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  Brain,
  Camera,
  ChevronDown,
  Paperclip,
  Send,
  Sparkles,
  Syringe,
  UserRound,
} from 'lucide-react'
import toast from 'react-hot-toast'

import apiClient from '../api/apiClient'
import useStore from '../store/useStore'
import { analyzeLocally } from '../lib/localTriage'
import { t } from '../lib/i18n'
import ChatBubble from '../components/ChatBubble'
import EmergencyAlert from '../components/EmergencyAlert'
import SeverityBadge from '../components/SeverityBadge'
import CareCompanion from '../components/CareCompanion'
import VoiceAssistant from '../components/VoiceAssistant'

const BODY_PARTS = [
  { id: 'head', label: 'Head' },
  { id: 'chest', label: 'Chest' },
  { id: 'stomach', label: 'Stomach' },
  { id: 'left arm', label: 'Left arm' },
  { id: 'right arm', label: 'Right arm' },
  { id: 'left leg', label: 'Left leg' },
  { id: 'right leg', label: 'Right leg' },
]

const QUICK_PROMPTS = ['Fever', 'Headache', 'Stomach pain', 'Breathlessness', 'Chest pain']

const createMessage = (role, text, extras = {}) => ({
  id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
  role,
  text,
  timestamp: new Date().toISOString(),
  ...extras,
})

const normalizeResponse = (responseData) => responseData.analysis || responseData

const TriageChat = () => {
  const navigate = useNavigate()
  const scrollRef = useRef(null)
  const fileInputRef = useRef(null)
  const [messages, setMessages] = useState([
    createMessage(
      'assistant',
      "Hi, I'm MediFirst. Tell me what you are feeling, and I will help you judge urgency without trying to diagnose you.",
    ),
  ])
  const [input, setInput] = useState('')
  const [profile, setProfile] = useState({ name: '', age: '', gender: '', duration: '' })
  const [attachments, setAttachments] = useState([])
  const [currentAnalysis, setCurrentAnalysis] = useState(null)
  const [currentSessionId, setCurrentSessionId] = useState(null)
  const [thinking, setThinking] = useState(false)
  const [showBodyMap, setShowBodyMap] = useState(false)
  const [emergencyOpen, setEmergencyOpen] = useState(false)

  const { user, language, setLastAnalysis, queuePendingSubmission, isOffline } = useStore()

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, thinking])

  const sendToTriage = async (textOverride = '') => {
    const finalText = (textOverride || input).trim()
    if (!finalText && !attachments.length) {
      return
    }

    const userText = finalText
    const userMessage = createMessage('user', userText, {
      attachments,
    })
    const nextConversation = [...messages, userMessage]
    const payload = {
      message: userText,
      patient_name: profile.name || user?.name || '',
      age: Number(profile.age) || 0,
      gender: profile.gender,
      duration: profile.duration,
      language,
      conversation: nextConversation.map((entry) => ({
        role: entry.role,
        text: entry.text,
      })),
      attachments: attachments.map((attachment) => ({
        name: attachment.name,
        type: attachment.type,
      })),
      source: 'chat',
      session_id: currentSessionId || undefined,
    }

    setMessages(nextConversation)
    setInput('')
    setAttachments([])
    setThinking(true)

    let analysis
    let sessionId = currentSessionId

    try {
      if (isOffline) {
        throw new Error('offline')
      }
      const response = await apiClient.post('/triage/analyze', payload)
      analysis = normalizeResponse(response.data)
      sessionId = response.data.session_id || sessionId
    } catch (error) {
      analysis = analyzeLocally({
        message: userText,
        age: Number(profile.age) || 0,
        durationText: profile.duration,
      })
      queuePendingSubmission(payload)
      toast.success('Saved locally. It will sync when the network returns.')
    }

    const assistantText = analysis.assistant_message || analysis.assistantMessage || analysis.chat_reply
    const assistantMessage = createMessage('assistant', assistantText, { analysis })

    setThinking(false)
    setMessages((current) => [...current, assistantMessage])
    setCurrentAnalysis(analysis)
    setLastAnalysis({ ...analysis, session_id: sessionId || null, patient_name: profile.name || user?.name || '' })
    setCurrentSessionId(sessionId || null)

    if (analysis.severity === 'emergency') {
      setEmergencyOpen(true)
    }
  }

  const handleAttach = (event) => {
    const files = Array.from(event.target.files || [])
    if (!files.length) return
    setAttachments(
      files.map((file) => ({
        name: file.name,
        type: file.type,
        size: file.size,
        preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : '',
      })),
    )
  }

  const handleQuickPrompt = (prompt) => {
    setInput(prompt)
  }

  const handleBodyPartSelect = (part) => {
    setInput(`I have pain in my ${part.label.toLowerCase()}.`)
    setShowBodyMap(false)
  }

  const openResult = () => {
    if (!currentAnalysis) return
    navigate(currentSessionId ? `/result/${currentSessionId}` : '/result', {
      state: {
        analysis: currentAnalysis,
        sessionId: currentSessionId || null,
        conversation: messages,
        offline: isOffline,
        patient_name: profile.name || user?.name || '',
      },
    })
  }

  const bodyMap = (
    <div className="grid gap-3 sm:grid-cols-2">
      {BODY_PARTS.map((part) => (
        <button
          key={part.id}
          type="button"
          onClick={() => handleBodyPartSelect(part)}
          className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-left text-sm font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-white"
        >
          {part.label}
        </button>
      ))}
    </div>
  )

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(14,165,233,0.12),_transparent_32%),linear-gradient(180deg,_#f8fafc,_#eef2ff)]">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-slate-700 transition hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">MediFirst triage chat</p>
              <h1 className="text-xl font-semibold text-slate-950">Describe symptoms in your own words</h1>
            </div>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            {currentAnalysis && <SeverityBadge severity={currentAnalysis.severity} />}
            <button
              onClick={openResult}
              disabled={!currentAnalysis}
              className="rounded-full bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Open assessment
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
        <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
          <div ref={scrollRef} className="h-[calc(100vh-11rem)] overflow-y-auto px-4 py-5 md:px-6">
            <div className="space-y-4">
              {messages.map((message) => (
                <ChatBubble key={message.id} message={message} />
              ))}
              {thinking && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white">
                    <Brain className="h-5 w-5 text-slate-400" />
                  </div>
                  <div className="flex items-center gap-2 rounded-[1.5rem] rounded-tl-md bg-slate-950 px-4 py-3 text-white">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-white/80" />
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-white/60" />
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-white/40" />
                  </div>
                </motion.div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-200 bg-slate-50 px-4 py-4 md:px-6">
            <div className="mb-4 flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleQuickPrompt(prompt)}
                  className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                >
                  {prompt}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowBodyMap(true)}
                className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                Body map
              </button>
            </div>

            {attachments.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {attachments.map((attachment) => (
                  <span
                    key={`${attachment.name}-${attachment.size}`}
                    className="inline-flex items-center gap-2 rounded-full bg-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    {attachment.name}
                  </span>
                ))}
              </div>
            )}

            <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  value={profile.name}
                  onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))}
                  placeholder="Patient name"
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-slate-400"
                />
                <input
                  value={profile.age}
                  onChange={(event) => setProfile((current) => ({ ...current, age: event.target.value }))}
                  placeholder="Age"
                  type="number"
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-slate-400"
                />
                <select
                  value={profile.gender}
                  onChange={(event) => setProfile((current) => ({ ...current, gender: event.target.value }))}
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-slate-400"
                >
                  <option value="">Gender</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-12 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Camera className="mr-2 h-4 w-4" />
                  Image
                </button>
                <button
                  type="button"
                  onClick={() => setShowBodyMap((current) => !current)}
                  className="inline-flex h-12 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Syringe className="mr-2 h-4 w-4" />
                  {showBodyMap ? 'Hide' : 'Body'}
                </button>
                <button
                  type="button"
                  onClick={() => sendToTriage()}
                  disabled={thinking || (!input.trim() && !attachments.length)}
                  className="inline-flex h-12 items-center justify-center rounded-2xl bg-slate-950 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="mr-2 h-4 w-4" />
                  {t(language, 'send')}
                </button>
              </div>
            </div>

            <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_auto]">
              <textarea
                rows={3}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Type the symptom details here..."
                className="w-full rounded-[1.5rem] border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-slate-400"
              />
              <div className="lg:self-stretch">
                <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleAttach} className="hidden" />
                <VoiceAssistant
                  language={language}
                  compact
                  onTranscript={(text) => setInput((current) => (current ? `${current} ${text}` : text))}
                />
              </div>
            </div>
          </div>
        </section>

        <aside className="space-y-6">
          <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <UserRound className="h-5 w-5 text-slate-400" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Current intake</p>
                <h2 className="mt-1 text-lg font-semibold text-slate-950">Profile and triage summary</h2>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-sm text-slate-600">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="font-semibold text-slate-900">Duration</p>
                <input
                  value={profile.duration}
                  onChange={(event) => setProfile((current) => ({ ...current, duration: event.target.value }))}
                  placeholder="e.g. 2 days, 1 week"
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none"
                />
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="font-semibold text-slate-900">Assistant guidance</p>
                <p className="mt-2 leading-6 text-slate-500">
                  Use the body map and images when useful. If you mention chest pain, breathlessness, seizure, or
                  unconsciousness, emergency detection will override the score.
                </p>
              </div>
            </div>
          </div>

          {currentAnalysis && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-[2rem] border border-slate-200 bg-slate-950 p-6 text-white shadow-2xl shadow-slate-300/40"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Latest assessment</p>
                  <h3 className="mt-2 text-2xl font-black">Risk {currentAnalysis.score}/100</h3>
                </div>
                <SeverityBadge severity={currentAnalysis.severity} />
              </div>

              <p className="mt-4 text-sm leading-6 text-slate-300">{currentAnalysis.risk_summary}</p>

              <div className="mt-5 space-y-3">
                <div className="rounded-2xl bg-white/5 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Recommendations</p>
                  <ul className="mt-3 space-y-2 text-sm text-slate-200">
                    {currentAnalysis.recommendations?.slice(0, 3).map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl bg-white/5 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Follow-up</p>
                  <p className="mt-3 text-sm leading-6 text-slate-200">
                    {currentAnalysis.follow_up_question || 'No additional question is required right now.'}
                  </p>
                </div>
              </div>

              <button
                onClick={openResult}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-100"
              >
                Open assessment
              </button>
            </motion.div>
          )}

          <CareCompanion />
        </aside>
      </div>

      <AnimatePresence>
        {showBodyMap && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ y: 20, scale: 0.98 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 20, scale: 0.98 }}
              className="w-full max-w-2xl rounded-[2rem] border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Body map</p>
                  <h3 className="mt-2 text-xl font-semibold text-slate-950">Select the painful area</h3>
                </div>
                <button
                  onClick={() => setShowBodyMap(false)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  <ChevronDown className="h-4 w-4 rotate-180" />
                </button>
              </div>
              {bodyMap}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <EmergencyAlert isOpen={emergencyOpen} onClose={() => setEmergencyOpen(false)} analysis={currentAnalysis} />
    </div>
  )
}

export default TriageChat
