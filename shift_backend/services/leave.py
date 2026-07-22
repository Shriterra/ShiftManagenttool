from sqlalchemy.orm import Session
from models import Leave, Employee, Shift
from schemas import LeaveRequest, LeaveApproval, LeaveOut, LeaveWithEmployee, ErrorResponse
from typing import List, Union, Optional
from datetime import datetime


def create_leave_request(db: Session, leave_data: LeaveRequest) -> Union[LeaveOut, ErrorResponse]:
    """Create a new leave request."""
    try:
        # Check if employee exists
        employee = db.query(Employee).filter(Employee.employee_id == leave_data.employee_id).first()
        if not employee:
            return ErrorResponse(
                error="Employee not found",
                error_code="EMPLOYEE_NOT_FOUND",
                details=f"No employee found with ID {leave_data.employee_id}"
            )
        
        # Check for overlapping leave requests
        overlapping = db.query(Leave).filter(
            Leave.employee_id == leave_data.employee_id,
            Leave.status.in_(["Pending", "Approved"]),
            Leave.start_date <= leave_data.end_date,
            Leave.end_date >= leave_data.start_date
        ).first()
        
        if overlapping:
            return ErrorResponse(
                error="Overlapping leave request",
                error_code="LEAVE_OVERLAP",
                details=f"Employee already has a leave request from {overlapping.start_date} to {overlapping.end_date}"
            )
        
        now = datetime.now().isoformat()
        
        leave = Leave(
            employee_id=leave_data.employee_id,
            leave_type=leave_data.leave_type,
            start_date=leave_data.start_date,
            end_date=leave_data.end_date,
            status="Pending",
            reason=leave_data.reason,
            request_date=now
        )
        
        db.add(leave)
        db.commit()
        db.refresh(leave)
        
        return LeaveOut.model_validate(leave)
    except Exception as e:
        db.rollback()
        return ErrorResponse(
            error="Failed to create leave request",
            error_code="CREATE_FAILED",
            details=str(e)
        )


def get_leave(db: Session, leave_id: int) -> Union[LeaveWithEmployee, ErrorResponse]:
    """Get leave request by ID."""
    leave = db.query(Leave).filter(Leave.leave_id == leave_id).first()
    if not leave:
        return ErrorResponse(
            error="Leave request not found",
            error_code="NOT_FOUND",
            details=f"No leave request found with ID {leave_id}"
        )
    
    employee = db.query(Employee).filter(Employee.employee_id == leave.employee_id).first()
    approver = db.query(Employee).filter(Employee.employee_id == leave.approved_by).first() if leave.approved_by else None
    
    leave_dict = LeaveOut.model_validate(leave).model_dump()
    leave_dict['employee_name'] = employee.name if employee else "Unknown"
    leave_dict['employee_email'] = employee.email if employee else "Unknown"
    leave_dict['approver_name'] = approver.name if approver else None
    
    return LeaveWithEmployee(**leave_dict)


def list_leaves(
    db: Session,
    employee_id: Optional[int] = None,
    status: Optional[str] = None,
    leave_type: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
) -> List[LeaveWithEmployee]:
    """List all leave requests with optional filters."""
    query = db.query(Leave)
    
    if employee_id:
        query = query.filter(Leave.employee_id == employee_id)
    if status:
        query = query.filter(Leave.status == status)
    if leave_type:
        query = query.filter(Leave.leave_type == leave_type)
    if start_date:
        query = query.filter(Leave.end_date >= start_date)
    if end_date:
        query = query.filter(Leave.start_date <= end_date)
    
    leaves = query.all()
    
    result = []
    for leave in leaves:
        employee = db.query(Employee).filter(Employee.employee_id == leave.employee_id).first()
        approver = db.query(Employee).filter(Employee.employee_id == leave.approved_by).first() if leave.approved_by else None
        
        leave_dict = LeaveOut.model_validate(leave).model_dump()
        leave_dict['employee_name'] = employee.name if employee else "Unknown"
        leave_dict['employee_email'] = employee.email if employee else "Unknown"
        leave_dict['approver_name'] = approver.name if approver else None
        
        result.append(LeaveWithEmployee(**leave_dict))
    
    return result


def approve_leave(db: Session, leave_id: int, approval: LeaveApproval) -> Union[LeaveOut, ErrorResponse]:
    """Approve or reject a leave request."""
    try:
        leave = db.query(Leave).filter(Leave.leave_id == leave_id).first()
        if not leave:
            return ErrorResponse(
                error="Leave request not found",
                error_code="NOT_FOUND",
                details=f"No leave request found with ID {leave_id}"
            )
        
        if leave.status != "Pending":
            return ErrorResponse(
                error="Leave already processed",
                error_code="ALREADY_PROCESSED",
                details=f"Leave request has already been {leave.status.lower()}"
            )
        
        # Check if approver exists
        approver = db.query(Employee).filter(Employee.employee_id == approval.approved_by).first()
        if not approver:
            return ErrorResponse(
                error="Approver not found",
                error_code="APPROVER_NOT_FOUND",
                details=f"No employee found with ID {approval.approved_by}"
            )
        
        # If approving, check for shift conflicts
        if approval.status == "Approved":
            conflicting_shifts = db.query(Shift).filter(
                Shift.employee_id == leave.employee_id,
                Shift.shift_date >= leave.start_date,
                Shift.shift_date <= leave.end_date,
                Shift.status.in_(["Assigned", "Completed"])
            ).all()
            
            if conflicting_shifts:
                return ErrorResponse(
                    error="Shift conflicts detected",
                    error_code="SHIFT_CONFLICT",
                    details=f"Employee has {len(conflicting_shifts)} assigned shifts during the leave period. Please reassign these shifts first."
                )
        
        leave.status = approval.status
        leave.approved_by = approval.approved_by
        leave.response_date = datetime.now().isoformat()
        leave.notes = approval.notes
        
        db.commit()
        db.refresh(leave)
        
        return LeaveOut.model_validate(leave)
    except Exception as e:
        db.rollback()
        return ErrorResponse(
            error="Failed to process leave request",
            error_code="APPROVAL_FAILED",
            details=str(e)
        )


def cancel_leave(db: Session, leave_id: int, employee_id: int) -> Union[LeaveOut, ErrorResponse]:
    """Cancel a leave request (only by the requesting employee)."""
    try:
        leave = db.query(Leave).filter(Leave.leave_id == leave_id).first()
        if not leave:
            return ErrorResponse(
                error="Leave request not found",
                error_code="NOT_FOUND",
                details=f"No leave request found with ID {leave_id}"
            )
        
        if leave.employee_id != employee_id:
            return ErrorResponse(
                error="Unauthorized",
                error_code="UNAUTHORIZED",
                details="You can only cancel your own leave requests"
            )
        
        if leave.status == "Cancelled":
            return ErrorResponse(
                error="Already cancelled",
                error_code="ALREADY_CANCELLED",
                details="Leave request is already cancelled"
            )
        
        leave.status = "Cancelled"
        leave.response_date = datetime.now().isoformat()
        
        db.commit()
        db.refresh(leave)
        
        return LeaveOut.model_validate(leave)
    except Exception as e:
        db.rollback()
        return ErrorResponse(
            error="Failed to cancel leave request",
            error_code="CANCEL_FAILED",
            details=str(e)
        )


def get_employee_leaves(db: Session, employee_id: int, status: Optional[str] = None) -> List[LeaveOut]:
    """Get all leave requests for a specific employee."""
    query = db.query(Leave).filter(Leave.employee_id == employee_id)
    
    if status:
        query = query.filter(Leave.status == status)
    
    leaves = query.all()
    return [LeaveOut.model_validate(leave) for leave in leaves]


def get_pending_leaves(db: Session) -> List[LeaveWithEmployee]:
    """Get all pending leave requests."""
    leaves = db.query(Leave).filter(Leave.status == "Pending").all()
    
    result = []
    for leave in leaves:
        employee = db.query(Employee).filter(Employee.employee_id == leave.employee_id).first()
        
        leave_dict = LeaveOut.model_validate(leave).model_dump()
        leave_dict['employee_name'] = employee.name if employee else "Unknown"
        leave_dict['employee_email'] = employee.email if employee else "Unknown"
        leave_dict['approver_name'] = None
        
        result.append(LeaveWithEmployee(**leave_dict))
    
    return result

# Made with Bob
