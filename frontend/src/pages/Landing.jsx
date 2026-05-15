import React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Brain,
  HeartPulse,
  MapPinned,
  Mic,
  ShieldCheck,
  Smartphone,
  WifiOff,
  Users,
} from 'lucide-react'

import useStore from '../store/useStore'
import { t } from '../lib/i18n'
import CareCompanion from '../components/CareCompanion'
import SeverityBadge from '../components/SeverityBadge'

const features = [
  {
    icon: Brain,
    title: 'Intelligent triage',
    description: 'Chat-based symptom collection with local NLP, severity scoring, and follow-up questions.',
  },
  {
    icon: WifiOff,
    title: 'Offline first',
    description: 'Save pending assessments locally and sync them when connectivity returns.',
  },
  {
    icon: MapPinned,
    title: 'Nearby healthcare centers',
    description: 'OpenStreetMap + Leaflet help patients find practical care nearby without paid APIs.',
  },
  {
    icon: Mic,
    title: 'Voice and mobile friendly',
    description: 'Speak symptoms naturally, use larger rural controls, and keep the flow simple on small screens.',
  },
]

const steps = [
  { title: 'Describe symptoms', copy: 'Use chat, voice, or body-area shortcuts to begin.' },
  { title: 'Assess urgency', copy: 'Local ML and emergency rules estimate risk quickly.' },
  { title: 'Act confidently', copy: 'See precautions, nearby centers, and a downloadable PDF report.' },
]

const Landing = () => {
  const { token, language } = useStore()

  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(20,184,166,0.18),_transparent_32%),radial-gradient(circle_at_top_right,_rgba(59,130,246,0.12),_transparent_28%),linear-gradient(180deg,_#f8fafc,_#eef2ff)]">
      <div className="absolute -left-24 top-24 h-64 w-64 rounded-full bg-emerald-200/30 blur-3xl" />
      <div className="absolute -right-20 top-16 h-72 w-72 rounded-full bg-sky-200/30 blur-3xl" />

      <header className="mx-auto flex max-w-7xl items-center justify-between px-4 py-6 md:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-lg shadow-slate-950/20">
            <HeartPulse className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">{t(language, 'appName')}</p>
            <h1 className="text-lg font-semibold text-slate-950">MediFirst</h1>
          </div>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 shadow-sm">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Rural-ready triage
          </span>
          <Link
            to={token ? '/dashboard' : '/auth'}
            className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            {token ? t(language, 'dashboard') : t(language, 'startTriaging')}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-10 px-4 pb-16 pt-6 md:grid-cols-[1.1fr_0.9fr] md:px-8 md:pt-10">
        <section className="space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-4 py-2 text-xs font-semibold text-emerald-700 shadow-sm"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            AI-powered healthcare accessibility for rural and mobile-first workflows
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}>
            <h2 className="max-w-3xl text-5xl font-black leading-[1.02] tracking-tight text-slate-950 md:text-7xl">
              Triage symptoms with confidence, not guesswork.
            </h2>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600 md:text-xl">
              MediFirst helps patients, families, and community workers assess urgency, catch emergency warning signs,
              and find nearby care quickly using a simple offline-friendly workflow.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16 }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <Link
              to={token ? '/dashboard' : '/auth'}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-950 px-6 py-4 text-base font-semibold text-white transition hover:bg-slate-800"
            >
              {token ? 'Open dashboard' : t(language, 'startTriaging')}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#features"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-6 py-4 text-base font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-50"
            >
              Explore features
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24 }}
            className="grid gap-4 sm:grid-cols-3"
          >
            {[
              ['4 languages', 'English, Hindi, Tamil, Telugu'],
              ['Offline queue', 'Store drafts locally when the network drops'],
              ['Emergency override', 'Chest pain, breathlessness, seizure, and more'],
            ].map(([title, copy]) => (
              <div key={title} className="rounded-[1.5rem] border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-sm font-semibold text-slate-950">{title}</p>
                <p className="mt-2 text-sm leading-6 text-slate-500">{copy}</p>
              </div>
            ))}
          </motion.div>
        </section>

        <section className="space-y-5">
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="overflow-hidden rounded-[2rem] border border-white/70 bg-white p-5 shadow-2xl shadow-slate-200/70"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.26em] text-slate-400">Live triage preview</p>
                <h3 className="mt-2 text-2xl font-semibold text-slate-950">MediFirst Care Companion</h3>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
                  A calm assistant for symptom collection, accessibility, and practical next steps.
                </p>
              </div>
              <SeverityBadge severity="moderate" />
            </div>

            <div className="mt-5 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="rounded-[1.5rem] bg-slate-950 p-5 text-white">
                <div className="flex items-center gap-3">
                  <Users className="h-5 w-5 text-emerald-300" />
                  <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-300">Community ready</p>
                </div>
                <p className="mt-4 text-3xl font-black">Fast triage for rural settings</p>
                <p className="mt-3 text-sm leading-6 text-slate-300">
                  Use the same workflow for single patients or quick screening sessions in the field.
                </p>
                <div className="mt-6 grid grid-cols-2 gap-3 text-xs font-semibold text-slate-300">
                  <div className="rounded-2xl bg-white/5 p-3">Mobile-friendly</div>
                  <div className="rounded-2xl bg-white/5 p-3">Low-data mode</div>
                  <div className="rounded-2xl bg-white/5 p-3">PDF reports</div>
                  <div className="rounded-2xl bg-white/5 p-3">Leaflet maps</div>
                </div>
              </div>
              <CareCompanion compact />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18 }}
            className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <Smartphone className="h-5 w-5 text-slate-400" />
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">Built for phones</p>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {steps.map((step, index) => (
                <div key={step.title} className="rounded-[1.4rem] border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-slate-950 text-sm font-bold text-white">
                    0{index + 1}
                  </div>
                  <h4 className="text-sm font-semibold text-slate-950">{step.title}</h4>
                  <p className="mt-2 text-sm leading-6 text-slate-500">{step.copy}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </section>
      </main>

      <section id="features" className="mx-auto max-w-7xl px-4 pb-20 md:px-8">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {features.map((feature, index) => {
            const Icon = feature.icon
            return (
              <motion.article
                key={feature.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.04 }}
                className="rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="mb-4 inline-flex rounded-2xl bg-slate-950 p-3 text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-semibold text-slate-950">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">{feature.description}</p>
              </motion.article>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export default Landing

