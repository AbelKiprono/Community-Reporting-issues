import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import {
  MapPin, ShieldCheck, Clock, ArrowRight, Activity,
  Camera, Brain, Users, CheckCircle2, Sparkles, TrendingUp,
} from 'lucide-react';

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.5, ease: [0.4, 0, 0.2, 1] },
  }),
};

export default function Home() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ total: 0, resolved: 0, resolutionRate: 0, last30Days: 0 });

  useEffect(() => {
    api.get('/issues/stats/public')
      .then((r) => setStats(r.data))
      .catch(() => {}); // silent — stats bar just stays at 0
  }, []);

  return (
    <div className="overflow-x-hidden">
      {/* ─── HERO SECTION ─── */}
      <section className="relative py-20 md:py-28 overflow-hidden">
        {/* Background gradient blobs */}
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-20 left-1/4 w-96 h-96 bg-brand-200/30 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-1/4 w-96 h-96 bg-indigo-300/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        </div>

        <div className="max-w-5xl mx-auto px-6 text-center">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            custom={0}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-50 text-brand-700 text-sm font-medium mb-8 border border-brand-200"
          >
            <Sparkles className="w-4 h-4" />
            AI-Powered · Serving Nyeri Town
          </motion.div>

          <motion.h1
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            custom={1}
            className="text-4xl md:text-6xl font-extrabold text-ink-900 tracking-tight leading-[1.1]"
          >
            Report community issues.{' '}
            <span className="bg-gradient-to-r from-brand-600 to-indigo-500 bg-clip-text text-transparent">
              Track their resolution.
            </span>
          </motion.h1>

          <motion.p
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            custom={2}
            className="mt-6 text-lg md:text-xl text-ink-600 max-w-2xl mx-auto"
          >
            A direct line to your ward administrator. Report infrastructure damage,
            security concerns, and public hazards. Powered by AI that prioritizes
            by urgency and detects duplicates automatically.
          </motion.p>

          <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            custom={3}
            className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            {user ? (
              user.role === 'citizen' ? (
                <>
                  <Link
                    to="/report"
                    className="group flex items-center gap-2 bg-brand-600 text-white px-8 py-3.5 rounded-xl font-semibold hover:bg-brand-700 transition-all shadow-level-2 hover:shadow-level-3 w-full sm:w-auto justify-center"
                  >
                    Report an Issue
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </Link>
                  <Link
                    to="/my-issues"
                    className="flex items-center gap-2 bg-white text-ink-800 border border-ink-200 px-8 py-3.5 rounded-xl font-semibold hover:bg-ink-50 hover:border-ink-300 transition-all w-full sm:w-auto justify-center"
                  >
                    View My Reports
                  </Link>
                </>
              ) : (
                <Link
                  to="/admin"
                  className="group flex items-center gap-2 bg-ink-900 text-white px-8 py-3.5 rounded-xl font-semibold hover:bg-ink-800 transition-all shadow-level-2 hover:shadow-level-3 w-full sm:w-auto justify-center"
                >
                  Admin Dashboard
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>
              )
            ) : (
              <>
                <Link
                  to="/register"
                  className="group flex items-center gap-2 bg-brand-600 text-white px-8 py-3.5 rounded-xl font-semibold hover:bg-brand-700 transition-all shadow-level-2 hover:shadow-level-3 w-full sm:w-auto justify-center"
                >
                  Get Started Free
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>
                <Link
                  to="/login"
                  className="flex items-center gap-2 bg-white text-ink-800 border border-ink-200 px-8 py-3.5 rounded-xl font-semibold hover:bg-ink-50 hover:border-ink-300 transition-all w-full sm:w-auto justify-center"
                >
                  Sign In
                </Link>
              </>
            )}
          </motion.div>
        </div>
      </section>

      {/* ─── LIVE STATS BAR ─── */}
      <section className="border-y border-ink-200 bg-white/60 backdrop-blur">
        <div className="max-w-5xl mx-auto px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-6">
          {[
            { label: 'Total Reports', value: stats.total, icon: MapPin, color: 'text-brand-600' },
            { label: 'Issues Resolved', value: stats.resolved, icon: CheckCircle2, color: 'text-success' },
            { label: 'Resolution Rate', value: `${stats.resolutionRate}%`, icon: TrendingUp, color: 'text-indigo-600' },
            { label: 'Last 30 Days', value: stats.last30Days, icon: Activity, color: 'text-warning' },
          ].map(({ label, value, icon: Icon, color }, i) => (
            <motion.div
              key={label}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
              custom={i}
              className="text-center"
            >
              <Icon className={`w-6 h-6 mx-auto mb-2 ${color}`} />
              <div className="text-3xl md:text-4xl font-bold text-ink-900">{value}</div>
              <div className="text-xs md:text-sm text-ink-500 font-medium mt-1">{label}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ─── HOW IT WORKS ─── */}
      <section className="py-20">
        <div className="max-w-5xl mx-auto px-6">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="text-center mb-14"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-ink-900">How it works</h2>
            <p className="text-ink-600 mt-3 max-w-xl mx-auto">Three simple steps from report to resolution.</p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              { icon: Camera, title: '1. Report', desc: 'Snap a photo, describe the issue. GPS captures the exact location automatically.', color: 'bg-brand-100 text-brand-600' },
              { icon: Brain, title: '2. AI Classifies', desc: 'Our AI predicts the category, urgency, and detects duplicates from similar reports.', color: 'bg-indigo-100 text-indigo-600' },
              { icon: CheckCircle2, title: '3. Track & Resolve', desc: 'Watch the status update in real time. Admin adds notes. You see the resolution.', color: 'bg-emerald-100 text-emerald-600' },
            ].map(({ icon: Icon, title, desc, color }, i) => (
              <motion.div
                key={title}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                custom={i}
                className="relative bg-white p-8 rounded-2xl border border-ink-200 shadow-level-1 hover:shadow-level-2 transition-shadow"
              >
                <div className={`w-14 h-14 rounded-xl flex items-center justify-center mb-5 ${color}`}>
                  <Icon className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-bold text-ink-900 mb-2">{title}</h3>
                <p className="text-ink-600 text-sm leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FEATURES GRID ─── */}
      <section className="py-20 bg-white border-y border-ink-200">
        <div className="max-w-5xl mx-auto px-6">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="text-center mb-14"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-ink-900">Built to make civic reporting effortless</h2>
            <p className="text-ink-600 mt-3 max-w-xl mx-auto">Every feature serves one goal: fast, transparent resolution.</p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: MapPin, title: 'Location Mapping', desc: 'Every report is geolocated and shown on a live admin map.' },
              { icon: Activity, title: 'AI Urgency Ranking', desc: 'TF-IDF + SVM classifiers score each report and sort by impact.' },
              { icon: Camera, title: 'Image Recognition', desc: 'CLIP zero-shot classification from OpenAI detects duplicates automatically.' },
              { icon: ShieldCheck, title: 'Safety Overrides', desc: 'Life-threatening reports bypass ML and are marked urgent immediately.' },
              { icon: Users, title: 'Community Upvotes', desc: 'Citizens upvote issues they care about — the best rise to the top.' },
              { icon: CheckCircle2, title: 'Transparent Tracking', desc: 'Every status change is logged with a timestamp. Full accountability.' },
            ].map(({ icon: Icon, title, desc }, i) => (
              <motion.div
                key={title}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                custom={i}
                className="group bg-white p-6 rounded-2xl border border-ink-200 hover:border-brand-300 hover:shadow-level-2 transition-all cursor-default"
              >
                <div className="w-11 h-11 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center mb-4 group-hover:bg-brand-600 group-hover:text-white transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-ink-900 mb-1.5">{title}</h3>
                <p className="text-ink-600 text-sm leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── TRUST / AI SECTION ─── */}
      <section className="py-20">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-ink-900 text-white text-xs font-semibold mb-6">
              <Brain className="w-3.5 h-3.5" /> POWERED BY AI
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-ink-900">
              Real machine learning, not a keyword lookup.
            </h2>
            <p className="text-ink-600 mt-4 text-lg">
              Two trained models work in parallel — a TF-IDF + Linear SVM text classifier
              and OpenAI's CLIP vision model. A rule-based safety override catches
              life-critical reports before they reach the queue.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-xs">
              {['TF-IDF', 'Linear SVM', 'CLIP (ViT-B/32)', 'Cosine Similarity', 'Safety Overrides'].map((t) => (
                <span key={t} className="px-3 py-1.5 bg-white border border-ink-200 rounded-full font-medium text-ink-700">
                  {t}
                </span>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ─── FINAL CTA ─── */}
      <section className="py-20">
        <div className="max-w-4xl mx-auto px-6">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="relative overflow-hidden bg-gradient-to-br from-brand-600 to-indigo-600 rounded-3xl p-10 md:p-16 text-center text-white shadow-level-3"
          >
            <div className="absolute -top-20 -right-20 w-64 h-64 bg-white/10 rounded-full blur-2xl" />
            <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-white/10 rounded-full blur-2xl" />

            <div className="relative">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">
                Ready to make Nyeri better?
              </h2>
              <p className="text-brand-100 text-lg mb-8 max-w-lg mx-auto">
                Join citizens who are already using their voice to improve the community.
              </p>
              <Link
                to={user ? (user.role === 'admin' ? '/admin' : '/report') : '/register'}
                className="inline-flex items-center gap-2 bg-white text-brand-700 px-8 py-3.5 rounded-xl font-semibold hover:bg-ink-50 transition-all shadow-lg hover:shadow-xl group"
              >
                {user ? 'Continue' : 'Create Free Account'}
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}