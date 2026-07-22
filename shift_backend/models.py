from sqlalchemy import Column, Integer, String, ForeignKey, Boolean, Text
from sqlalchemy.ext.declarative import declarative_base
from datetime import datetime

Base = declarative_base()

class Employee(Base):
    __tablename__ = 'employees'
    employee_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    phone = Column(String, nullable=True)
    position = Column(String, nullable=False)  # e.g., "Nurse", "Doctor", "Manager"
    department = Column(String, nullable=False)  # e.g., "Emergency", "ICU", "Admin"
    employment_type = Column(String, nullable=False)  # "Full-time", "Part-time", "Contract"
    hire_date = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    max_hours_per_week = Column(Integer, default=40)
    skills = Column(Text, nullable=True)  # JSON string of skills

class Shift(Base):
    __tablename__ = 'shifts'
    shift_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    employee_id = Column(Integer, ForeignKey('employees.employee_id'), nullable=True)  # Null if unassigned
    shift_date = Column(String, nullable=False)  # YYYY-MM-DD format
    start_time = Column(String, nullable=False)  # HH:MM format
    end_time = Column(String, nullable=False)  # HH:MM format
    shift_type = Column(String, nullable=False)  # "Morning", "Evening", "Night", "On-call"
    department = Column(String, nullable=False)
    required_position = Column(String, nullable=False)
    status = Column(String, nullable=False)  # "Assigned", "Unassigned", "Completed", "Cancelled"
    notes = Column(Text, nullable=True)
    created_at = Column(String, nullable=False)
    updated_at = Column(String, nullable=False)

class Leave(Base):
    __tablename__ = 'leaves'
    leave_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    employee_id = Column(Integer, ForeignKey('employees.employee_id'), nullable=False)
    leave_type = Column(String, nullable=False)  # "Sick", "Vacation", "Personal", "Emergency"
    start_date = Column(String, nullable=False)  # YYYY-MM-DD format
    end_date = Column(String, nullable=False)  # YYYY-MM-DD format
    status = Column(String, nullable=False)  # "Pending", "Approved", "Rejected", "Cancelled"
    reason = Column(Text, nullable=True)
    approved_by = Column(Integer, ForeignKey('employees.employee_id'), nullable=True)
    request_date = Column(String, nullable=False)
    response_date = Column(String, nullable=True)
    notes = Column(Text, nullable=True)

class ShiftSwapRequest(Base):
    __tablename__ = 'shift_swap_requests'
    swap_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    requesting_employee_id = Column(Integer, ForeignKey('employees.employee_id'), nullable=False)
    target_employee_id = Column(Integer, ForeignKey('employees.employee_id'), nullable=False)
    shift_id = Column(Integer, ForeignKey('shifts.shift_id'), nullable=False)
    status = Column(String, nullable=False)  # "Pending", "Approved", "Rejected"
    request_date = Column(String, nullable=False)
    response_date = Column(String, nullable=True)
    reason = Column(Text, nullable=True)

class AuditLog(Base):
    __tablename__ = 'audit_logs'
    log_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    timestamp = Column(String, nullable=False)          # ISO datetime
    action = Column(String, nullable=False)             # CREATE / UPDATE / DELETE / ASSIGN / APPROVE
    resource = Column(String, nullable=False)           # employees / shifts / leaves
    resource_id = Column(String, nullable=True)         # id of the affected record
    actor = Column(String, nullable=False, default="system")  # who performed it
    detail = Column(Text, nullable=True)                # human-readable summary
    ip_address = Column(String, nullable=True)
    status = Column(String, nullable=False, default="success")  # success / failure

# Made with Bob
