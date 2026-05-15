import React from 'react'
import { motion } from 'framer-motion'
import { Activity, CalendarClock, FileText } from 'lucide-react'
import SeverityBadge from './SeverityBadge'

const HealthTimeline = ({ sessions = [] }) => {
  const items = sessions.slice(0, 5)

  if (!items.length) {
    return (
      <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 text-slate-900">
          <Activity className="h-5 w-5 text-slate-400" />
          <h3 className="text-lg font-semibold">Recent triage history</h3>
        </div>
        <p className="mt-3 text-sm text-slate-500">No triage sessions yet.</p>
      </div>
    )
  }

  return (
    <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3 text-slate-900">
          <CalendarClock className="h-5 w-5 text-slate-400" />
          <h3 className="text-lg font-semibold">Recent triage history</h3>
        </div>
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Latest 5</span>
      </div>

      <div className="space-y-3">
        {items.map((session) => (
          <motion.div
            key={session.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4"
          >
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-400" />
                <p className="text-sm font-semibold text-slate-900">
                  {session.patient_name || session.user_name || 'Unnamed session'}
                </p>
              </div>
              <p className="text-xs text-slate-500">
                {session.symptoms_text || 'No symptom text captured'}
              </p>
              <p className="text-[11px] font-medium text-slate-400">
                {session.updated_at ? new Date(session.updated_at).toLocaleString() : ''}
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <SeverityBadge severity={session.severity || 'low'} />
              <span className="text-xs font-semibold text-slate-500">{session.score ?? 0}/100</span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

export default HealthTimeline

