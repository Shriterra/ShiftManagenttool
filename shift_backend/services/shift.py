from sqlalchemy.orm import Session
from models import Shift, Employee, Leave
from schemas import ShiftCreate, ShiftAssign, ShiftUpdate, ShiftOut, ShiftWithEmployee, ErrorResponse
from typing import List, Union, Optional
from datetime import datetime, timedelta


def create_shift(db: Session, shift_data: ShiftCreate) -> Union[ShiftOut, ErrorResponse]:
    """Create a new shift."""
    try:
        now = datetime.now().isoformat()
        
        shift = Shift(
            employee_id=None,  # Initially unassigned
            shift_date=shift_data.shift_date,
            start_time=shift_data.start_time,
            end_time=shift_data.end_time,
            shift_type=shift_data.shift_type,
            department=shift_data.department,
            required_position=shift_data.required_position,
            status="Unassigned",
            notes=shift_data.notes,
            created_at=now,
            updated_at=now
        )
        
        db.add(shift)
        db.commit()
        db.refresh(shift)
        
        return ShiftOut.model_validate(shift)
    except Exception as e:
        db.rollback()
        return ErrorResponse(
            error="Failed to create shift",
            error_code="CREATE_FAILED",
            details=str(e)
        )


def get_shift(db: Session, shift_id: int) -> Union[ShiftOut, ErrorResponse]:
    """Get shift by ID."""
    shift = db.query(Shift).filter(Shift.shift_id == shift_id).first()
    if not shift:
        return ErrorResponse(
            error="Shift not found",
            error_code="NOT_FOUND",
            details=f"No shift found with ID {shift_id}"
        )
    return ShiftOut.model_validate(shift)


def list_shifts(
    db: Session,
    department: Optional[str] = None,
    status: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    employee_id: Optional[int] = None
) -> List[ShiftWithEmployee]:
    """List all shifts with optional filters."""
    query = db.query(Shift).join(Employee, Shift.employee_id == Employee.employee_id, isouter=True)
    
    if department:
        query = query.filter(Shift.department == department)
    if status:
        query = query.filter(Shift.status == status)
    if start_date:
        query = query.filter(Shift.shift_date >= start_date)
    if end_date:
        query = query.filter(Shift.shift_date <= end_date)
    if employee_id:
        query = query.filter(Shift.employee_id == employee_id)
    
    shifts = query.all()
    
    result = []
    for shift in shifts:
        shift_dict = ShiftOut.model_validate(shift).model_dump()
        employee = db.query(Employee).filter(Employee.employee_id == shift.employee_id).first() if shift.employee_id else None
        shift_dict['employee_name'] = employee.name if employee else None
        shift_dict['employee_email'] = employee.email if employee else None
        result.append(ShiftWithEmployee(**shift_dict))
    
    return result


def assign_shift(db: Session, shift_id: int, assignment: ShiftAssign) -> Union[ShiftOut, ErrorResponse]:
    """Assign a shift to an employee."""
    try:
        shift = db.query(Shift).filter(Shift.shift_id == shift_id).first()
        if not shift:
            return ErrorResponse(
                error="Shift not found",
                error_code="NOT_FOUND",
                details=f"No shift found with ID {shift_id}"
            )
        
        # Check if employee exists
        employee = db.query(Employee).filter(Employee.employee_id == assignment.employee_id).first()
        if not employee:
            return ErrorResponse(
                error="Employee not found",
                error_code="EMPLOYEE_NOT_FOUND",
                details=f"No employee found with ID {assignment.employee_id}"
            )
        
        # Check if employee is active
        if not employee.is_active:
            return ErrorResponse(
                error="Employee is inactive",
                error_code="EMPLOYEE_INACTIVE",
                details=f"Employee {employee.name} is not active"
            )
        
        # Check if employee has the required position
        if employee.position != shift.required_position:
            return ErrorResponse(
                error="Position mismatch",
                error_code="POSITION_MISMATCH",
                details=f"Employee position '{employee.position}' does not match required position '{shift.required_position}'"
            )
        
        # Check if employee is on leave
        leaves = db.query(Leave).filter(
            Leave.employee_id == assignment.employee_id,
            Leave.status == "Approved",
            Leave.start_date <= shift.shift_date,
            Leave.end_date >= shift.shift_date
        ).first()
        
        if leaves:
            return ErrorResponse(
                error="Employee on leave",
                error_code="EMPLOYEE_ON_LEAVE",
                details=f"Employee {employee.name} is on approved leave during this shift"
            )
        
        # Check for overlapping shifts
        overlapping = db.query(Shift).filter(
            Shift.employee_id == assignment.employee_id,
            Shift.shift_date == shift.shift_date,
            Shift.status.in_(["Assigned", "Completed"]),
            Shift.shift_id != shift_id
        ).first()
        
        if overlapping:
            return ErrorResponse(
                error="Shift conflict",
                error_code="SHIFT_CONFLICT",
                details=f"Employee {employee.name} already has a shift on {shift.shift_date}"
            )
        
        # Assign the shift
        shift.employee_id = assignment.employee_id
        shift.status = "Assigned"
        shift.updated_at = datetime.now().isoformat()
        
        db.commit()
        db.refresh(shift)
        
        return ShiftOut.model_validate(shift)
    except Exception as e:
        db.rollback()
        return ErrorResponse(
            error="Failed to assign shift",
            error_code="ASSIGN_FAILED",
            details=str(e)
        )


def unassign_shift(db: Session, shift_id: int) -> Union[ShiftOut, ErrorResponse]:
    """Unassign a shift from an employee."""
    try:
        shift = db.query(Shift).filter(Shift.shift_id == shift_id).first()
        if not shift:
            return ErrorResponse(
                error="Shift not found",
                error_code="NOT_FOUND",
                details=f"No shift found with ID {shift_id}"
            )
        
        shift.employee_id = None
        shift.status = "Unassigned"
        shift.updated_at = datetime.now().isoformat()
        
        db.commit()
        db.refresh(shift)
        
        return ShiftOut.model_validate(shift)
    except Exception as e:
        db.rollback()
        return ErrorResponse(
            error="Failed to unassign shift",
            error_code="UNASSIGN_FAILED",
            details=str(e)
        )


def update_shift(db: Session, shift_id: int, shift_data: ShiftUpdate) -> Union[ShiftOut, ErrorResponse]:
    """Update shift information."""
    try:
        shift = db.query(Shift).filter(Shift.shift_id == shift_id).first()
        if not shift:
            return ErrorResponse(
                error="Shift not found",
                error_code="NOT_FOUND",
                details=f"No shift found with ID {shift_id}"
            )
        
        # Update fields
        update_data = shift_data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(shift, field, value)
        
        shift.updated_at = datetime.now().isoformat()
        
        db.commit()
        db.refresh(shift)
        
        return ShiftOut.model_validate(shift)
    except Exception as e:
        db.rollback()
        return ErrorResponse(
            error="Failed to update shift",
            error_code="UPDATE_FAILED",
            details=str(e)
        )


def delete_shift(db: Session, shift_id: int) -> Union[dict, ErrorResponse]:
    """Delete a shift."""
    try:
        shift = db.query(Shift).filter(Shift.shift_id == shift_id).first()
        if not shift:
            return ErrorResponse(
                error="Shift not found",
                error_code="NOT_FOUND",
                details=f"No shift found with ID {shift_id}"
            )
        
        db.delete(shift)
        db.commit()
        
        return {"success": True, "message": "Shift deleted successfully"}
    except Exception as e:
        db.rollback()
        return ErrorResponse(
            error="Failed to delete shift",
            error_code="DELETE_FAILED",
            details=str(e)
        )


def get_employee_shifts(db: Session, employee_id: int, start_date: Optional[str] = None, end_date: Optional[str] = None) -> List[ShiftOut]:
    """Get all shifts for a specific employee."""
    query = db.query(Shift).filter(Shift.employee_id == employee_id)
    
    if start_date:
        query = query.filter(Shift.shift_date >= start_date)
    if end_date:
        query = query.filter(Shift.shift_date <= end_date)
    
    shifts = query.all()
    return [ShiftOut.model_validate(shift) for shift in shifts]


def get_unassigned_shifts(db: Session, department: Optional[str] = None) -> List[ShiftOut]:
    """Get all unassigned shifts."""
    query = db.query(Shift).filter(Shift.status == "Unassigned")
    
    if department:
        query = query.filter(Shift.department == department)
    
    shifts = query.all()
    return [ShiftOut.model_validate(shift) for shift in shifts]

# Made with Bob
