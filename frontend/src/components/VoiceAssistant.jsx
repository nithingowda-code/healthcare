import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Mic, MicOff, Square, Volume2 } from 'lucide-react'

const getSpeechRecognition = () => window.SpeechRecognition || window.webkitSpeechRecognition

const VoiceAssistant = ({ onTranscript, language = 'en', compact = false }) => {
  const [isListening, setIsListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const recognitionRef = useRef(null)

  const supportsSpeechRecognition = typeof window !== 'undefined' && Boolean(getSpeechRecognition())

  useEffect(() => {
    if (!supportsSpeechRecognition) {
      return undefined
    }

    const SpeechRecognition = getSpeechRecognition()
    const recognition = new SpeechRecognition()
    recognition.lang = language === 'hi' ? 'hi-IN' : language === 'ta' ? 'ta-IN' : language === 'te' ? 'te-IN' : 'en-US'
    recognition.interimResults = true
    recognition.continuous = false

    recognition.onresult = (event) => {
      const result = Array.from(event.results)
        .map((entry) => entry[0]?.transcript || '')
        .join(' ')
        .trim()
      setTranscript(result)
      if (event.results[event.results.length - 1]?.isFinal) {
        onTranscript?.(result)
      }
    }

    recognition.onend = () => setIsListening(false)
    recognition.onerror = () => setIsListening(false)
    recognitionRef.current = recognition

    return () => {
      recognition.stop()
    }
  }, [language, onTranscript, supportsSpeechRecognition])

  const toggleListening = () => {
    if (!recognitionRef.current) {
      return
    }
    if (isListening) {
      recognitionRef.current.stop()
      setIsListening(false)
      return
    }
    setTranscript('')
    recognitionRef.current.start()
    setIsListening(true)
  }

  return (
    <div className={`rounded-[1.75rem] border border-slate-200 bg-white ${compact ? 'p-4' : 'p-5'} shadow-sm`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Voice input</p>
          <h3 className="mt-1 text-lg font-semibold text-slate-900">Speak your symptoms</h3>
        </div>
        <div className="rounded-2xl bg-slate-100 p-2 text-slate-600">
          <Volume2 className="h-4 w-4" />
        </div>
      </div>

      <button
        onClick={toggleListening}
        disabled={!supportsSpeechRecognition}
        className={`mt-4 inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
          isListening ? 'bg-rose-600 text-white hover:bg-rose-700' : 'bg-slate-950 text-white hover:bg-slate-800'
        } disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500`}
      >
        {isListening ? <Square className="h-4 w-4" /> : supportsSpeechRecognition ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
        {supportsSpeechRecognition ? (isListening ? 'Stop' : 'Speak') : 'Unsupported'}
      </button>

      <AnimatePresence>
        {transcript && (
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="mt-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-700"
          >
            {transcript}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

export default VoiceAssistant
