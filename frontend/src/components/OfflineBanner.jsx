import React from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { WifiOff, RefreshCw, CloudOff } from 'lucide-react'
import toast from 'react-hot-toast'
import useStore from '../store/useStore'
import { t } from '../lib/i18n'

const OfflineBanner = () => {
  const { isOffline, pendingSubmissions, syncPendingSubmissions, language } = useStore()

  const handleSync = async () => {
    if (!pendingSubmissions.length) {
      return
    }
    await toast.promise(syncPendingSubmissions(), {
      loading: 'Syncing saved triage sessions...',
      success: 'Pending sessions synced successfully.',
      error: 'Sync failed. Please try again when the network stabilizes.',
    })
  }

  return (
    <AnimatePresence>
      {isOffline && (
        <motion.div
          initial={{ y: -48, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -48, opacity: 0 }}
          className="fixed left-0 right-0 top-0 z-[120] border-b border-amber-300 bg-amber-50/95 px-4 py-3 backdrop-blur"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 text-amber-950">
              <WifiOff className="h-5 w-5" />
              <div>
                <p className="font-semibold">{t(language, 'offline')}</p>
                <p className="text-sm text-amber-800">
                  {pendingSubmissions.length
                    ? `${pendingSubmissions.length} triage session${pendingSubmissions.length === 1 ? '' : 's'} waiting to sync`
                    : 'Offline mode is active. New triage drafts will stay on this device.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm">
                <CloudOff className="h-4 w-4" />
                Local queue
              </span>
              <button
                onClick={handleSync}
                disabled={!pendingSubmissions.length}
                className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw className="h-4 w-4" />
                {t(language, 'syncNow')}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default OfflineBanner

