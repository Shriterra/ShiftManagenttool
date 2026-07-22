import axios from 'axios';
import type {
  Employee,
  EmployeeCreate,
  EmployeeUpdate,
  Shift,
  ShiftWithEmployee,
  ShiftCreate,
  ShiftAssign,
  ShiftUpdate,
  Leave,
  LeaveWithEmployee,
  LeaveRequest,
  LeaveApproval,
  ShiftConflict,
  ShiftOptimizationResult,
  EmployeeWorkload,
  ShiftSuggestion,
  EmployeeFilters,
  ShiftFilters,
  LeaveFilters,
} from '../types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ==================== Employee API ====================

export const employeeApi = {
  create: async (data: EmployeeCreate): Promise<Employee> => {
    const response = await api.post('/employees', data);
    return response.data;
  },

  list: async (filters?: EmployeeFilters): Promise<Employee[]> => {
    const response = await api.get('/employees', { params: filters });
    return response.data;
  },

  get: async (id: number): Promise<Employee> => {
    const response = await api.get(`/employees/${id}`);
    return response.data;
  },

  getByEmail: async (email: string): Promise<Employee> => {
    const response = await api.get(`/employees/email/${email}`);
    return response.data;
  },

  update: async (id: number, data: EmployeeUpdate): Promise<Employee> => {
    const response = await api.put(`/employees/${id}`, data);
    return response.data;
  },

  delete: async (id: number): Promise<{ success: boolean; message: string }> => {
    const response = await api.delete(`/employees/${id}`);
    return response.data;
  },

  getDepartments: async (): Promise<string[]> => {
    const response = await api.get('/departments');
    return response.data;
  },

  getPositions: async (): Promise<string[]> => {
    const response = await api.get('/positions');
    return response.data;
  },
};

// ==================== Shift API ====================

export const shiftApi = {
  create: async (data: ShiftCreate): Promise<Shift> => {
    const response = await api.post('/shifts', data);
    return response.data;
  },

  list: async (filters?: ShiftFilters): Promise<ShiftWithEmployee[]> => {
    const response = await api.get('/shifts', { params: filters });
    return response.data;
  },

  get: async (id: number): Promise<Shift> => {
    const response = await api.get(`/shifts/${id}`);
    return response.data;
  },

  assign: async (id: number, data: ShiftAssign): Promise<Shift> => {
    const response = await api.post(`/shifts/${id}/assign`, data);
    return response.data;
  },

  unassign: async (id: number): Promise<Shift> => {
    const response = await api.post(`/shifts/${id}/unassign`);
    return response.data;
  },

  update: async (id: number, data: ShiftUpdate): Promise<Shift> => {
    const response = await api.put(`/shifts/${id}`, data);
    return response.data;
  },

  delete: async (id: number): Promise<{ success: boolean; message: string }> => {
    const response = await api.delete(`/shifts/${id}`);
    return response.data;
  },

  getEmployeeShifts: async (
    employeeId: number,
    startDate?: string,
    endDate?: string
  ): Promise<Shift[]> => {
    const response = await api.get(`/shifts/employee/${employeeId}`, {
      params: { start_date: startDate, end_date: endDate },
    });
    return response.data;
  },

  getUnassigned: async (department?: string): Promise<Shift[]> => {
    const response = await api.get('/shifts/unassigned', {
      params: { department },
    });
    return response.data;
  },
};

// ==================== Leave API ====================

export const leaveApi = {
  create: async (data: LeaveRequest): Promise<Leave> => {
    const response = await api.post('/leaves', data);
    return response.data;
  },

  list: async (filters?: LeaveFilters): Promise<LeaveWithEmployee[]> => {
    const response = await api.get('/leaves', { params: filters });
    return response.data;
  },

  get: async (id: number): Promise<LeaveWithEmployee> => {
    const response = await api.get(`/leaves/${id}`);
    return response.data;
  },

  approve: async (id: number, data: LeaveApproval): Promise<Leave> => {
    const response = await api.post(`/leaves/${id}/approve`, data);
    return response.data;
  },

  cancel: async (id: number, employeeId: number): Promise<Leave> => {
    const response = await api.post(`/leaves/${id}/cancel`, null, {
      params: { employee_id: employeeId },
    });
    return response.data;
  },

  getEmployeeLeaves: async (
    employeeId: number,
    status?: string
  ): Promise<Leave[]> => {
    const response = await api.get(`/leaves/employee/${employeeId}`, {
      params: { status },
    });
    return response.data;
  },

  getPending: async (): Promise<LeaveWithEmployee[]> => {
    const response = await api.get('/leaves/pending');
    return response.data;
  },
};

// ==================== AI Optimization API ====================

export const aiApi = {
  detectConflicts: async (
    startDate: string,
    endDate: string
  ): Promise<ShiftConflict[]> => {
    const response = await api.get('/ai/conflicts', {
      params: { start_date: startDate, end_date: endDate },
    });
    return response.data;
  },

  optimizeShifts: async (
    startDate: string,
    endDate: string
  ): Promise<ShiftOptimizationResult> => {
    const response = await api.get('/ai/optimize', {
      params: { start_date: startDate, end_date: endDate },
    });
    return response.data;
  },

  analyzeWorkload: async (
    startDate: string,
    endDate: string
  ): Promise<EmployeeWorkload[]> => {
    const response = await api.get('/ai/workload', {
      params: { start_date: startDate, end_date: endDate },
    });
    return response.data;
  },

  suggestAssignments: async (shiftId: number): Promise<ShiftSuggestion[]> => {
    const response = await api.get(`/ai/suggest/${shiftId}`);
    return response.data;
  },
};

// ==================== Rotation API ====================

export interface RotationStat {
  employee_id: number;
  employee_name: string;
  position: string;
  total_shifts: number;
  by_type: Record<string, number>;
}

export interface RotationResult {
  assigned: number;
  skipped_on_leave: number;
  skipped_conflict: number;
  details: string[];
}

export const rotationApi = {
  autoAssign: async (
    startDate?: string,
    endDate?: string,
    overwrite = false
  ): Promise<RotationResult> => {
    const response = await api.post('/shifts/auto-assign', null, {
      params: { start_date: startDate, end_date: endDate, overwrite },
    });
    return response.data;
  },

  getStats: async (startDate: string, endDate: string): Promise<RotationStat[]> => {
    const response = await api.get('/shifts/rotation-stats', {
      params: { start_date: startDate, end_date: endDate },
    });
    return response.data;
  },
};

// ==================== Health Check ====================

export const healthCheck = async (): Promise<{ status: string; service: string }> => {
  const response = await api.get('/');
  return response.data;
};

export default api;

// Made with Bob
