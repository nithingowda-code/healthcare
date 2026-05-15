import React from 'react'
import { motion } from 'framer-motion'
import { Accessibility, Languages, SlidersHorizontal } from 'lucide-react'
import useStore from '../store/useStore'
import { languageOptions, t } from '../lib/i18n'

const RuralModeToggle = () => {
  const { isRuralMode, toggleRuralMode, language, setLanguage } = useStore()

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-3">
      <div className="rounded-[1.5rem] border border-slate-200 bg-white/95 p-3 shadow-2xl backdrop-blur">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
          <SlidersHorizontal className="h-4 w-4" />
          {t(language, 'ruralMode')}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleRuralMode}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
              isRuralMode ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Accessibility className="h-4 w-4" />
            {isRuralMode ? 'Standard' : 'Rural'}
          </button>

          <select
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            className="h-12 rounded-2xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 outline-none transition focus:border-slate-400"
          >
            {languageOptions.map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="inline-flex items-center gap-2 self-end rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-600 shadow-lg"
      >
        <Languages className="h-4 w-4 text-slate-400" />
        {t(language, 'lowDataMode')}
      </motion.div>
    </div>
  )
}

export default RuralModeToggle

