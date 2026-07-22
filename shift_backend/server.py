from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastmcp import FastMCP
from sqlalchemy.orm import Session
from typing import Union, List, Optional
from dotenv import load_dotenv
from db import SessionLocal, init_db, get_db
from seed import seed
from services import employee, shift, leave, ai_optimizer, rotation, audit, watsonx
from schemas import (
    EmployeeCreate, EmployeeUpdate, EmployeeOut,
    ShiftCreate, ShiftAssign, ShiftUpdate, ShiftOut, ShiftWithEmployee,
    LeaveRequest, LeaveApproval, LeaveOut, LeaveWithEmployee,
    ShiftConflict, ShiftOptimizationResult, EmployeeWorkload,
    RotationResult, ErrorResponse, SuccessResponse,
    AuditLogOut, AuditSummary
)

load_dotenv()  # loads shift_backend/.env so WATSONX_* vars are available


# ==================== MCP SERVER (for AI agents) ====================
# NOTE: MCP server must be created before FastAPI app to properly combine lifespans

mcp = FastMCP("Shift Management Tool")


@mcp.tool()
def list_employees_mcp(department: str = None, position: str = None) -> list[EmployeeOut]:
    """List all employees with optional filters by department and position."""
    db = SessionLocal()
    try:
        return employee.list_employees(db, department, position)
    finally:
        db.close()


@mcp.tool()
def create_employee_mcp(name: str, email: str, position: str, department: str, employment_type: str, hire_date: str) -> EmployeeOut:
    """Create a new employee."""
    db = SessionLocal()
    try:
        emp_data = EmployeeCreate(
            name=name,
            email=email,
            position=position,
            department=department,
            employment_type=employment_type,
            hire_date=hire_date
        )
        result = employee.create_employee(db, emp_data)
        if isinstance(result, ErrorResponse):
            raise Exception(result.details or result.error)
        return result
    finally:
        db.close()


@mcp.tool()
def list_shifts_mcp(department: str = None, status: str = None, start_date: str = None, end_date: str = None) -> list[ShiftWithEmployee]:
    """List all shifts with optional filters."""
    db = SessionLocal()
    try:
        return shift.list_shifts(db, department, status, start_date, end_date)
    finally:
        db.close()


@mcp.tool()
def assign_shift_mcp(shift_id: int, employee_id: int) -> ShiftOut:
    """Assign a shift to an employee."""
    db = SessionLocal()
    try:
        assignment = ShiftAssign(employee_id=employee_id)
        result = shift.assign_shift(db, shift_id, assignment)
        if isinstance(result, ErrorResponse):
            raise Exception(result.details or result.error)
        return result
    finally:
        db.close()


@mcp.tool()
def request_leave_mcp(employee_id: int, leave_type: str, start_date: str, end_date: str, reason: str = None) -> LeaveOut:
    """Create a leave request for an employee."""
    db = SessionLocal()
    try:
        leave_data = LeaveRequest(
            employee_id=employee_id,
            leave_type=leave_type,
            start_date=start_date,
            end_date=end_date,
            reason=reason
        )
        result = leave.create_leave_request(db, leave_data)
        if isinstance(result, ErrorResponse):
            raise Exception(result.details or result.error)
        return result
    finally:
        db.close()


@mcp.tool()
def optimize_shifts_mcp(start_date: str, end_date: str) -> dict:
    """Analyze and optimize shift schedule for a date range. Returns structured data plus a watsonx.ai Granite narrative briefing."""
    db = SessionLocal()
    try:
        result = ai_optimizer.optimize_shifts(db, start_date, end_date)
        high_conflicts = [c.description for c in result.conflicts if c.severity == "High"]
        narrative = watsonx.generate_schedule_briefing(
            start_date=start_date,
            end_date=end_date,
            total_shifts=result.total_shifts,
            assigned_shifts=result.assigned_shifts,
            unassigned_shifts=result.unassigned_shifts,
            coverage_pct=result.coverage_percentage,
            high_conflicts=high_conflicts,
            recommendations=result.recommendations,
        )
        return {**result.model_dump(), "narrative": narrative}
    finally:
        db.close()


# Create the MCP HTTP app for mounting
mcp_app = mcp.http_app()


# ==================== LIFESPAN ====================

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    init_db()
    seed()
    yield
    # Shutdown (nothing to do)


# ==================== FASTAPI APP (REST + Swagger UI) ====================

app = FastAPI(
    title="Shift Management Tool",
    description="AI-driven shift roster management with employee, shift, and leave management",
    version="2.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["Health"])
def health_check():
    """Health check endpoint."""
    return {"status": "OK", "service": "Shift Management Tool"}


# ==================== EMPLOYEE ENDPOINTS ====================

@app.post("/employees", response_model=Union[EmployeeOut, ErrorResponse], tags=["Employees"])
def create_employee_endpoint(emp_data: EmployeeCreate, request: Request, db: Session = Depends(get_db)):
    """Create a new employee."""
    result = employee.create_employee(db, emp_data)
    if not isinstance(result, ErrorResponse):
        audit.log_event(db, "CREATE", "employees", getattr(result, "employee_id", None),
                        f"Created employee: {emp_data.name}", ip_address=request.client.host if request.client else None)
    return result


@app.get("/employees", response_model=List[EmployeeOut], tags=["Employees"])
def list_employees_endpoint(
    department: Optional[str] = None,
    position: Optional[str] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    """List all employees with optional filters."""
    return employee.list_employees(db, department, position, is_active)


@app.get("/employees/{employee_id}", response_model=Union[EmployeeOut, ErrorResponse], tags=["Employees"])
def get_employee_endpoint(employee_id: int, db: Session = Depends(get_db)):
    """Get employee by ID."""
    return employee.get_employee(db, employee_id)


@app.put("/employees/{employee_id}", response_model=Union[EmployeeOut, ErrorResponse], tags=["Employees"])
def update_employee_endpoint(employee_id: int, emp_data: EmployeeUpdate, request: Request, db: Session = Depends(get_db)):
    """Update employee information."""
    result = employee.update_employee(db, employee_id, emp_data)
    if not isinstance(result, ErrorResponse):
        audit.log_event(db, "UPDATE", "employees", employee_id,
                        f"Updated employee #{employee_id}", ip_address=request.client.host if request.client else None)
    return result


@app.delete("/employees/{employee_id}", response_model=Union[dict, ErrorResponse], tags=["Employees"])
def delete_employee_endpoint(employee_id: int, request: Request, db: Session = Depends(get_db)):
    """Deactivate an employee."""
    result = employee.delete_employee(db, employee_id)
    audit.log_event(db, "DELETE", "employees", employee_id,
                    f"Deactivated employee #{employee_id}", ip_address=request.client.host if request.client else None)
    return result


@app.get("/employees/email/{email}", response_model=Union[EmployeeOut, ErrorResponse], tags=["Employees"])
def get_employee_by_email_endpoint(email: str, db: Session = Depends(get_db)):
    """Get employee by email."""
    return employee.get_employee_by_email(db, email)


@app.get("/departments", response_model=List[str], tags=["Employees"])
def get_departments_endpoint(db: Session = Depends(get_db)):
    """Get list of all departments."""
    return employee.get_departments(db)


@app.get("/positions", response_model=List[str], tags=["Employees"])
def get_positions_endpoint(db: Session = Depends(get_db)):
    """Get list of all positions."""
    return employee.get_positions(db)


# ==================== SHIFT ENDPOINTS ====================

@app.post("/shifts", response_model=Union[ShiftOut, ErrorResponse], tags=["Shifts"])
def create_shift_endpoint(shift_data: ShiftCreate, request: Request, db: Session = Depends(get_db)):
    """Create a new shift."""
    result = shift.create_shift(db, shift_data)
    if not isinstance(result, ErrorResponse):
        audit.log_event(db, "CREATE", "shifts", getattr(result, "shift_id", None),
                        f"Created shift {shift_data.shift_type} on {shift_data.shift_date}", ip_address=request.client.host if request.client else None)
    return result


@app.get("/shifts", response_model=List[ShiftWithEmployee], tags=["Shifts"])
def list_shifts_endpoint(
    department: Optional[str] = None,
    status: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    employee_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    """List all shifts with optional filters."""
    return shift.list_shifts(db, department, status, start_date, end_date, employee_id)


@app.get("/shifts/employee/{employee_id}", response_model=List[ShiftOut], tags=["Shifts"])
def get_employee_shifts_endpoint(
    employee_id: int,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Get all shifts for a specific employee."""
    return shift.get_employee_shifts(db, employee_id, start_date, end_date)


@app.get("/shifts/unassigned", response_model=List[ShiftOut], tags=["Shifts"])
def get_unassigned_shifts_endpoint(department: Optional[str] = None, db: Session = Depends(get_db)):
    """Get all unassigned shifts."""
    return shift.get_unassigned_shifts(db, department)


@app.post("/shifts/auto-assign", response_model=RotationResult, tags=["Rotation"])
def auto_assign_rotation_endpoint(
    start_date: Optional[str] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="End date (YYYY-MM-DD)"),
    overwrite: bool = Query(False, description="Re-assign already-assigned shifts too"),
    db: Session = Depends(get_db)
):
    """Auto-assign unassigned shifts using fair round-robin rotation across eligible employees."""
    return rotation.auto_assign_rotation(db, start_date, end_date, overwrite)


@app.get("/shifts/rotation-stats", response_model=List[dict], tags=["Rotation"])
def rotation_stats_endpoint(
    start_date: str = Query(..., description="Start date (YYYY-MM-DD)"),
    end_date: str = Query(..., description="End date (YYYY-MM-DD)"),
    db: Session = Depends(get_db)
):
    """Get per-employee shift-type distribution for fairness analysis."""
    return rotation.get_rotation_stats(db, start_date, end_date)


@app.get("/shifts/{shift_id}", response_model=Union[ShiftOut, ErrorResponse], tags=["Shifts"])
def get_shift_endpoint(shift_id: int, db: Session = Depends(get_db)):
    """Get shift by ID."""
    return shift.get_shift(db, shift_id)


@app.post("/shifts/{shift_id}/assign", response_model=Union[ShiftOut, ErrorResponse], tags=["Shifts"])
def assign_shift_endpoint(shift_id: int, assignment: ShiftAssign, request: Request, db: Session = Depends(get_db)):
    """Assign a shift to an employee."""
    result = shift.assign_shift(db, shift_id, assignment)
    if not isinstance(result, ErrorResponse):
        audit.log_event(db, "ASSIGN", "shifts", shift_id,
                        f"Assigned shift #{shift_id} to employee #{assignment.employee_id}", ip_address=request.client.host if request.client else None)
    return result


@app.post("/shifts/{shift_id}/unassign", response_model=Union[ShiftOut, ErrorResponse], tags=["Shifts"])
def unassign_shift_endpoint(shift_id: int, request: Request, db: Session = Depends(get_db)):
    """Unassign a shift from an employee."""
    result = shift.unassign_shift(db, shift_id)
    if not isinstance(result, ErrorResponse):
        audit.log_event(db, "UNASSIGN", "shifts", shift_id,
                        f"Unassigned shift #{shift_id}", ip_address=request.client.host if request.client else None)
    return result


@app.put("/shifts/{shift_id}", response_model=Union[ShiftOut, ErrorResponse], tags=["Shifts"])
def update_shift_endpoint(shift_id: int, shift_data: ShiftUpdate, request: Request, db: Session = Depends(get_db)):
    """Update shift information."""
    result = shift.update_shift(db, shift_id, shift_data)
    if not isinstance(result, ErrorResponse):
        audit.log_event(db, "UPDATE", "shifts", shift_id,
                        f"Updated shift #{shift_id}", ip_address=request.client.host if request.client else None)
    return result


@app.delete("/shifts/{shift_id}", response_model=Union[dict, ErrorResponse], tags=["Shifts"])
def delete_shift_endpoint(shift_id: int, request: Request, db: Session = Depends(get_db)):
    """Delete a shift."""
    result = shift.delete_shift(db, shift_id)
    audit.log_event(db, "DELETE", "shifts", shift_id,
                    f"Deleted shift #{shift_id}", ip_address=request.client.host if request.client else None)
    return result


# ==================== LEAVE ENDPOINTS ====================

@app.post("/leaves", response_model=Union[LeaveOut, ErrorResponse], tags=["Leaves"])
def create_leave_request_endpoint(leave_data: LeaveRequest, request: Request, db: Session = Depends(get_db)):
    """Create a new leave request."""
    result = leave.create_leave_request(db, leave_data)
    if not isinstance(result, ErrorResponse):
        audit.log_event(db, "CREATE", "leaves", getattr(result, "leave_id", None),
                        f"Leave request by employee #{leave_data.employee_id} ({leave_data.leave_type})", ip_address=request.client.host if request.client else None)
    return result


@app.get("/leaves", response_model=List[LeaveWithEmployee], tags=["Leaves"])
def list_leaves_endpoint(
    employee_id: Optional[int] = None,
    status: Optional[str] = None,
    leave_type: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """List all leave requests with optional filters."""
    return leave.list_leaves(db, employee_id, status, leave_type, start_date, end_date)


@app.get("/leaves/employee/{employee_id}", response_model=List[LeaveOut], tags=["Leaves"])
def get_employee_leaves_endpoint(
    employee_id: int,
    status: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Get all leave requests for a specific employee."""
    return leave.get_employee_leaves(db, employee_id, status)


@app.get("/leaves/pending", response_model=List[LeaveWithEmployee], tags=["Leaves"])
def get_pending_leaves_endpoint(db: Session = Depends(get_db)):
    """Get all pending leave requests."""
    return leave.get_pending_leaves(db)


@app.get("/leaves/{leave_id}", response_model=Union[LeaveWithEmployee, ErrorResponse], tags=["Leaves"])
def get_leave_endpoint(leave_id: int, db: Session = Depends(get_db)):
    """Get leave request by ID."""
    return leave.get_leave(db, leave_id)


@app.post("/leaves/{leave_id}/approve", response_model=Union[LeaveOut, ErrorResponse], tags=["Leaves"])
def approve_leave_endpoint(leave_id: int, approval: LeaveApproval, request: Request, db: Session = Depends(get_db)):
    """Approve or reject a leave request."""
    result = leave.approve_leave(db, leave_id, approval)
    if not isinstance(result, ErrorResponse):
        audit.log_event(db, "APPROVE", "leaves", leave_id,
                        f"Leave #{leave_id} → {approval.status} by employee #{approval.approved_by}", ip_address=request.client.host if request.client else None)
    return result


@app.post("/leaves/{leave_id}/cancel", response_model=Union[LeaveOut, ErrorResponse], tags=["Leaves"])
def cancel_leave_endpoint(leave_id: int, request: Request, employee_id: int = Query(...), db: Session = Depends(get_db)):
    """Cancel a leave request."""
    result = leave.cancel_leave(db, leave_id, employee_id)
    if not isinstance(result, ErrorResponse):
        audit.log_event(db, "CANCEL", "leaves", leave_id,
                        f"Leave #{leave_id} cancelled by employee #{employee_id}", ip_address=request.client.host if request.client else None)
    return result


# ==================== AI OPTIMIZATION ENDPOINTS ====================

@app.get("/ai/conflicts", response_model=List[ShiftConflict], tags=["AI Optimization"])
def detect_conflicts_endpoint(
    start_date: str = Query(..., description="Start date (YYYY-MM-DD)"),
    end_date: str = Query(..., description="End date (YYYY-MM-DD)"),
    db: Session = Depends(get_db)
):
    """Detect shift conflicts using AI analysis."""
    return ai_optimizer.detect_shift_conflicts(db, start_date, end_date)


@app.get("/ai/optimize", response_model=ShiftOptimizationResult, tags=["AI Optimization"])
def optimize_shifts_endpoint(
    start_date: str = Query(..., description="Start date (YYYY-MM-DD)"),
    end_date: str = Query(..., description="End date (YYYY-MM-DD)"),
    db: Session = Depends(get_db)
):
    """Analyze and optimize shift schedule."""
    return ai_optimizer.optimize_shifts(db, start_date, end_date)


@app.get("/ai/workload", response_model=List[EmployeeWorkload], tags=["AI Optimization"])
def analyze_workload_endpoint(
    start_date: str = Query(..., description="Start date (YYYY-MM-DD)"),
    end_date: str = Query(..., description="End date (YYYY-MM-DD)"),
    db: Session = Depends(get_db)
):
    """Analyze employee workload distribution."""
    return ai_optimizer.analyze_employee_workload(db, start_date, end_date)


@app.get("/ai/suggest/{shift_id}", response_model=List[dict], tags=["AI Optimization"])
def suggest_assignments_endpoint(shift_id: int, db: Session = Depends(get_db)):
    """Get AI-driven suggestions for shift assignment."""
    return ai_optimizer.suggest_shift_assignments(db, shift_id)


@app.get("/ai/narrative", response_model=dict, tags=["watsonx.ai"])
def watsonx_narrative_endpoint(
    start_date: str = Query(..., description="Start date (YYYY-MM-DD)"),
    end_date: str = Query(..., description="End date (YYYY-MM-DD)"),
    db: Session = Depends(get_db)
):
    """
    Call watsonx.ai Granite to generate a natural-language manager briefing
    for the shift schedule in the given date range.

    Requires WATSONX_API_KEY and WATSONX_PROJECT_ID in shift_backend/.env.
    Returns gracefully degraded response if credentials are not configured.
    """
    result = ai_optimizer.optimize_shifts(db, start_date, end_date)
    high_conflicts = [c.description for c in result.conflicts if c.severity == "High"]
    narrative = watsonx.generate_schedule_briefing(
        start_date=start_date,
        end_date=end_date,
        total_shifts=result.total_shifts,
        assigned_shifts=result.assigned_shifts,
        unassigned_shifts=result.unassigned_shifts,
        coverage_pct=result.coverage_percentage,
        high_conflicts=high_conflicts,
        recommendations=result.recommendations,
    )
    return {
        "start_date": start_date,
        "end_date": end_date,
        "coverage_percentage": result.coverage_percentage,
        **narrative,
    }


# ==================== AUDIT LOG ENDPOINTS ====================

@app.get("/audit-logs", response_model=List[AuditLogOut], tags=["Security"])
def list_audit_logs_endpoint(
    resource: Optional[str] = Query(None, description="Filter by resource (employees/shifts/leaves)"),
    action: Optional[str] = Query(None, description="Filter by action (CREATE/UPDATE/DELETE/ASSIGN/APPROVE)"),
    limit: int = Query(100, description="Max records to return"),
    db: Session = Depends(get_db)
):
    """List audit log events with optional filters."""
    return audit.list_logs(db, resource, action, limit)


@app.get("/audit-logs/summary", response_model=AuditSummary, tags=["Security"])
def audit_summary_endpoint(db: Session = Depends(get_db)):
    """Get aggregated audit log summary: totals by action and resource."""
    return audit.get_summary(db)


# ==================== MOUNT MCP INTO FASTAPI ====================

app.mount("/mcp", mcp_app)


# ==================== MAIN ====================

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080)

# Made with Bob
