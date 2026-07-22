import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { aiApi, shiftApi, employeeApi, leaveApi } from '../services/api';
import type { ShiftOptimizationResult, EmployeeWorkload } from '../types';
import toast from 'react-hot-toast';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

interface NarrativeResult {
  model: string;
  narrative: string;
  watsonx_enabled: boolean;
  error: string | null;
  coverage_percentage?: number;
}

export function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [optimization, setOptimization] = useState<ShiftOptimizationResult | null>(null);
  const [workload, setWorkload] = useState<EmployeeWorkload[]>([]);
  const [narrative, setNarrative] = useState<NarrativeResult | null>(null);
  const [narrativeLoading, setNarrativeLoading] = useState(false);
  const [stats, setStats] = useState({
    totalEmployees: 0,
    activeShifts: 0,
    pendingLeaves: 0,
    unassignedShifts: 0,
  });

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      
      // Get date range (next 14 days)
      const today = new Date();
      const endDate = new Date(today);
      endDate.setDate(endDate.getDate() + 14);
      
      const startDateStr = today.toISOString().split('T')[0];
      const endDateStr = endDate.toISOString().split('T')[0];

      // Load optimization data
      const [optimizationData, workloadData, employees, shifts] = await Promise.all([
        aiApi.optimizeShifts(startDateStr, endDateStr),
        aiApi.analyzeWorkload(startDateStr, endDateStr),
        employeeApi.list({ is_active: true }),
        shiftApi.list({ start_date: startDateStr, end_date: endDateStr }),
      ]);

      // Load watsonx.ai narrative (non-blocking — won't fail the page)
      setNarrativeLoading(true);
      axios.get(`${API_URL}/ai/narrative`, {
        params: { start_date: startDateStr, end_date: endDateStr }
      }).then(r => setNarrative(r.data)).catch(() => {}).finally(() => setNarrativeLoading(false));

      // Try to get pending leaves, but don't fail if it errors
      let pendingLeavesCount = 0;
      try {
        const leaves = await leaveApi.list({ status: 'Pending' });
        pendingLeavesCount = leaves.length;
      } catch (error) {
        console.warn('Could not load pending leaves:', error);
      }

      setOptimization(optimizationData);
      setWorkload(workloadData);
      setStats({
        totalEmployees: employees.length,
        activeShifts: shifts.filter(s => s.status === 'Assigned').length,
        pendingLeaves: pendingLeavesCount,
        unassignedShifts: shifts.filter(s => s.status === 'Unassigned').length,
      });
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-8">
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl font-bold text-white mb-2">Dashboard</h1>
          <p className="text-gray-400">AI-driven insights and analytics — powered by IBM watsonx.ai Granite</p>
        </motion.div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Total Employees"
            value={stats.totalEmployees}
            icon="👥"
            color="from-blue-500 to-cyan-500"
          />
          <StatCard
            title="Active Shifts"
            value={stats.activeShifts}
            icon="📅"
            color="from-green-500 to-emerald-500"
          />
          <StatCard
            title="Pending Leaves"
            value={stats.pendingLeaves}
            icon="📋"
            color="from-orange-500 to-red-500"
          />
          <StatCard
            title="Unassigned Shifts"
            value={stats.unassignedShifts}
            icon="⚠️"
            color="from-purple-500 to-pink-500"
          />
        </div>

        {/* watsonx.ai Granite Narrative */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className={`rounded-xl p-6 border ${
            narrative?.watsonx_enabled
              ? 'bg-gradient-to-r from-blue-500/10 to-purple-500/10 border-blue-500/30'
              : 'bg-white/5 border-white/10'
          }`}>
            <div className="flex items-center gap-3 mb-3">
              <div className="flex items-center gap-2">
                <span className="text-2xl">🤖</span>
                <h2 className="text-xl font-bold text-white">watsonx.ai Granite — Schedule Briefing</h2>
              </div>
              {narrative && (
                <span className={`ml-auto text-xs font-semibold px-2 py-1 rounded-full ${
                  narrative.watsonx_enabled
                    ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                    : 'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                }`}>
                  {narrative.watsonx_enabled ? `● ${narrative.model}` : '○ Not configured'}
                </span>
              )}
            </div>
            {narrativeLoading ? (
              <div className="flex items-center gap-3 text-gray-400 text-sm">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-400" />
                Calling watsonx.ai Granite…
              </div>
            ) : narrative ? (
              <>
                <p className="text-gray-200 text-base leading-relaxed">{narrative.narrative}</p>
                {!narrative.watsonx_enabled && (
                  <p className="text-gray-500 text-xs mt-3">
                    To enable Granite-powered briefings: copy <code className="text-blue-400">shift_backend/.env.example</code> to <code className="text-blue-400">.env</code> and add your <strong className="text-gray-300">WATSONX_API_KEY</strong> and <strong className="text-gray-300">WATSONX_PROJECT_ID</strong>.
                  </p>
                )}
              </>
            ) : (
              <p className="text-gray-500 text-sm">Narrative unavailable.</p>
            )}
          </div>
        </motion.div>

        {/* Optimization Results */}
        {optimization && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10"
            >
              <h2 className="text-2xl font-bold text-white mb-4">Shift Coverage</h2>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Total Shifts</span>
                  <span className="text-white font-semibold">{optimization.total_shifts}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Assigned</span>
                  <span className="text-green-400 font-semibold">{optimization.assigned_shifts}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Unassigned</span>
                  <span className="text-red-400 font-semibold">{optimization.unassigned_shifts}</span>
                </div>
                <div className="pt-4 border-t border-white/10">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-400">Coverage</span>
                    <span className="text-white font-semibold">
                      {optimization.coverage_percentage.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-700 rounded-full h-3">
                    <div
                      className="bg-gradient-to-r from-green-500 to-emerald-500 h-3 rounded-full transition-all"
                      style={{ width: `${optimization.coverage_percentage}%` }}
                    />
                  </div>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10"
            >
              <h2 className="text-2xl font-bold text-white mb-4">AI Recommendations</h2>
              <div className="space-y-3">
                {optimization.recommendations.map((rec, index) => (
                  <div
                    key={index}
                    className="flex items-start gap-3 p-3 bg-white/5 rounded-lg"
                  >
                    <span className="text-2xl">💡</span>
                    <p className="text-gray-300 text-sm">{rec}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}

        {/* Conflicts */}
        {optimization && optimization.conflicts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10 mb-8"
          >
            <h2 className="text-2xl font-bold text-white mb-4">Detected Conflicts</h2>
            <div className="space-y-3">
              {optimization.conflicts.map((conflict, index) => (
                <div
                  key={index}
                  className={`p-4 rounded-lg border ${
                    conflict.severity === 'High'
                      ? 'bg-red-500/10 border-red-500/30'
                      : conflict.severity === 'Medium'
                      ? 'bg-orange-500/10 border-orange-500/30'
                      : 'bg-yellow-500/10 border-yellow-500/30'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="text-white font-semibold">{conflict.conflict_type}</h3>
                    <span
                      className={`px-2 py-1 rounded text-xs font-semibold ${
                        conflict.severity === 'High'
                          ? 'bg-red-500 text-white'
                          : conflict.severity === 'Medium'
                          ? 'bg-orange-500 text-white'
                          : 'bg-yellow-500 text-black'
                      }`}
                    >
                      {conflict.severity}
                    </span>
                  </div>
                  <p className="text-gray-300 text-sm mb-2">{conflict.description}</p>
                  <p className="text-blue-400 text-sm">💡 {conflict.suggestion}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Workload Analysis */}
        {workload.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10"
          >
            <h2 className="text-2xl font-bold text-white mb-4">Employee Workload</h2>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left text-gray-400 py-3 px-4">Employee</th>
                    <th className="text-left text-gray-400 py-3 px-4">Hours</th>
                    <th className="text-left text-gray-400 py-3 px-4">Shifts</th>
                    <th className="text-left text-gray-400 py-3 px-4">Utilization</th>
                    <th className="text-left text-gray-400 py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {workload.slice(0, 10).map((emp) => (
                    <tr key={emp.employee_id} className="border-b border-white/5">
                      <td className="text-white py-3 px-4">{emp.employee_name}</td>
                      <td className="text-gray-300 py-3 px-4">{emp.total_hours.toFixed(1)}</td>
                      <td className="text-gray-300 py-3 px-4">{emp.shift_count}</td>
                      <td className="text-gray-300 py-3 px-4">
                        {emp.utilization_percentage.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-1 rounded text-xs font-semibold ${
                            emp.status === 'Optimal'
                              ? 'bg-green-500/20 text-green-400'
                              : emp.status === 'Overworked'
                              ? 'bg-red-500/20 text-red-400'
                              : 'bg-yellow-500/20 text-yellow-400'
                          }`}
                        >
                          {emp.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, color }: { title: string; value: number; icon: string; color: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10"
    >
      <div className="flex items-center justify-between mb-4">
        <div className={`w-12 h-12 bg-gradient-to-r ${color} rounded-lg flex items-center justify-center text-2xl`}>
          {icon}
        </div>
      </div>
      <h3 className="text-gray-400 text-sm mb-1">{title}</h3>
      <p className="text-3xl font-bold text-white">{value}</p>
    </motion.div>
  );
}

// Made with Bob
