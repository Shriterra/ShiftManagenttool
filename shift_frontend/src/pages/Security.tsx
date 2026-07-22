import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import axios from 'axios';
import toast from 'react-hot-toast';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

interface AuditLog {
  log_id: number;
  timestamp: string;
  action: string;
  resource: string;
  resource_id: string | null;
  actor: string;
  detail: string | null;
  ip_address: string | null;
  status: string;
}

interface AuditSummary {
  total_events: number;
  by_action: Record<string, number>;
  by_resource: Record<string, number>;
  recent: AuditLog[];
}

const ACTION_COLORS: Record<string, string> = {
  CREATE:   'bg-green-500/20 text-green-300 border-green-500/30',
  UPDATE:   'bg-blue-500/20 text-blue-300 border-blue-500/30',
  DELETE:   'bg-red-500/20 text-red-300 border-red-500/30',
  ASSIGN:   'bg-purple-500/20 text-purple-300 border-purple-500/30',
  UNASSIGN: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  APPROVE:  'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
  CANCEL:   'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
};

const RESOURCE_ICONS: Record<string, string> = {
  employees: '👤',
  shifts: '📅',
  leaves: '📋',
};

// DASC-style compliance checks — each maps to a real feature in the app
const COMPLIANCE_CONTROLS = [
  {
    id: 'C1',
    category: 'Data Integrity',
    control: 'Immutable Audit Trail',
    description: 'All mutating API actions (CREATE, UPDATE, DELETE, ASSIGN, APPROVE) are recorded in the audit_logs table with timestamp, resource, and actor.',
    status: 'pass',
  },
  {
    id: 'C2',
    category: 'Data Integrity',
    control: 'Input Validation',
    description: 'All API inputs are validated via Pydantic v2 schemas with EmailStr enforcement before reaching the database.',
    status: 'pass',
  },
  {
    id: 'C3',
    category: 'Access Control',
    control: 'Role-Based Eligibility',
    description: 'Shift assignments enforce position-level access: S1/S5 require L3, S2 requires L2. Mismatched assignments are blocked at the rotation engine.',
    status: 'pass',
  },
  {
    id: 'C4',
    category: 'Access Control',
    control: 'Soft Delete (Data Retention)',
    description: 'Employees are deactivated (is_active=false) rather than hard-deleted, preserving referential integrity and audit history.',
    status: 'pass',
  },
  {
    id: 'C5',
    category: 'Operational Safety',
    control: 'Scheduling Constraint Enforcement',
    description: 'S5→S1 rest constraint (insufficient rest between night and morning shifts) is enforced programmatically, preventing unsafe assignments.',
    status: 'pass',
  },
  {
    id: 'C6',
    category: 'Operational Safety',
    control: 'Conflict Detection',
    description: 'AI optimizer detects overlapping shifts, leave conflicts, and overwork automatically on every dashboard load.',
    status: 'pass',
  },
  {
    id: 'C7',
    category: 'Data Classification',
    control: 'PII Handling',
    description: 'Employee PII (name, email, phone) is stored locally in SQLite. No external transmission. Production deployments should encrypt at rest.',
    status: 'review',
  },
  {
    id: 'C8',
    category: 'Authentication',
    control: 'Authentication & Authorization',
    description: 'Authentication layer not yet implemented. Recommended: integrate IBM App ID / OIDC before production deployment.',
    status: 'pending',
  },
];

const STATUS_STYLE: Record<string, { badge: string; icon: string }> = {
  pass:    { badge: 'bg-green-500/20 text-green-300 border border-green-500/30', icon: '✓' },
  review:  { badge: 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/30', icon: '!' },
  pending: { badge: 'bg-red-500/20 text-red-300 border border-red-500/30', icon: '✗' },
};

export function Security() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [summary, setSummary] = useState<AuditSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [resourceFilter, setResourceFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [activeTab, setActiveTab] = useState<'compliance' | 'audit'>('compliance');

  useEffect(() => {
    loadData();
  }, [resourceFilter, actionFilter]);

  const loadData = async () => {
    try {
      setLoading(true);
      const params: Record<string, string> = { limit: '200' };
      if (resourceFilter) params.resource = resourceFilter;
      if (actionFilter) params.action = actionFilter;

      const [logsRes, summaryRes] = await Promise.all([
        axios.get(`${API_URL}/audit-logs`, { params }),
        axios.get(`${API_URL}/audit-logs/summary`),
      ]);
      setLogs(logsRes.data);
      setSummary(summaryRes.data);
    } catch {
      toast.error('Failed to load security data');
    } finally {
      setLoading(false);
    }
  };

  const passCount = COMPLIANCE_CONTROLS.filter(c => c.status === 'pass').length;
  const reviewCount = COMPLIANCE_CONTROLS.filter(c => c.status === 'review').length;
  const pendingCount = COMPLIANCE_CONTROLS.filter(c => c.status === 'pending').length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-8">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-3xl">🛡️</span>
            <h1 className="text-4xl font-bold text-white">Security & Compliance</h1>
          </div>
          <p className="text-gray-400">DASC-aligned controls, audit trail, and data classification</p>
        </motion.div>

        {/* Summary stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <SummaryCard label="Total Audit Events" value={summary?.total_events ?? '—'} icon="📋" color="from-blue-500 to-cyan-500" />
          <SummaryCard label="Controls Passing" value={passCount} icon="✅" color="from-green-500 to-emerald-500" />
          <SummaryCard label="Under Review" value={reviewCount} icon="⚠️" color="from-yellow-500 to-orange-500" />
          <SummaryCard label="Action Required" value={pendingCount} icon="🔴" color="from-red-500 to-pink-500" />
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          {(['compliance', 'audit'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeTab === tab
                  ? 'bg-blue-600 text-white'
                  : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              {tab === 'compliance' ? '🔒 Compliance Controls' : '📋 Audit Trail'}
            </button>
          ))}
        </div>

        {/* COMPLIANCE TAB */}
        {activeTab === 'compliance' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {/* Data classification banner */}
            <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-5 mb-6">
              <div className="flex items-start gap-3">
                <span className="text-2xl mt-0.5">🏷️</span>
                <div>
                  <h3 className="text-white font-semibold mb-1">Data Classification: INTERNAL</h3>
                  <p className="text-gray-400 text-sm">
                    This application processes internal employee and scheduling data.
                    No customer PII or financial data is handled. All data is stored in a local SQLite database
                    (<code className="text-blue-300">shift.db</code>). Recommended classification: <strong className="text-white">IBM Internal</strong>.
                    Before cloud deployment, apply IBM Cloud Object Storage encryption and restrict access via IBM IAM.
                  </p>
                </div>
              </div>
            </div>

            {/* Controls table */}
            <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-white/10">
                <h2 className="text-white font-semibold text-lg">Security Controls (DASC-Aligned)</h2>
              </div>
              <div className="divide-y divide-white/5">
                {COMPLIANCE_CONTROLS.map(ctrl => {
                  const style = STATUS_STYLE[ctrl.status];
                  return (
                    <div key={ctrl.id} className="px-6 py-4 flex gap-4 items-start">
                      <span className={`mt-0.5 w-6 h-6 flex-shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${style.badge}`}>
                        {style.icon}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 flex-wrap mb-1">
                          <span className="text-white font-semibold">{ctrl.control}</span>
                          <span className="text-xs text-gray-500 bg-white/5 px-2 py-0.5 rounded">{ctrl.id}</span>
                          <span className="text-xs text-gray-500 bg-white/5 px-2 py-0.5 rounded">{ctrl.category}</span>
                        </div>
                        <p className="text-gray-400 text-sm">{ctrl.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {/* AUDIT TRAIL TAB */}
        {activeTab === 'audit' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>

            {/* Activity breakdown */}
            {summary && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                  <h3 className="text-white font-semibold mb-3">Events by Action</h3>
                  <div className="space-y-2">
                    {Object.entries(summary.by_action).sort((a,b) => b[1]-a[1]).map(([action, count]) => (
                      <div key={action} className="flex items-center justify-between">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${ACTION_COLORS[action] ?? 'bg-gray-500/20 text-gray-300 border-gray-500/30'}`}>{action}</span>
                        <span className="text-white font-mono text-sm">{count}</span>
                      </div>
                    ))}
                    {Object.keys(summary.by_action).length === 0 && <p className="text-gray-500 text-sm">No events yet — perform actions in the app to generate audit entries.</p>}
                  </div>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                  <h3 className="text-white font-semibold mb-3">Events by Resource</h3>
                  <div className="space-y-2">
                    {Object.entries(summary.by_resource).sort((a,b) => b[1]-a[1]).map(([res, count]) => (
                      <div key={res} className="flex items-center justify-between">
                        <span className="text-gray-300 text-sm">{RESOURCE_ICONS[res] ?? '📁'} {res}</span>
                        <span className="text-white font-mono text-sm">{count}</span>
                      </div>
                    ))}
                    {Object.keys(summary.by_resource).length === 0 && <p className="text-gray-500 text-sm">No events yet.</p>}
                  </div>
                </div>
              </div>
            )}

            {/* Filters */}
            <div className="flex gap-3 mb-4 flex-wrap">
              <select
                value={resourceFilter}
                onChange={e => setResourceFilter(e.target.value)}
                className="bg-white/5 border border-white/10 text-gray-300 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500"
              >
                <option value="">All Resources</option>
                <option value="employees">Employees</option>
                <option value="shifts">Shifts</option>
                <option value="leaves">Leaves</option>
              </select>
              <select
                value={actionFilter}
                onChange={e => setActionFilter(e.target.value)}
                className="bg-white/5 border border-white/10 text-gray-300 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500"
              >
                <option value="">All Actions</option>
                {['CREATE','UPDATE','DELETE','ASSIGN','UNASSIGN','APPROVE','CANCEL'].map(a => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
              <span className="text-gray-500 text-sm self-center">{logs.length} events</span>
            </div>

            {/* Log table */}
            {loading ? (
              <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500" /></div>
            ) : logs.length === 0 ? (
              <div className="text-center py-16 text-gray-500">
                <p className="text-4xl mb-3">📋</p>
                <p>No audit events yet. Perform actions (add employee, assign shift, approve leave) to generate entries.</p>
              </div>
            ) : (
              <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-gray-400 text-xs uppercase tracking-wider">
                        <th className="px-4 py-3 text-left">Time</th>
                        <th className="px-4 py-3 text-left">Action</th>
                        <th className="px-4 py-3 text-left">Resource</th>
                        <th className="px-4 py-3 text-left">ID</th>
                        <th className="px-4 py-3 text-left">Detail</th>
                        <th className="px-4 py-3 text-left">IP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {logs.map(log => (
                        <tr key={log.log_id} className="hover:bg-white/5 transition-colors">
                          <td className="px-4 py-3 text-gray-400 whitespace-nowrap font-mono text-xs">
                            {new Date(log.timestamp).toLocaleString()}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${ACTION_COLORS[log.action] ?? 'bg-gray-500/20 text-gray-300 border-gray-500/30'}`}>
                              {log.action}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-300">
                            {RESOURCE_ICONS[log.resource] ?? '📁'} {log.resource}
                          </td>
                          <td className="px-4 py-3 text-gray-500 font-mono text-xs">{log.resource_id ?? '—'}</td>
                          <td className="px-4 py-3 text-gray-300 max-w-xs truncate">{log.detail ?? '—'}</td>
                          <td className="px-4 py-3 text-gray-500 font-mono text-xs">{log.ip_address ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </motion.div>
        )}

      </div>
    </div>
  );
}

function SummaryCard({ label, value, icon, color }: { label: string; value: number | string; icon: string; color: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-white/5 backdrop-blur-sm rounded-xl p-5 border border-white/10"
    >
      <div className={`w-10 h-10 bg-gradient-to-r ${color} rounded-lg flex items-center justify-center text-xl mb-3`}>
        {icon}
      </div>
      <p className="text-gray-400 text-xs mb-1">{label}</p>
      <p className="text-2xl font-bold text-white">{value}</p>
    </motion.div>
  );
}

// Made with Bob
