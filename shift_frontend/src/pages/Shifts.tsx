import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { shiftApi, employeeApi, leaveApi, rotationApi } from '../services/api';
import type { RotationStat } from '../services/api';
import type { ShiftWithEmployee, Employee, ShiftUpdate, LeaveWithEmployee } from '../types';
import toast from 'react-hot-toast';

type ViewMode = 'cards' | 'table' | 'plan';

export function Shifts() {
  const [shifts, setShifts] = useState<ShiftWithEmployee[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [leaves, setLeaves] = useState<LeaveWithEmployee[]>([]);
  const [rotationStats, setRotationStats] = useState<RotationStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [autoAssigning, setAutoAssigning] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('plan');
  const [filter, setFilter] = useState({
    department: '',
    status: '',
    date: new Date().toISOString().split('T')[0],
  });

  // Edit timing modal
  const [editShift, setEditShift] = useState<ShiftWithEmployee | null>(null);
  const [editForm, setEditForm] = useState<{ start_time: string; end_time: string; shift_type: string }>({
    start_time: '',
    end_time: '',
    shift_type: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, [filter]);

  const loadData = async () => {
    try {
      setLoading(true);
      const endDate = new Date(filter.date);
      endDate.setDate(endDate.getDate() + 13); // 14 days
      const startStr = filter.date;
      const endStr = endDate.toISOString().split('T')[0];

      const [shiftsData, employeesData, leavesData] = await Promise.all([
        shiftApi.list({
          department: filter.department || undefined,
          status: filter.status || undefined,
          start_date: startStr,
          end_date: endStr,
        }),
        employeeApi.list({ is_active: true }),
        leaveApi.list({ start_date: startStr, end_date: endStr }),
      ]);
      setShifts(shiftsData);
      setEmployees(employeesData);
      setLeaves(leavesData);

      // Rotation stats are non-critical — don't let a failure block the page
      try {
        const statsData = await rotationApi.getStats(startStr, endStr);
        setRotationStats(statsData);
      } catch {
        setRotationStats([]);
      }
    } catch (error) {
      console.error('Failed to load shifts:', error);
      toast.error('Failed to load shifts');
    } finally {
      setLoading(false);
    }
  };

  const handleAutoAssign = async (overwrite = false) => {
    try {
      setAutoAssigning(true);
      const endDate = new Date(filter.date);
      endDate.setDate(endDate.getDate() + 13);
      const result = await rotationApi.autoAssign(
        filter.date,
        endDate.toISOString().split('T')[0],
        overwrite
      );
      toast.success(`Auto-assigned ${result.assigned} shifts`);
      loadData();
    } catch (error) {
      toast.error('Auto-assign failed');
    } finally {
      setAutoAssigning(false);
    }
  };

  // Returns leave records for a given employee on a given date
  const getLeavesForCell = (employeeId: number, date: string): LeaveWithEmployee[] => {
    return leaves.filter(l =>
      l.employee_id === employeeId &&
      l.status !== 'Cancelled' &&
      l.status !== 'Rejected' &&
      l.start_date <= date &&
      l.end_date >= date
    );
  };

  const openEditModal = (shift: ShiftWithEmployee) => {
    setEditShift(shift);
    setEditForm({
      start_time: shift.start_time,
      end_time: shift.end_time,
      shift_type: shift.shift_type,
    });
  };

  const handleSaveShift = async () => {
    if (!editShift) return;
    try {
      setSaving(true);
      const update: ShiftUpdate = {
        start_time: editForm.start_time,
        end_time: editForm.end_time,
        shift_type: editForm.shift_type,
      };
      await shiftApi.update(editShift.shift_id, update);
      toast.success('Shift timing updated');
      setEditShift(null);
      loadData();
    } catch (error) {
      toast.error('Failed to update shift');
    } finally {
      setSaving(false);
    }
  };

  const departments = [...new Set(shifts.map(s => s.department))];
  const statuses = ['Assigned', 'Unassigned', 'Completed', 'Cancelled'];

  // --- Cards view: grouped by date ---
  const groupedShifts = shifts.reduce((acc, shift) => {
    if (!acc[shift.shift_date]) acc[shift.shift_date] = [];
    acc[shift.shift_date].push(shift);
    return acc;
  }, {} as Record<string, ShiftWithEmployee[]>);

  // --- Plan table: rows = employees, cols = dates ---
  const sortedDates = [...new Set(shifts.map(s => s.shift_date))].sort();
  const shiftTypes = [...new Set(shifts.map(s => s.shift_type))].sort();

  // Build lookup: employeeId -> date -> shift[]
  const planLookup: Record<string, Record<string, ShiftWithEmployee[]>> = {};
  employees.forEach(emp => {
    planLookup[emp.employee_id] = {};
    sortedDates.forEach(date => { planLookup[emp.employee_id][date] = []; });
  });
  shifts.forEach(shift => {
    if (shift.employee_id && planLookup[shift.employee_id]) {
      planLookup[shift.employee_id][shift.shift_date]?.push(shift);
    }
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-8">
      <div className="max-w-full mx-auto px-2">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex items-center justify-between flex-wrap gap-4"
        >
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">Shift Roster</h1>
            <p className="text-gray-400">Manage and assign shifts ({shifts.length} shifts loaded)</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {/* Auto-Assign button */}
            <button
              onClick={() => handleAutoAssign(false)}
              disabled={autoAssigning}
              className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-semibold px-4 py-2 rounded-xl text-sm transition-colors flex items-center gap-2"
              title="Fill unassigned shifts using fair round-robin rotation"
            >
              {autoAssigning ? '⏳ Assigning...' : '🔄 Auto-Assign'}
            </button>
            <button
              onClick={() => handleAutoAssign(true)}
              disabled={autoAssigning}
              className="bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-semibold px-4 py-2 rounded-xl text-sm transition-colors flex items-center gap-2"
              title="Re-balance ALL shifts including already-assigned ones"
            >
              {autoAssigning ? '⏳' : '⚖️ Re-balance'}
            </button>
          {/* View Toggle */}
          <div className="flex bg-white/10 rounded-xl p-1 gap-1">
            {(['plan', 'table', 'cards'] as ViewMode[]).map(mode => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold capitalize transition-colors ${
                  viewMode === mode
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {mode === 'plan' ? '📅 Plan' : mode === 'table' ? '📋 Table' : '🗂 Cards'}
              </button>
            ))}
          </div>
          </div>
        </motion.div>

        {/* Filters */}
        <div className="bg-white/5 backdrop-blur-sm rounded-xl p-4 border border-white/10 mb-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-gray-400 text-sm mb-1">Start Date</label>
              <input
                type="date"
                value={filter.date}
                onChange={(e) => setFilter({ ...filter, date: e.target.value })}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-gray-400 text-sm mb-1">Department</label>
              <select
                value={filter.department}
                onChange={(e) => setFilter({ ...filter, department: e.target.value })}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
              >
                <option value="">All</option>
                {departments.map(dept => <option key={dept} value={dept}>{dept}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-gray-400 text-sm mb-1">Status</label>
              <select
                value={filter.status}
                onChange={(e) => setFilter({ ...filter, status: e.target.value })}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
              >
                <option value="">All</option>
                {statuses.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="flex items-end">
              <button
                onClick={() => setFilter({ department: '', status: '', date: new Date().toISOString().split('T')[0] })}
                className="w-full bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg px-3 py-2 text-white transition-colors"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* ==================== PLAN VIEW ==================== */}
        {viewMode === 'plan' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="overflow-x-auto">
            <div className="min-w-max">
              {/* Legend */}
              <div className="flex gap-4 mb-3 flex-wrap">
                {shiftTypes.map(type => {
                  const sample = shifts.find(s => s.shift_type === type);
                  return (
                    <span key={type} className="text-xs text-gray-300 bg-white/10 px-3 py-1 rounded-full">
                      <span className="font-bold">{type}</span>: {sample?.start_time}–{sample?.end_time}
                    </span>
                  );
                })}
                <span className="text-xs text-gray-300 bg-green-500/20 px-3 py-1 rounded-full">🟢 Assigned</span>
                <span className="text-xs text-gray-300 bg-red-500/20 px-3 py-1 rounded-full">🔴 Unassigned</span>
                <span className="text-xs text-gray-300 bg-yellow-500/20 px-3 py-1 rounded-full">🟡 Leave (Approved)</span>
                <span className="text-xs text-gray-300 bg-orange-500/20 px-3 py-1 rounded-full">🟠 Leave (Pending)</span>
                <span className="text-xs text-gray-300 bg-red-700/30 px-3 py-1 rounded-full">⚠️ Shift + Leave conflict</span>
              </div>

              <table className="border-collapse w-full">
                <thead>
                  <tr>
                    <th className="sticky left-0 bg-slate-900 text-left text-gray-400 text-sm px-4 py-3 border border-white/10 min-w-[160px] z-10">
                      Employee
                    </th>
                    {sortedDates.map(date => {
                      const d = new Date(date + 'T00:00:00');
                      const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                      return (
                        <th
                          key={date}
                          className={`text-center text-xs px-2 py-3 border border-white/10 min-w-[90px] ${
                            isWeekend ? 'text-purple-300 bg-purple-900/20' : 'text-gray-400'
                          }`}
                        >
                          <div className="font-semibold">{d.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                          <div>{d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {employees.map((emp) => (
                    <tr key={emp.employee_id} className="hover:bg-white/5 transition-colors">
                      <td className="sticky left-0 bg-slate-900 border border-white/10 px-4 py-2 z-10">
                        <div className="font-semibold text-white text-sm">{emp.name}</div>
                        <div className="text-xs text-gray-400">{emp.position}</div>
                      </td>
                      {sortedDates.map(date => {
                        const dayShifts = planLookup[emp.employee_id]?.[date] ?? [];
                        const dayLeaves = getLeavesForCell(emp.employee_id, date);
                        const hasConflict = dayShifts.length > 0 && dayLeaves.length > 0;
                        return (
                          <td
                            key={date}
                            className={`border border-white/10 px-1 py-1 text-center align-top ${
                              hasConflict ? 'bg-red-900/20' : ''
                            }`}
                          >
                            <div className="space-y-1">
                              {/* Shift badges */}
                              {dayShifts.map(s => (
                                <button
                                  key={s.shift_id}
                                  onClick={() => openEditModal(s)}
                                  className={`w-full text-xs px-2 py-1 rounded border transition-colors ${
                                    hasConflict
                                      ? 'bg-red-500/30 border-red-500/60 text-red-300 hover:bg-red-500/40'
                                      : 'bg-green-500/20 border-green-500/40 text-green-300 hover:bg-green-500/30'
                                  }`}
                                  title={hasConflict ? '⚠️ Shift conflicts with leave!' : 'Click to edit timing'}
                                >
                                  {hasConflict ? '⚠️ ' : ''}{s.shift_type}
                                </button>
                              ))}
                              {/* Leave badges */}
                              {dayLeaves.map(l => (
                                <div
                                  key={l.leave_id}
                                  className={`w-full text-xs px-2 py-1 rounded border ${
                                    l.status === 'Approved'
                                      ? 'bg-yellow-500/20 border-yellow-500/40 text-yellow-300'
                                      : 'bg-orange-500/20 border-orange-500/40 text-orange-300'
                                  }`}
                                  title={`${l.leave_type} · ${l.status}\n${l.start_date} → ${l.end_date}`}
                                >
                                  {l.leave_type.slice(0, 3)}
                                </div>
                              ))}
                              {/* Empty cell */}
                              {dayShifts.length === 0 && dayLeaves.length === 0 && (
                                <span className="text-gray-700 text-xs">—</span>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  {/* Unassigned row */}
                  <tr className="bg-red-900/10">
                    <td className="sticky left-0 bg-slate-950 border border-white/10 px-4 py-2 z-10">
                      <div className="font-semibold text-red-400 text-sm">Unassigned</div>
                    </td>
                    {sortedDates.map(date => {
                      const unassigned = shifts.filter(s => !s.employee_id && s.shift_date === date);
                      return (
                        <td key={date} className="border border-white/10 px-1 py-1 text-center align-top">
                          {unassigned.length > 0 ? (
                            <div className="space-y-1">
                              {unassigned.map(s => (
                                <button
                                  key={s.shift_id}
                                  onClick={() => openEditModal(s)}
                                  className="w-full text-xs px-2 py-1 rounded bg-red-500/20 border border-red-500/40 text-red-300 hover:bg-red-500/30 transition-colors"
                                  title="Click to edit timing"
                                >
                                  {s.shift_type}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <span className="text-gray-700 text-xs">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {/* ==================== ROTATION FAIRNESS PANEL ==================== */}
        {viewMode === 'plan' && rotationStats.length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6">
            <div className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10">
              <h2 className="text-lg font-bold text-white mb-4">⚖️ Rotation Fairness</h2>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="text-left text-gray-400 px-3 py-2">Employee</th>
                      <th className="text-left text-gray-400 px-3 py-2">Level</th>
                      {rotationStats.length > 0 && Object.keys(rotationStats[0].by_type).map(t => (
                        <th key={t} className="text-center text-gray-400 px-3 py-2">{t}</th>
                      ))}
                      <th className="text-center text-gray-400 px-3 py-2">Total</th>
                      <th className="text-left text-gray-400 px-3 py-2">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rotationStats.map(stat => {
                      const counts = Object.values(stat.by_type);
                      const max = Math.max(...counts, 1);
                      const min = Math.min(...counts);
                      const isBalanced = max - min <= 1;
                      return (
                        <tr key={stat.employee_id} className="border-b border-white/5 hover:bg-white/5">
                          <td className="px-3 py-2 text-white font-medium">{stat.employee_name}</td>
                          <td className="px-3 py-2">
                            <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                              stat.position === 'L3' ? 'bg-purple-500/20 text-purple-300' : 'bg-blue-500/20 text-blue-300'
                            }`}>{stat.position}</span>
                          </td>
                          {Object.entries(stat.by_type).map(([type, count]) => (
                            <td key={type} className="px-3 py-2 text-center">
                              <div className="flex flex-col items-center gap-1">
                                <span className="text-white font-semibold">{count}</span>
                                <div className="w-12 bg-gray-700 rounded-full h-1.5">
                                  <div
                                    className="bg-blue-500 h-1.5 rounded-full"
                                    style={{ width: `${max > 0 ? (count / max) * 100 : 0}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                          ))}
                          <td className="px-3 py-2 text-center text-white font-bold">{stat.total_shifts}</td>
                          <td className="px-3 py-2">
                            <span className={`px-2 py-1 rounded text-xs font-semibold ${
                              isBalanced ? 'bg-green-500/20 text-green-400' : 'bg-orange-500/20 text-orange-400'
                            }`}>
                              {isBalanced ? '✓ Balanced' : '⚠ Skewed'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {/* ==================== TABLE VIEW ==================== */}
        {viewMode === 'table' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left text-gray-400 text-sm px-4 py-3">Date</th>
                  <th className="text-left text-gray-400 text-sm px-4 py-3">Shift</th>
                  <th className="text-left text-gray-400 text-sm px-4 py-3">Time</th>
                  <th className="text-left text-gray-400 text-sm px-4 py-3">Department</th>
                  <th className="text-left text-gray-400 text-sm px-4 py-3">Position</th>
                  <th className="text-left text-gray-400 text-sm px-4 py-3">Assigned To</th>
                  <th className="text-left text-gray-400 text-sm px-4 py-3">Status</th>
                  <th className="text-left text-gray-400 text-sm px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shifts.map((shift) => (
                  <tr key={shift.shift_id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                    <td className="px-4 py-3 text-white text-sm">
                      {new Date(shift.shift_date + 'T00:00:00').toLocaleDateString('en-US', {
                        weekday: 'short', month: 'short', day: 'numeric'
                      })}
                    </td>
                    <td className="px-4 py-3 text-white font-semibold text-sm">{shift.shift_type}</td>
                    <td className="px-4 py-3 text-gray-300 text-sm">{shift.start_time} – {shift.end_time}</td>
                    <td className="px-4 py-3 text-gray-300 text-sm">{shift.department}</td>
                    <td className="px-4 py-3 text-gray-300 text-sm">{shift.required_position}</td>
                    <td className="px-4 py-3 text-sm">
                      {shift.employee_name
                        ? <span className="text-white">{shift.employee_name}</span>
                        : <span className="text-gray-500 italic">Unassigned</span>
                      }
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${
                        shift.status === 'Assigned' ? 'bg-green-500/20 text-green-400'
                        : shift.status === 'Unassigned' ? 'bg-red-500/20 text-red-400'
                        : 'bg-gray-500/20 text-gray-400'
                      }`}>
                        {shift.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => openEditModal(shift)}
                        className="text-xs text-blue-400 hover:text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 px-3 py-1 rounded transition-colors"
                      >
                        Edit Timing
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shifts.length === 0 && (
              <div className="text-center py-12">
                <p className="text-gray-400">No shifts found</p>
              </div>
            )}
          </motion.div>
        )}

        {/* ==================== CARDS VIEW ==================== */}
        {viewMode === 'cards' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            {Object.entries(groupedShifts).sort().map(([date, dateShifts]) => (
              <div
                key={date}
                className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10"
              >
                <h2 className="text-xl font-bold text-white mb-4">
                  {new Date(date + 'T00:00:00').toLocaleDateString('en-US', {
                    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
                  })}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {dateShifts.map((shift) => (
                    <div
                      key={shift.shift_id}
                      className={`p-4 rounded-lg border ${
                        shift.status === 'Assigned'
                          ? 'bg-green-500/10 border-green-500/30'
                          : 'bg-red-500/10 border-red-500/30'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h3 className="text-white font-semibold">{shift.shift_type}</h3>
                          <p className="text-gray-400 text-sm">{shift.department}</p>
                        </div>
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${
                          shift.status === 'Assigned' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
                        }`}>
                          {shift.status}
                        </span>
                      </div>
                      <div className="space-y-1 text-sm mb-3">
                        <div className="flex justify-between">
                          <span className="text-gray-400">Time:</span>
                          <span className="text-white">{shift.start_time} – {shift.end_time}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">Position:</span>
                          <span className="text-white">{shift.required_position}</span>
                        </div>
                        {shift.employee_name && (
                          <div className="flex justify-between">
                            <span className="text-gray-400">Assigned to:</span>
                            <span className="text-white">{shift.employee_name}</span>
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => openEditModal(shift)}
                        className="w-full text-xs text-blue-400 hover:text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 px-3 py-1.5 rounded transition-colors"
                      >
                        Edit Timing
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {shifts.length === 0 && (
              <div className="text-center py-12">
                <p className="text-gray-400 text-lg">No shifts found for the selected period</p>
              </div>
            )}
          </motion.div>
        )}
      </div>

      {/* ==================== EDIT TIMING MODAL ==================== */}
      <AnimatePresence>
        {editShift && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={(e) => e.target === e.currentTarget && setEditShift(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-800 border border-white/10 rounded-2xl p-8 w-full max-w-md"
            >
              <h2 className="text-2xl font-bold text-white mb-1">Edit Shift Timing</h2>
              <p className="text-gray-400 text-sm mb-6">
                {new Date(editShift.shift_date + 'T00:00:00').toLocaleDateString('en-US', {
                  weekday: 'long', month: 'long', day: 'numeric'
                })}
                {editShift.employee_name && ` · ${editShift.employee_name}`}
              </p>
              <div className="space-y-4">
                <div>
                  <label className="block text-gray-400 text-sm mb-1">Shift Label</label>
                  <input
                    type="text"
                    value={editForm.shift_type}
                    onChange={(e) => setEditForm({ ...editForm, shift_type: e.target.value })}
                    className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
                    placeholder="e.g. S1, S2"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-gray-400 text-sm mb-1">Start Time</label>
                    <input
                      type="time"
                      value={editForm.start_time}
                      onChange={(e) => setEditForm({ ...editForm, start_time: e.target.value })}
                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-400 text-sm mb-1">End Time</label>
                    <input
                      type="time"
                      value={editForm.end_time}
                      onChange={(e) => setEditForm({ ...editForm, end_time: e.target.value })}
                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                </div>
                <div className="bg-white/5 rounded-lg p-3 text-sm text-gray-400">
                  Duration: {(() => {
                    const [sh, sm] = editForm.start_time.split(':').map(Number);
                    const [eh, em] = editForm.end_time.split(':').map(Number);
                    let mins = (eh * 60 + em) - (sh * 60 + sm);
                    if (mins < 0) mins += 24 * 60;
                    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
                  })()}
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setEditShift(null)}
                  className="flex-1 bg-white/10 hover:bg-white/20 text-white py-3 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveShift}
                  disabled={saving}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Made with Bob
