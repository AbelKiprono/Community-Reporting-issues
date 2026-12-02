import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api, { imageUrl } from '../api/axios';
import { format, formatDistanceToNow } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import {
  MapPin, Clock, ArrowRight, ThumbsUp, Loader2, Search,
  ChevronDown, CheckCircle2, Circle, Filter, Sparkles,
} from 'lucide-react';

const STATUS_STYLES = {
  pending:     { badge: 'bg-amber-100 text-amber-800 border-amber-200',   dot: 'bg-amber-500' },
  in_progress: { badge: 'bg-blue-100 text-blue-800 border-blue-200',     dot: 'bg-blue-500' },
  acted_on:    { badge: 'bg-emerald-100 text-emerald-800 border-emerald-200', dot: 'bg-emerald-500' },
  not_done:    { badge: 'bg-zinc-100 text-zinc-800 border-zinc-200',     dot: 'bg-zinc-500' },
};

const STATUS_LABELS = {
  pending: 'Pending',
  in_progress: 'In Progress',
  acted_on: 'Resolved',
  not_done: 'Not Done',
};

const FILTERS = [
  { key: 'all',         label: 'All' },
  { key: 'pending',     label: 'Pending' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'acted_on',    label: 'Resolved' },
  { key: 'not_done',    label: 'Not Done' },
];

export default function MyIssues() {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [upvoting, setUpvoting] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [expandedHistory, setExpandedHistory] = useState({});
  const [historyCache, setHistoryCache] = useState({});

  useEffect(() => {
    api.get('/issues/my')
      .then(r => setIssues(r.data))
      .catch(err => {
        console.error('Failed to load issues:', err);
        toast.error('Failed to load your reports');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleUpvote = async (issueId) => {
    setUpvoting(issueId);
    try {
      const res = await api.post(`/issues/${issueId}/upvote`);
      setIssues(prev =>
        prev.map(iss =>
          iss.id === issueId
            ? {
                ...iss,
                upvotes: res.data.upvotes,
                hasUpvoted: res.data.hasUpvoted,
                urgencyScore: res.data.urgencyScore,
              }
            : iss
        )
      );
      if (res.data.action === 'added') {
        toast.success('Upvote added — this issue just got more visibility!');
      } else {
        toast('Upvote removed', { description: 'You can upvote again anytime.' });
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Upvote failed');
    } finally {
      setUpvoting(null);
    }
  };

  const toggleHistory = async (issueId) => {
    const next = !expandedHistory[issueId];
    setExpandedHistory({ ...expandedHistory, [issueId]: next });
    if (next && !historyCache[issueId]) {
      try {
        const res = await api.get(`/issues/${issueId}/history`);
        setHistoryCache({ ...historyCache, [issueId]: res.data });
      } catch (err) {
        toast.error('Failed to load history');
      }
    }
  };

  const filtered = useMemo(() => {
    return issues.filter(i => {
      if (filter !== 'all' && i.status !== filter) return false;
      if (search && !i.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [issues, filter, search]);

  if (loading) {
    return (
      <div className="p-12 text-center">
        <Loader2 className="w-8 h-8 text-brand-600 mx-auto animate-spin" />
        <p className="text-ink-500 mt-4">Loading your reports...</p>
      </div>
    );
  }

  if (!issues.length) {
    return (
      <div className="text-center py-20 bg-white rounded-2xl border border-ink-200 shadow-level-1 max-w-2xl mx-auto">
        <div className="w-16 h-16 bg-brand-50 rounded-full flex items-center justify-center mx-auto mb-4">
          <MapPin className="w-8 h-8 text-brand-600" />
        </div>
        <h3 className="text-xl font-bold text-ink-900">No reports yet</h3>
        <p className="text-ink-600 mt-2 mb-6 max-w-sm mx-auto">
          Help improve Nyeri Town by reporting your first issue. It takes less than a minute.
        </p>
        <Link
          to="/report"
          className="inline-flex items-center gap-2 bg-brand-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-brand-700 transition-colors shadow-level-2"
        >
          Create your first report <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-ink-900">My Reports</h1>
          <p className="text-ink-600 mt-1">Track the progress of issues you've submitted.</p>
        </div>
        <Link
          to="/report"
          className="inline-flex items-center justify-center gap-2 bg-brand-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-brand-700 transition-colors shadow-level-1 self-start md:self-auto"
        >
          New Report <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Filter tabs + search */}
      <div className="bg-white rounded-2xl border border-ink-200 p-2 mb-6 flex flex-col md:flex-row gap-2 shadow-level-1">
        <div className="flex gap-1 overflow-x-auto">
          {FILTERS.map(f => {
            const count = f.key === 'all'
              ? issues.length
              : issues.filter(i => i.status === f.key).length;
            return (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  filter === f.key
                    ? 'bg-brand-600 text-white'
                    : 'text-ink-600 hover:bg-ink-100'
                }`}
              >
                {f.label}
                <span className={`ml-2 text-xs ${filter === f.key ? 'text-brand-100' : 'text-ink-400'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="relative md:ml-auto md:min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search your reports..."
            className="w-full pl-9 pr-3 py-2 bg-ink-50 border border-ink-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
          />
        </div>
      </div>

      {/* Empty state for filter */}
      {filtered.length === 0 && (
        <div className="text-center py-16 bg-white rounded-2xl border border-ink-200">
          <Filter className="w-10 h-10 text-ink-300 mx-auto mb-3" />
          <p className="text-ink-600">No reports match this filter.</p>
          <button
            onClick={() => { setFilter('all'); setSearch(''); }}
            className="mt-3 text-sm text-brand-600 font-medium hover:underline"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Issues list */}
      <div className="space-y-4">
        <AnimatePresence>
          {filtered.map((i, idx) => {
            const statusStyle = STATUS_STYLES[i.status];
            const isExpanded = expandedHistory[i.id];
            const history = historyCache[i.id];

            return (
              <motion.div
                key={i.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.05, 0.3), duration: 0.35 }}
                className="bg-white rounded-2xl border border-ink-200 shadow-level-1 hover:shadow-level-2 transition-shadow overflow-hidden"
              >
                <div className="p-5 flex flex-col md:flex-row gap-5">
                  {/* Image */}
                  <div className="w-full md:w-44 h-32 bg-ink-100 rounded-xl overflow-hidden shrink-0 flex items-center justify-center relative">
                    {i.imageUrl ? (
                      <img src={imageUrl(i.imageUrl)} alt={i.title} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs text-ink-400">No photo</span>
                    )}
                    <div className={`absolute top-2 right-2 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border ${statusStyle.badge}`}>
                      {STATUS_LABELS[i.status]}
                    </div>
                  </div>

                  {/* Content */}
                  <div className="flex-1 flex flex-col justify-between min-w-0">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h3 className="font-bold text-ink-900 text-lg truncate">{i.title}</h3>
                          <div className="flex items-center gap-3 text-xs text-ink-500 mt-1 flex-wrap">
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {i.addressText || (i.lat != null && i.lng != null
                                ? `${i.lat.toFixed(3)}, ${i.lng.toFixed(3)}`
                                : 'Location unavailable')}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {format(new Date(i.createdAt), 'MMM d, yyyy')}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-medium bg-rose-50 text-rose-700 px-2 py-1 rounded-md border border-rose-100">
                            Urgency {i.urgencyScore}
                          </span>
                          <button
                            onClick={() => handleUpvote(i.id)}
                            disabled={upvoting === i.id}
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors border ${
                              i.hasUpvoted
                                ? 'bg-brand-600 text-white border-brand-600 hover:bg-brand-700'
                                : 'bg-white text-ink-700 border-ink-300 hover:bg-ink-50'
                            } ${upvoting === i.id ? 'opacity-50 cursor-wait' : ''}`}
                            title={i.hasUpvoted ? 'Remove your upvote' : 'Upvote this issue'}
                          >
                            {upvoting === i.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <ThumbsUp className={`w-3.5 h-3.5 ${i.hasUpvoted ? 'fill-current' : ''}`} />
                            )}
                            {i.upvotes || 0}
                          </button>
                        </div>
                      </div>
                      <p className="text-ink-600 text-sm mt-3 line-clamp-2">{i.description}</p>
                    </div>

                    {i.adminNote && (
                      <div className="mt-3 p-3 bg-blue-50 text-blue-900 text-sm rounded-lg border border-blue-100 flex items-start gap-2">
                        <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                        <span><strong className="font-semibold">Admin update:</strong> {i.adminNote}</span>
                      </div>
                    )}

                    {/* History toggle */}
                    <button
                      onClick={() => toggleHistory(i.id)}
                      className="mt-3 flex items-center gap-1.5 text-xs font-medium text-ink-600 hover:text-brand-600 transition-colors"
                    >
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                      {isExpanded ? 'Hide' : 'View'} status history
                    </button>
                  </div>
                </div>

                {/* History timeline */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="border-t border-ink-200 bg-ink-50 overflow-hidden"
                    >
                      <div className="p-5">
                        <p className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-4">
                          Status Timeline
                        </p>
                        {history === undefined ? (
                          <div className="flex items-center gap-2 text-sm text-ink-500">
                            <Loader2 className="w-4 h-4 animate-spin" /> Loading...
                          </div>
                        ) : history.length === 0 ? (
                          <p className="text-sm text-ink-500">
                            No status changes yet — this issue is awaiting admin review.
                          </p>
                        ) : (
                          <ol className="relative border-l-2 border-ink-200 ml-3 space-y-5">
                            {history.map((h, idx) => {
                              const isLast = idx === history.length - 1;
                              const style = STATUS_STYLES[h.newStatus];
                              return (
                                <li key={h.id} className="ml-6">
                                  <span className={`absolute -left-[9px] w-4 h-4 rounded-full border-2 border-white ${style.dot} ${isLast ? 'ring-2 ring-offset-2 ring-brand-300' : ''}`} />
                                  <div className="flex flex-col gap-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className={`text-xs font-bold px-2 py-0.5 rounded ${style.badge} border`}>
                                        {STATUS_LABELS[h.newStatus]}
                                      </span>
                                      <span className="text-xs text-ink-500">
                                        {format(new Date(h.changedAt), 'MMM d, yyyy · HH:mm')}
                                      </span>
                                    </div>
                                    {h.admin?.fullName && (
                                      <p className="text-xs text-ink-600">
                                        By <strong>{h.admin.fullName}</strong>
                                        {formatDistanceToNow(new Date(h.changedAt), { addSuffix: true })}
                                      </p>
                                    )}
                                    {h.note && (
                                      <p className="text-sm text-ink-700 mt-1 p-2 bg-white rounded border border-ink-200">
                                        "{h.note}"
                                      </p>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                          </ol>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}