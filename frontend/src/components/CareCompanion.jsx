import React from 'react'
import { motion } from 'framer-motion'
import { HeartPulse, Sparkles, ShieldCheck } from 'lucide-react'
import useStore from '../store/useStore'
import { t } from '../lib/i18n'

const tips = [
  'Describe the symptom in your own words.',
  'Use the body map if the pain is localised.',
  'If breathing is difficult, treat it as urgent.',
]

const CareCompanion = ({ compact = false }) => {
  const { language } = useStore()

  return (
    <div className="rounded-[2rem] border border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-5 text-white shadow-xl">
      <div className="mb-4 flex items-start justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-slate-400">{t(language, 'quickTips')}</p>
          <h3 className="mt-2 text-xl font-semibold">Aira, your care companion</h3>
        </div>
        <div className="rounded-2xl bg-white/10 p-3">
          <HeartPulse className="h-5 w-5 text-emerald-300" />
        </div>
      </div>

      <div className="space-y-3">
        {tips.slice(0, compact ? 2 : 3).map((tip) => (
          <motion.div
            key={tip}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-start gap-3 rounded-2xl bg-white/8 px-4 py-3 text-sm text-slate-100"
          >
            <Sparkles className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-300" />
            <span>{tip}</span>
          </motion.div>
        ))}
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-full bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200">
        <ShieldCheck className="h-4 w-4" />
        {t(language, 'notDiagnosis')}
      </div>
    </div>
  )
}

export default CareCompanion

