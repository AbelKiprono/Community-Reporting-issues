import { useEffect, useState, useMemo } from 'react';
import api from '../../api/axios';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import {
  AlertCircle, CheckCircle2, Clock, MapPin, X, Search, Download,
  Filter, ChevronLeft, ChevronRight, Loader2, Copy, MoreHorizontal,
  TrendingUp, Eye,
} from 'lucide-react';

const STATUS_STYLES = {
  pending:     { badge: 'bg-amber-100 text-amber-800 border-amber-200',     label: 'Pending' },
  in_progress: { badge: 'bg-blue-100 text-blue-800 border-blue-200',       label: 'In Progress' },
  acted_on:    { badge: 'bg-emerald-100 text-emerald-800 border-emerald-200', label: 'Resolved' },
  not_done:    { badge: 'bg-zinc-100 text-zinc-800 border-zinc-200',       label: 'Not Done' },
};

const STAT_STATUSES = ['pending', 'in_progress', 'acted_on'];

export default function AdminDashboard() {
  const [issues, setIssues] = useState([]);
  const [stats, setStats] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('urgency');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [editing, setEditing] = useState(null);
  const [newStatus, setNewStatus] = useState('');
  const [note, setNote] = useState('');
  const [duplicatePanel, setDuplicatePanel] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter !== 'all') params.set('status', filter);
      if (sort) params.set('sort', sort);
      if (search) params.set('search', search);
      params.set('page', page);
      params.set('limit', 15);

      const [issuesRes, statsRes] = await Promise.all([
        api.get(`/issues?${params.toString()}`),
        api.get('/issues/stats'),
      ]);
      setIssues(issuesRes.data.issues);
      setPagination(issuesRes.data.pagination);
      setStats(statsRes.data);
      setSelected(new Set());
    } catch (err) {
      toast.error('Failed to load dashboard');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filter, sort, page]);

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); load(); }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line
  }, [search]);

  const startEdit = (issue) => {
    setEditing(issue);
    setNewStatus(issue.status);
    setNote(issue.adminNote || '');
  };

  const saveStatus = async () => {
    try {
      await api.patch(`/issues/${editing.id}/status`, { status: newStatus, note });
      toast.success('Status updated — citizen will be notified.');
      setEditing(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update status');
    }
  };

  const toggleSelect = (id) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };

  const toggleSelectAll = () => {
    if (selected.size === issues.length) setSelected(new Set());
    else setSelected(new Set(issues.map(i => i.id)));
  };

  const bulkUpdate = async (newStatusValue) => {
    if (!selected.size) return;
    try {
      await Promise.all(
        Array.from(selected).map(id =>
          api.patch(`/issues/${id}/status`, { status: newStatusValue, note: 'Bulk update' })
        )
      );
      toast.success(`Updated ${selected.size} issues to ${STATUS_STYLES[newStatusValue].label}`);
      setSelected(new Set());
      load();
    } catch (err) {
      toast.error('Bulk update partially failed');
    }
  };

  const checkDuplicates = async (issue) => {
    try {
      const res = await api.post(`/issues/${issue.id}/check-duplicates`);
      setDuplicatePanel({ issue, result: res.data });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Duplicate check failed');
    }
  };

  const exportCSV = async () => {
    try {
      const res = await api.get('/issues/export/csv', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `nyeri-issues-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('CSV exported');
    } catch (err) {
      toast.error('Export failed');
    }
  };

  const kpis = useMemo(() => {
    if (!stats) return [];
    return [
      { label: 'Total Issues', value: stats.total, icon: AlertCircle, color: 'text-brand-600', bg: 'bg-brand-50' },
      { label: 'Pending', value: stats.byStatus.pending, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
      { label: 'In Progress', value: stats.byStatus.in_progress, icon: TrendingUp, color: 'text-blue-600', bg: 'bg-blue-50' },
      { label: 'Resolved', value: stats.byStatus.acted_on, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    ];
  }, [stats]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink-900">Dashboard Overview</h1>
          <p className="text-ink-600 mt-1">Manage and track incoming community reports.</p>
        </div>
        <button
          onClick={exportCSV}
          className="inline-flex items-center gap-2 bg-white border border-ink-200 text-ink-800 px-4 py-2.5 rounded-xl font-semibold hover:bg-ink-50 hover:border-ink-300 transition-all shadow-level-1 self-start md:self-auto"
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {/* KPI Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {kpis.map((k, i) => (
            <motion.div
              key={k.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, duration: 0.3 }}
              className="bg-white p-5 rounded-2xl border border-ink-200 shadow-level-1"
            >
              <div className="flex items-center justify-between mb-3">
                <span className={`w-10 h-10 rounded-lg flex items-center justify-center ${k.bg} ${k.color}`}>
                  <k.icon className="w-5 h-5" />
                </span>
              </div>
              <p className="text-3xl font-bold text-ink-900">{k.value}</p>
              <p className="text-xs text-ink-500 font-medium mt-1">{k.label}</p>
            </motion.div>
          ))}
        </div>
      )}

      {/* Filters bar */}
      <div className="bg-white rounded-2xl border border-ink-200 p-3 shadow-level-1 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search title or description..."
            className="w-full pl-9 pr-3 py-2 bg-ink-50 border border-ink-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
          />
        </div>

        <select
          value={filter}
          onChange={e => { setFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 bg-ink-50 border border-ink-200 rounded-lg text-sm font-medium text-ink-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="acted_on">Acted On</option>
          <option value="not_done">Not Done</option>
        </select>

        <select
          value={sort}
          onChange={e => { setSort(e.target.value); setPage(1); }}
          className="px-3 py-2 bg-ink-50 border border-ink-200 rounded-lg text-sm font-medium text-ink-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          <option value="urgency">Sort: Urgency (High→Low)</option>
          <option value="newest">Sort: Newest First</option>
          <option value="oldest">Sort: Oldest First</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-ink-200 shadow-level-1 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-ink-50 border-b border-ink-200 text-xs uppercase tracking-wider text-ink-500">
                <th className="px-4 py-3 font-medium w-10">
                  <input
                    type="checkbox"
                    checked={selected.size > 0 && selected.size === issues.length}
                    onChange={toggleSelectAll}
                    className="rounded border-ink-300 text-brand-600 focus:ring-brand-500"
                  />
                </th>
                <th className="px-4 py-3 font-medium">Issue</th>
                <th className="px-4 py-3 font-medium">Location</th>
                <th className="px-4 py-3 font-medium">Urgency</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-4 py-12 text-center text-ink-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-600" />
                    Loading issues...
                  </td>
                </tr>
              ) : issues.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-4 py-12 text-center">
                    <Filter className="w-8 h-8 text-ink-300 mx-auto mb-2" />
                    <p className="text-ink-600">No issues match these filters.</p>
                  </td>
                </tr>
              ) : (
                issues.map(i => (
                  <tr
                    key={i.id}
                    className={`hover:bg-ink-50/50 transition-colors ${selected.has(i.id) ? 'bg-brand-50/40' : ''}`}
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(i.id)}
                        onChange={() => toggleSelect(i.id)}
                        className="rounded border-ink-300 text-brand-600 focus:ring-brand-500"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink-900 truncate max-w-xs">{i.title}</div>
                      <div className="text-xs text-ink-500 mt-0.5 line-clamp-1">{i.description}</div>
                      <div className="text-[11px] text-ink-400 mt-1">
                        {format(new Date(i.createdAt), 'MMM d, yyyy')}
                        {i.user?.fullName && ` · by ${i.user.fullName}`}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 text-sm text-ink-600">
                        <MapPin className="w-3.5 h-3.5 text-ink-400" />
                        <span className="truncate max-w-[180px]">{i.addressText || 'Unknown'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center justify-center min-w-[32px] h-8 px-2 rounded-full text-xs font-bold border ${
                        i.urgencyScore >= 15
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : i.urgencyScore >= 8
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-ink-50 text-ink-700 border-ink-200'
                      }`}>
                        {i.urgencyScore}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2.5 py-1 rounded-md font-medium border ${STATUS_STYLES[i.status].badge}`}>
                        {STATUS_STYLES[i.status].label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => checkDuplicates(i)}
                          className="text-xs font-medium text-ink-600 hover:text-brand-600 bg-white hover:bg-brand-50 px-2.5 py-1.5 rounded-lg border border-ink-200 hover:border-brand-200 transition-colors"
                          title="Check for duplicates"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => startEdit(i)}
                          className="text-xs font-medium text-brand-700 hover:text-white bg-brand-50 hover:bg-brand-600 px-3 py-1.5 rounded-lg border border-brand-200 hover:border-brand-600 transition-colors"
                        >
                          Update
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!loading && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-ink-200 bg-ink-50">
            <p className="text-xs text-ink-600">
              Showing {(pagination.page - 1) * pagination.limit + 1}–
              {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
            </p>
            <div className="flex items-center gap-2">
              <button
                disabled={pagination.page <= 1}
                onClick={() => setPage(p => p - 1)}
                className="p-1.5 rounded-lg border border-ink-200 bg-white hover:bg-ink-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-medium text-ink-700">
                Page {pagination.page} / {pagination.totalPages}
              </span>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage(p => p + 1)}
                className="p-1.5 rounded-lg border border-ink-200 bg-white hover:bg-ink-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bulk action bar */}
      <AnimatePresence>
        {selected.size > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-ink-900 text-white rounded-2xl shadow-level-3 px-6 py-3 flex items-center gap-4 z-40"
          >
            <span className="text-sm font-medium">{selected.size} selected</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => bulkUpdate('in_progress')}
                className="text-xs font-medium bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg"
              >
                Mark In Progress
              </button>
              <button
                onClick={() => bulkUpdate('acted_on')}
                className="text-xs font-medium bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 rounded-lg"
              >
                Mark Resolved
              </button>
              <button
                onClick={() => setSelected(new Set())}
                className="text-xs font-medium text-ink-300 hover:text-white px-2 py-1.5 rounded-lg"
              >
                Clear
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-level-3 max-w-lg w-full overflow-hidden"
          >
            <div className="flex items-center justify-between p-6 border-b border-ink-200">
              <h2 className="text-lg font-bold text-ink-900">Update Status</h2>
              <button onClick={() => setEditing(null)} className="text-ink-400 hover:text-ink-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="p-4 bg-ink-50 rounded-lg border border-ink-200">
                <p className="font-medium text-ink-900">{editing.title}</p>
                <p className="text-sm text-ink-600 mt-1 line-clamp-2">{editing.description}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-ink-700 mb-1">New Status</label>
                <select
                  value={newStatus}
                  onChange={e => setNewStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-ink-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="acted_on">Acted On</option>
                  <option value="not_done">Not Done</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-ink-700 mb-1">Admin Note (visible to citizen)</label>
                <textarea
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  rows={3}
                  placeholder="e.g. Road crew dispatched, expected completion Friday."
                  className="w-full px-3 py-2 border border-ink-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-ink-50 border-t border-ink-200 flex justify-end gap-3">
              <button onClick={() => setEditing(null)} className="px-4 py-2 text-sm font-medium text-ink-700 hover:text-ink-900">
                Cancel
              </button>
              <button onClick={saveStatus} className="px-4 py-2 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 shadow-level-1">
                Save Changes
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Duplicate panel */}
      {duplicatePanel && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-level-3 max-w-2xl w-full overflow-hidden"
          >
            <div className="flex items-center justify-between p-6 border-b border-ink-200">
              <div>
                <h2 className="text-lg font-bold text-ink-900">Duplicate Detection</h2>
                <p className="text-sm text-ink-600 mt-1">"{duplicatePanel.issue.title}"</p>
              </div>
              <button onClick={() => setDuplicatePanel(null)} className="text-ink-400 hover:text-ink-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              {duplicatePanel.result.duplicates?.length > 0 ? (
                <>
                  <p className="text-sm text-ink-600 mb-4">
                    Found <strong>{duplicatePanel.result.count}</strong> similar issue(s) nearby:
                  </p>
                  <div className="space-y-2">
                    {duplicatePanel.result.duplicates.map(d => (
                      <div key={d.issue_id} className="flex items-center justify-between p-3 bg-amber-50 border border-amber-200 rounded-lg">
                        <div>
                          <p className="font-medium text-ink-900 text-sm">#{d.issue_id} · {d.title}</p>
                          <p className="text-xs text-ink-600">Similarity: {(d.similarity * 100).toFixed(1)}%</p>
                        </div>
                        <a
                          href={`/admin/issues/${d.issue_id}`}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          <Eye className="w-4 h-4" />
                        </a>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                  <p className="text-ink-700 font-medium">No duplicates found.</p>
                  <p className="text-sm text-ink-500 mt-1">
                    {duplicatePanel.result.reason || `Searched ${duplicatePanel.result.nearbyCount} nearby issues.`}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}