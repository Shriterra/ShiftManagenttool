from sqlalchemy.orm import Session
from models import Employee
from schemas import EmployeeCreate, EmployeeUpdate, EmployeeOut, ErrorResponse
from typing import List, Union
from datetime import datetime


def create_employee(db: Session, employee_data: EmployeeCreate) -> Union[EmployeeOut, ErrorResponse]:
    """Create a new employee."""
    try:
        # Check if email already exists
        existing = db.query(Employee).filter(Employee.email == employee_data.email).first()
        if existing:
            return ErrorResponse(
                error="Email already registered",
                error_code="DUPLICATE_EMAIL",
                details=f"An employee with email {employee_data.email} already exists"
            )
        
        employee = Employee(
            name=employee_data.name,
            email=employee_data.email,
            phone=employee_data.phone,
            position=employee_data.position,
            department=employee_data.department,
            employment_type=employee_data.employment_type,
            hire_date=employee_data.hire_date,
            max_hours_per_week=employee_data.max_hours_per_week,
            skills=employee_data.skills,
            is_active=True
        )
        
        db.add(employee)
        db.commit()
        db.refresh(employee)
        
        return EmployeeOut.model_validate(employee)
    except Exception as e:
        db.rollback()
        return ErrorResponse(
            error="Failed to create employee",
            error_code="CREATE_FAILED",
            details=str(e)
        )


def get_employee(db: Session, employee_id: int) -> Union[EmployeeOut, ErrorResponse]:
    """Get employee by ID."""
    employee = db.query(Employee).filter(Employee.employee_id == employee_id).first()
    if not employee:
        return ErrorResponse(
            error="Employee not found",
            error_code="NOT_FOUND",
            details=f"No employee found with ID {employee_id}"
        )
    return EmployeeOut.model_validate(employee)


def get_employee_by_email(db: Session, email: str) -> Union[EmployeeOut, ErrorResponse]:
    """Get employee by email."""
    employee = db.query(Employee).filter(Employee.email == email).first()
    if not employee:
        return ErrorResponse(
            error="Employee not found",
            error_code="NOT_FOUND",
            details=f"No employee found with email {email}"
        )
    return EmployeeOut.model_validate(employee)


def list_employees(db: Session, department: str = None, position: str = None, is_active: bool = None) -> List[EmployeeOut]:
    """List all employees with optional filters."""
    query = db.query(Employee)
    
    if department:
        query = query.filter(Employee.department == department)
    if position:
        query = query.filter(Employee.position == position)
    if is_active is not None:
        query = query.filter(Employee.is_active == is_active)
    
    employees = query.all()
    return [EmployeeOut.model_validate(emp) for emp in employees]


def update_employee(db: Session, employee_id: int, employee_data: EmployeeUpdate) -> Union[EmployeeOut, ErrorResponse]:
    """Update employee information."""
    try:
        employee = db.query(Employee).filter(Employee.employee_id == employee_id).first()
        if not employee:
            return ErrorResponse(
                error="Employee not found",
                error_code="NOT_FOUND",
                details=f"No employee found with ID {employee_id}"
            )
        
        # Check email uniqueness if being updated
        if employee_data.email and employee_data.email != employee.email:
            existing = db.query(Employee).filter(Employee.email == employee_data.email).first()
            if existing:
                return ErrorResponse(
                    error="Email already in use",
                    error_code="DUPLICATE_EMAIL",
                    details=f"Another employee is already using email {employee_data.email}"
                )
        
        # Update fields
        update_data = employee_data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(employee, field, value)
        
        db.commit()
        db.refresh(employee)
        
        return EmployeeOut.model_validate(employee)
    except Exception as e:
        db.rollback()
        return ErrorResponse(
            error="Failed to update employee",
            error_code="UPDATE_FAILED",
            details=str(e)
        )


def delete_employee(db: Session, employee_id: int) -> Union[dict, ErrorResponse]:
    """Soft delete an employee (set is_active to False)."""
    try:
        employee = db.query(Employee).filter(Employee.employee_id == employee_id).first()
        if not employee:
            return ErrorResponse(
                error="Employee not found",
                error_code="NOT_FOUND",
                details=f"No employee found with ID {employee_id}"
            )
        
        employee.is_active = False
        db.commit()
        
        return {"success": True, "message": f"Employee {employee.name} deactivated successfully"}
    except Exception as e:
        db.rollback()
        return ErrorResponse(
            error="Failed to deactivate employee",
            error_code="DELETE_FAILED",
            details=str(e)
        )


def get_departments(db: Session) -> List[str]:
    """Get list of unique departments."""
    departments = db.query(Employee.department).distinct().all()
    return [dept[0] for dept in departments if dept[0]]


def get_positions(db: Session) -> List[str]:
    """Get list of unique positions."""
    positions = db.query(Employee.position).distinct().all()
    return [pos[0] for pos in positions if pos[0]]

# Made with Bob
