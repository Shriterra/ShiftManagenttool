import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { employeeApi } from '../services/api';
import type { Employee, EmployeeCreate } from '../types';
import toast from 'react-hot-toast';

const EMPTY_FORM: EmployeeCreate = {
  name: '',
  email: '',
  phone: '',
  position: 'L2',
  department: 'Engineering',
  employment_type: 'Full-time',
  hire_date: new Date().toISOString().split('T')[0],
  max_hours_per_week: 40,
  skills: '',
};

export function Employees() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ department: '', position: '' });
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState<EmployeeCreate>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  useEffect(() => {
    loadEmployees();
  }, []);

  const loadEmployees = async () => {
    try {
      setLoading(true);
      const data = await employeeApi.list({ is_active: true });
      setEmployees(data);
    } catch (error) {
      console.error('Failed to load employees:', error);
      toast.error('Failed to load employees');
    } finally {
      setLoading(false);
    }
  };

  const handleAddEmployee = async () => {
    if (!form.name.trim() || !form.email.trim()) {
      toast.error('Name and email are required');
      return;
    }
    try {
      setSaving(true);
      await employeeApi.create(form);
      toast.success(`${form.name} added successfully`);
      setShowAddModal(false);
      setForm(EMPTY_FORM);
      loadEmployees();
    } catch (error) {
      toast.error('Failed to add employee');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveEmployee = async (id: number, name: string) => {
    try {
      await employeeApi.delete(id);
      toast.success(`${name} removed`);
      setConfirmDeleteId(null);
      loadEmployees();
    } catch (error) {
      toast.error('Failed to remove employee');
    }
  };

  const filteredEmployees = employees.filter(emp => {
    if (filter.department && emp.department !== filter.department) return false;
    if (filter.position && emp.position !== filter.position) return false;
    return true;
  });

  const departments = [...new Set(employees.map(e => e.department))];
  const positions = [...new Set(employees.map(e => e.position))];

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
          className="mb-8 flex items-center justify-between"
        >
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">Employee Management</h1>
            <p className="text-gray-400">Manage your workforce ({filteredEmployees.length} employees)</p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-xl transition-colors flex items-center gap-2"
          >
            <span className="text-xl">+</span> Add Employee
          </button>
        </motion.div>

        {/* Filters */}
        <div className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-gray-400 text-sm mb-2">Department</label>
              <select
                value={filter.department}
                onChange={(e) => setFilter({ ...filter, department: e.target.value })}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-4 py-2 text-white"
              >
                <option value="">All Departments</option>
                {departments.map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-gray-400 text-sm mb-2">Position</label>
              <select
                value={filter.position}
                onChange={(e) => setFilter({ ...filter, position: e.target.value })}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-4 py-2 text-white"
              >
                <option value="">All Positions</option>
                {positions.map(pos => (
                  <option key={pos} value={pos}>{pos}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                onClick={() => setFilter({ department: '', position: '' })}
                className="w-full bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg px-4 py-2 text-white transition-colors"
              >
                Clear Filters
              </button>
            </div>
          </div>
        </div>

        {/* Employee Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEmployees.map((employee) => (
            <motion.div
              key={employee.employee_id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10 hover:border-white/20 transition-all"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center text-white font-bold text-xl">
                  {employee.name.charAt(0)}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-1 rounded text-xs font-semibold ${
                    employee.employment_type === 'Full-time'
                      ? 'bg-green-500/20 text-green-400'
                      : 'bg-blue-500/20 text-blue-400'
                  }`}>
                    {employee.employment_type}
                  </span>
                  <button
                    onClick={() => setConfirmDeleteId(employee.employee_id)}
                    className="text-red-400 hover:text-red-300 hover:bg-red-500/10 p-1 rounded transition-colors"
                    title="Remove employee"
                  >
                    ✕
                  </button>
                </div>
              </div>
              <h3 className="text-xl font-bold text-white mb-1">{employee.name}</h3>
              <div className="space-y-1 mb-4">
                <p className="text-gray-400 text-sm flex items-center gap-2">
                  <span>✉️</span>
                  <a href={`mailto:${employee.email}`} className="hover:text-white transition-colors truncate">{employee.email}</a>
                </p>
                {employee.phone && (
                  <p className="text-gray-400 text-sm flex items-center gap-2">
                    <span>📞</span>
                    <a href={`tel:${employee.phone}`} className="hover:text-white transition-colors">{employee.phone}</a>
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Position:</span>
                  <span className="text-white font-semibold">{employee.position}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Department:</span>
                  <span className="text-white">{employee.department}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Max Hours/Week:</span>
                  <span className="text-white">{employee.max_hours_per_week}h</span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {filteredEmployees.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-400 text-lg">No employees found</p>
          </div>
        )}
      </div>

      {/* Add Employee Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={(e) => e.target === e.currentTarget && setShowAddModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-800 border border-white/10 rounded-2xl p-8 w-full max-w-lg"
            >
              <h2 className="text-2xl font-bold text-white mb-6">Add New Employee</h2>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-gray-400 text-sm mb-1">Full Name *</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="e.g. John Doe"
                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white placeholder-gray-500"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-400 text-sm mb-1">Email *</label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="john@company.com"
                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white placeholder-gray-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-gray-400 text-sm mb-1">Position</label>
                    <select
                      value={form.position}
                      onChange={(e) => setForm({ ...form, position: e.target.value })}
                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
                    >
                      <option value="L2">L2</option>
                      <option value="L3">L3</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-gray-400 text-sm mb-1">Department</label>
                    <input
                      type="text"
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value })}
                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-gray-400 text-sm mb-1">Employment Type</label>
                    <select
                      value={form.employment_type}
                      onChange={(e) => setForm({ ...form, employment_type: e.target.value })}
                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
                    >
                      <option value="Full-time">Full-time</option>
                      <option value="Part-time">Part-time</option>
                      <option value="Contract">Contract</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-gray-400 text-sm mb-1">Max Hours/Week</label>
                    <input
                      type="number"
                      value={form.max_hours_per_week}
                      onChange={(e) => setForm({ ...form, max_hours_per_week: Number(e.target.value) })}
                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-gray-400 text-sm mb-1">Hire Date</label>
                  <input
                    type="date"
                    value={form.hire_date}
                    onChange={(e) => setForm({ ...form, hire_date: e.target.value })}
                    className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => { setShowAddModal(false); setForm(EMPTY_FORM); }}
                  className="flex-1 bg-white/10 hover:bg-white/20 text-white py-3 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddEmployee}
                  disabled={saving}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors"
                >
                  {saving ? 'Adding...' : 'Add Employee'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Confirm Delete Modal */}
      <AnimatePresence>
        {confirmDeleteId !== null && (() => {
          const emp = employees.find(e => e.employee_id === confirmDeleteId);
          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-slate-800 border border-white/10 rounded-2xl p-8 w-full max-w-sm text-center"
              >
                <div className="text-5xl mb-4">⚠️</div>
                <h2 className="text-xl font-bold text-white mb-2">Remove Employee</h2>
                <p className="text-gray-400 mb-6">Remove <span className="text-white font-semibold">{emp?.name}</span>? This will deactivate their account.</p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setConfirmDeleteId(null)}
                    className="flex-1 bg-white/10 hover:bg-white/20 text-white py-3 rounded-xl transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => emp && handleRemoveEmployee(emp.employee_id, emp.name)}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-3 rounded-xl transition-colors"
                  >
                    Remove
                  </button>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}

// Made with Bob
