// ==================== Employee Types ====================

export interface Employee {
  employee_id: number;
  name: string;
  email: string;
  phone?: string;
  position: string;
  department: string;
  employment_type: string;
  hire_date: string;
  is_active: boolean;
  max_hours_per_week: number;
  skills?: string;
}

export interface EmployeeCreate {
  name: string;
  email: string;
  phone?: string;
  position: string;
  department: string;
  employment_type: string;
  hire_date: string;
  max_hours_per_week?: number;
  skills?: string;
}

export interface EmployeeUpdate {
  name?: string;
  email?: string;
  phone?: string;
  position?: string;
  department?: string;
  employment_type?: string;
  max_hours_per_week?: number;
  skills?: string;
  is_active?: boolean;
}

// ==================== Shift Types ====================

export interface Shift {
  shift_id: number;
  employee_id?: number;
  shift_date: string;
  start_time: string;
  end_time: string;
  shift_type: string;
  department: string;
  required_position: string;
  status: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface ShiftWithEmployee extends Shift {
  employee_name?: string;
  employee_email?: string;
}

export interface ShiftCreate {
  shift_date: string;
  start_time: string;
  end_time: string;
  shift_type: string;
  department: string;
  required_position: string;
  notes?: string;
}

export interface ShiftAssign {
  employee_id: number;
}

export interface ShiftUpdate {
  employee_id?: number;
  shift_date?: string;
  start_time?: string;
  end_time?: string;
  shift_type?: string;
  status?: string;
  notes?: string;
}

// ==================== Leave Types ====================

export interface Leave {
  leave_id: number;
  employee_id: number;
  leave_type: string;
  start_date: string;
  end_date: string;
  status: string;
  reason?: string;
  approved_by?: number;
  request_date: string;
  response_date?: string;
  notes?: string;
}

export interface LeaveWithEmployee extends Leave {
  employee_name: string;
  employee_email: string;
  approver_name?: string;
}

export interface LeaveRequest {
  employee_id: number;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason?: string;
}

export interface LeaveApproval {
  approved_by: number;
  status: string;
  notes?: string;
}

// ==================== AI Optimization Types ====================

export interface ShiftConflict {
  conflict_type: string;
  severity: string;
  description: string;
  affected_shifts: number[];
  affected_employees: number[];
  suggestion: string;
}

export interface ShiftOptimizationResult {
  total_shifts: number;
  assigned_shifts: number;
  unassigned_shifts: number;
  conflicts: ShiftConflict[];
  coverage_percentage: number;
  recommendations: string[];
}

export interface EmployeeWorkload {
  employee_id: number;
  employee_name: string;
  total_hours: number;
  shift_count: number;
  utilization_percentage: number;
  status: string;
}

export interface ShiftSuggestion {
  employee_id: number;
  employee_name: string;
  score: number;
  current_weekly_hours: number;
  utilization_percentage: number;
  reasons: string[];
}

// ==================== Response Types ====================

export interface ErrorResponse {
  success: false;
  error: string;
  error_code: string;
  details?: string;
}

export interface SuccessResponse {
  success: true;
  message: string;
  data?: any;
}

// ==================== Filter Types ====================

export interface EmployeeFilters {
  department?: string;
  position?: string;
  is_active?: boolean;
}

export interface ShiftFilters {
  department?: string;
  status?: string;
  start_date?: string;
  end_date?: string;
  employee_id?: number;
}

export interface LeaveFilters {
  employee_id?: number;
  status?: string;
  leave_type?: string;
  start_date?: string;
  end_date?: string;
}

// ==================== Constants ====================

export const SHIFT_TYPES = ['Morning', 'Evening', 'Night', 'On-call'] as const;
export const SHIFT_STATUSES = ['Assigned', 'Unassigned', 'Completed', 'Cancelled'] as const;
export const LEAVE_TYPES = ['Sick', 'Vacation', 'Personal', 'Emergency'] as const;
export const LEAVE_STATUSES = ['Pending', 'Approved', 'Rejected', 'Cancelled'] as const;
export const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract'] as const;
export const CONFLICT_SEVERITIES = ['High', 'Medium', 'Low'] as const;

export type ShiftType = typeof SHIFT_TYPES[number];
export type ShiftStatus = typeof SHIFT_STATUSES[number];
export type LeaveType = typeof LEAVE_TYPES[number];
export type LeaveStatus = typeof LEAVE_STATUSES[number];
export type EmploymentType = typeof EMPLOYMENT_TYPES[number];
export type ConflictSeverity = typeof CONFLICT_SEVERITIES[number];

// Made with Bob
