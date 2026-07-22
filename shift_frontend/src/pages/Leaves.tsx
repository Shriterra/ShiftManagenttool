import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { leaveApi } from '../services/api';
import type { LeaveWithEmployee } from '../types';
import toast from 'react-hot-toast';

export function Leaves() {
  const [leaves, setLeaves] = useState<LeaveWithEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({
    status: '',
    leave_type: '',
  });

  useEffect(() => {
    loadLeaves();
  }, [filter]);

  const loadLeaves = async () => {
    try {
      setLoading(true);
      const data = await leaveApi.list({
        status: filter.status || undefined,
        leave_type: filter.leave_type || undefined,
      });
      setLeaves(data);
    } catch (error) {
      console.error('Failed to load leaves:', error);
      toast.error('Failed to load leaves');
    } finally {
      setLoading(false);
    }
  };

  const statuses = ['Pending', 'Approved', 'Rejected', 'Cancelled'];
  const leaveTypes = ['Sick', 'Vacation', 'Personal', 'Emergency'];

  const groupedLeaves = leaves.reduce((acc, leave) => {
    if (!acc[leave.status]) {
      acc[leave.status] = [];
    }
    acc[leave.status].push(leave);
    return acc;
  }, {} as Record<string, LeaveWithEmployee[]>);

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
          <h1 className="text-4xl font-bold text-white mb-2">Leave Management</h1>
          <p className="text-gray-400">Track and manage employee leave requests</p>
        </motion.div>

        {/* Filters */}
        <div className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-gray-400 text-sm mb-2">Status</label>
              <select
                value={filter.status}
                onChange={(e) => setFilter({ ...filter, status: e.target.value })}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-4 py-2 text-white"
              >
                <option value="">All Statuses</option>
                {statuses.map(status => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-gray-400 text-sm mb-2">Leave Type</label>
              <select
                value={filter.leave_type}
                onChange={(e) => setFilter({ ...filter, leave_type: e.target.value })}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-4 py-2 text-white"
              >
                <option value="">All Types</option>
                {leaveTypes.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                onClick={() => setFilter({ status: '', leave_type: '' })}
                className="w-full bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg px-4 py-2 text-white transition-colors"
              >
                Clear Filters
              </button>
            </div>
          </div>
        </div>

        {/* Leaves by Status */}
        <div className="space-y-6">
          {Object.entries(groupedLeaves).map(([status, statusLeaves]) => (
            <motion.div
              key={status}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-white">{status}</h2>
                <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                  status === 'Pending'
                    ? 'bg-yellow-500/20 text-yellow-400'
                    : status === 'Approved'
                    ? 'bg-green-500/20 text-green-400'
                    : status === 'Rejected'
                    ? 'bg-red-500/20 text-red-400'
                    : 'bg-gray-500/20 text-gray-400'
                }`}>
                  {statusLeaves.length} {statusLeaves.length === 1 ? 'request' : 'requests'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {statusLeaves.map((leave) => (
                  <div
                    key={leave.leave_id}
                    className={`p-4 rounded-lg border ${
                      status === 'Pending'
                        ? 'bg-yellow-500/10 border-yellow-500/30'
                        : status === 'Approved'
                        ? 'bg-green-500/10 border-green-500/30'
                        : status === 'Rejected'
                        ? 'bg-red-500/10 border-red-500/30'
                        : 'bg-gray-500/10 border-gray-500/30'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="text-white font-semibold">{leave.employee_name}</h3>
                        <p className="text-gray-400 text-sm">{leave.employee_email}</p>
                      </div>
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${
                        leave.leave_type === 'Sick'
                          ? 'bg-red-500/30 text-red-300'
                          : leave.leave_type === 'Vacation'
                          ? 'bg-blue-500/30 text-blue-300'
                          : leave.leave_type === 'Personal'
                          ? 'bg-purple-500/30 text-purple-300'
                          : 'bg-orange-500/30 text-orange-300'
                      }`}>
                        {leave.leave_type}
                      </span>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-400">From:</span>
                        <span className="text-white">
                          {new Date(leave.start_date).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">To:</span>
                        <span className="text-white">
                          {new Date(leave.end_date).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Duration:</span>
                        <span className="text-white">
                          {Math.ceil(
                            (new Date(leave.end_date).getTime() - new Date(leave.start_date).getTime()) / 
                            (1000 * 60 * 60 * 24)
                          ) + 1} days
                        </span>
                      </div>
                      {leave.reason && (
                        <div className="pt-2 border-t border-white/10">
                          <p className="text-gray-400 text-xs">Reason:</p>
                          <p className="text-white text-sm">{leave.reason}</p>
                        </div>
                      )}
                      {leave.approver_name && (
                        <div className="pt-2 border-t border-white/10">
                          <p className="text-gray-400 text-xs">
                            {status === 'Approved' ? 'Approved by:' : 'Reviewed by:'} {leave.approver_name}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>

        {leaves.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-400 text-lg">No leave requests found</p>
          </div>
        )}
      </div>
    </div>
  );
}

// Made with Bob
