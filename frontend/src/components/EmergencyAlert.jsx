import React from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, PhoneCall, MapPin, X } from 'lucide-react'
import useStore from '../store/useStore'
import { t } from '../lib/i18n'

const EmergencyAlert = ({ isOpen, onClose, analysis }) => {
  const { language } = useStore()

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ scale: 0.96, y: 24 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 24 }}
            className="w-full max-w-lg overflow-hidden rounded-[2rem] border border-rose-200 bg-white shadow-2xl"
          >
            <div className="relative overflow-hidden bg-gradient-to-br from-rose-600 to-red-600 px-6 py-7 text-white">
              <button onClick={onClose} className="absolute right-4 top-4 rounded-full bg-white/10 p-2 hover:bg-white/20">
                <X className="h-4 w-4" />
              </button>
              <div className="mb-4 inline-flex rounded-2xl bg-white/15 p-3">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <h2 className="text-2xl font-bold">{t(language, 'emergencyAlert')}</h2>
              <p className="mt-2 max-w-md text-sm text-white/90">
                {analysis?.assistant_message || 'Immediate medical attention is recommended.'}
              </p>
            </div>

            <div className="space-y-4 p-6">
              <div className="rounded-3xl bg-rose-50 p-4 text-sm text-slate-700">
                <p className="font-semibold text-rose-700">What to do now</p>
                <p className="mt-2">
                  Call emergency services, keep the patient seated or lying safely, and do not delay for a routine appointment.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <a
                  href="tel:108"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-700"
                >
                  <PhoneCall className="h-4 w-4" />
                  Call 108
                </a>
                <a
                  href="#nearby-centers"
                  onClick={(event) => {
                    event.preventDefault()
                    onClose?.()
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-50"
                >
                  <MapPin className="h-4 w-4" />
                  Find nearby care
                </a>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default EmergencyAlert

