import React from 'react'
import { motion } from 'framer-motion'
import { AlertCircle, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react'
import useStore from '../store/useStore'
import { t } from '../lib/i18n'

const severityConfig = {
  low: {
    labelKey: 'low',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    icon: CheckCircle2,
  },
  moderate: {
    labelKey: 'moderate',
    className: 'border-amber-200 bg-amber-50 text-amber-700',
    icon: AlertTriangle,
  },
  high: {
    labelKey: 'high',
    className: 'border-rose-200 bg-rose-50 text-rose-700',
    icon: AlertCircle,
  },
  emergency: {
    labelKey: 'emergency',
    className: 'border-red-200 bg-red-600 text-white',
    icon: ShieldAlert,
  },
}

const SeverityBadge = ({ severity = 'low', className = '' }) => {
  const { language } = useStore()
  const config = severityConfig[severity] || severityConfig.low
  const Icon = config.icon

  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-sm ${config.className} ${className}`}
    >
      <Icon className="h-4 w-4" />
      {t(language, config.labelKey)}
    </motion.span>
  )
}

export default SeverityBadge

