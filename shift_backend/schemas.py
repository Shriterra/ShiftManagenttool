from pydantic import BaseModel, EmailStr
from typing import Optional, List


# ==================== Employee Schemas ====================

class EmployeeCreate(BaseModel):
    name: str
    email: EmailStr
    phone: Optional[str] = None
    position: str
    department: str
    employment_type: str
    hire_date: str
    max_hours_per_week: int = 40
    skills: Optional[str] = None


class EmployeeUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    position: Optional[str] = None
    department: Optional[str] = None
    employment_type: Optional[str] = None
    max_hours_per_week: Optional[int] = None
    skills: Optional[str] = None
    is_active: Optional[bool] = None


class EmployeeOut(BaseModel):
    employee_id: int
    name: str
    email: str
    phone: Optional[str]
    position: str
    department: str
    employment_type: str
    hire_date: str
    is_active: bool
    max_hours_per_week: int
    skills: Optional[str]

    class Config:
        from_attributes = True


# ==================== Shift Schemas ====================

class ShiftCreate(BaseModel):
    shift_date: str
    start_time: str
    end_time: str
    shift_type: str
    department: str
    required_position: str
    notes: Optional[str] = None


class ShiftAssign(BaseModel):
    employee_id: int


class ShiftUpdate(BaseModel):
    employee_id: Optional[int] = None
    shift_date: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    shift_type: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None


class ShiftOut(BaseModel):
    shift_id: int
    employee_id: Optional[int]
    shift_date: str
    start_time: str
    end_time: str
    shift_type: str
    department: str
    required_position: str
    status: str
    notes: Optional[str]
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True


class ShiftWithEmployee(ShiftOut):
    employee_name: Optional[str] = None
    employee_email: Optional[str] = None


# ==================== Leave Schemas ====================

class LeaveRequest(BaseModel):
    employee_id: int
    leave_type: str
    start_date: str
    end_date: str
    reason: Optional[str] = None


class LeaveApproval(BaseModel):
    approved_by: int
    status: str  # "Approved" or "Rejected"
    notes: Optional[str] = None


class LeaveOut(BaseModel):
    leave_id: int
    employee_id: int
    leave_type: str
    start_date: str
    end_date: str
    status: str
    reason: Optional[str]
    approved_by: Optional[int]
    request_date: str
    response_date: Optional[str]
    notes: Optional[str]

    class Config:
        from_attributes = True


class LeaveWithEmployee(LeaveOut):
    employee_name: str
    employee_email: str
    approver_name: Optional[str] = None


# ==================== Shift Swap Schemas ====================

class ShiftSwapCreate(BaseModel):
    requesting_employee_id: int
    target_employee_id: int
    shift_id: int
    reason: Optional[str] = None


class ShiftSwapResponse(BaseModel):
    status: str  # "Approved" or "Rejected"


class ShiftSwapOut(BaseModel):
    swap_id: int
    requesting_employee_id: int
    target_employee_id: int
    shift_id: int
    status: str
    request_date: str
    response_date: Optional[str]
    reason: Optional[str]

    class Config:
        from_attributes = True


# ==================== AI Analysis Schemas ====================

class ShiftConflict(BaseModel):
    conflict_type: str
    severity: str  # "High", "Medium", "Low"
    description: str
    affected_shifts: List[int]
    affected_employees: List[int]
    suggestion: str


class ShiftOptimizationResult(BaseModel):
    total_shifts: int
    assigned_shifts: int
    unassigned_shifts: int
    conflicts: List[ShiftConflict]
    coverage_percentage: float
    recommendations: List[str]


class EmployeeWorkload(BaseModel):
    employee_id: int
    employee_name: str
    total_hours: float
    shift_count: int
    utilization_percentage: float
    status: str  # "Underutilized", "Optimal", "Overworked"


# ==================== Rotation Schema ====================

class RotationResult(BaseModel):
    assigned: int
    skipped_on_leave: int
    skipped_conflict: int
    details: List[str]


# ==================== Error Response ====================

class ErrorResponse(BaseModel):
    success: bool = False
    error: str
    error_code: str
    details: Optional[str] = None


# ==================== Success Response ====================

class SuccessResponse(BaseModel):
    success: bool = True
    message: str
    data: Optional[dict] = None

# ==================== Audit Log Schemas ====================

class AuditLogOut(BaseModel):
    log_id: int
    timestamp: str
    action: str
    resource: str
    resource_id: Optional[str]
    actor: str
    detail: Optional[str]
    ip_address: Optional[str]
    status: str

    class Config:
        from_attributes = True


class AuditSummary(BaseModel):
    total_events: int
    by_action: dict
    by_resource: dict
    recent: List[AuditLogOut]

# Made with Bob
