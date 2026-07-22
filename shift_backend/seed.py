from db import SessionLocal
from models import Employee, Shift, Leave, ShiftSwapRequest
from datetime import datetime, timedelta


def seed():
    """Seed the database with sample data for shift roster management."""
    db = SessionLocal()
    
    # Check if already seeded
    if db.query(Employee).count() > 0:
        db.close()
        return
    
    print("Seeding database with sample data...")
    
    # Create employees with specific names and levels
    employees_data = [
        {"name": "Gyaneshwar Palle", "email": "gyaneshwar.palle@company.com", "phone": "555-0101", 
         "position": "L3", "department": "Engineering", "employment_type": "Full-time", 
         "hire_date": "2020-01-15", "max_hours_per_week": 40, "skills": "Senior Engineer"},
        
        {"name": "Abhijeet Singh", "email": "abhijeet.singh@company.com", "phone": "555-0102",
         "position": "L3", "department": "Engineering", "employment_type": "Full-time",
         "hire_date": "2020-03-20", "max_hours_per_week": 40, "skills": "Senior Engineer"},
        
        {"name": "Pooja Soratur", "email": "pooja.soratur@company.com", "phone": "555-0103",
         "position": "L3", "department": "Engineering", "employment_type": "Full-time",
         "hire_date": "2020-06-10", "max_hours_per_week": 40, "skills": "Senior Engineer"},
        
        {"name": "Bharath Korobina", "email": "bharath.korobina@company.com", "phone": "555-0104",
         "position": "L2", "department": "Engineering", "employment_type": "Full-time",
         "hire_date": "2021-08-05", "max_hours_per_week": 40, "skills": "Engineer"},
        
        {"name": "Gedi Vinod", "email": "gedi.vinod@company.com", "phone": "555-0105",
         "position": "L2", "department": "Engineering", "employment_type": "Full-time",
         "hire_date": "2021-09-15", "max_hours_per_week": 40, "skills": "Engineer"},
        
        {"name": "Ishita Ghosh", "email": "ishita.ghosh@company.com", "phone": "555-0106",
         "position": "L2", "department": "Engineering", "employment_type": "Full-time",
         "hire_date": "2021-11-12", "max_hours_per_week": 40, "skills": "Engineer"},
        
        {"name": "Adithya B A", "email": "adithya.ba@company.com", "phone": "555-0107",
         "position": "L2", "department": "Engineering", "employment_type": "Full-time",
         "hire_date": "2022-01-20", "max_hours_per_week": 40, "skills": "Engineer"},
    ]
    
    employees = []
    for emp_data in employees_data:
        emp = Employee(**emp_data)
        db.add(emp)
        employees.append(emp)
    
    db.commit()
    
    # Refresh to get IDs
    for emp in employees:
        db.refresh(emp)
    
    print(f"Created {len(employees)} employees")
    
    # Create one S1, S2, S5 slot per day for 14 days
    today = datetime.now().date()
    shifts_data = []

    from collections import defaultdict

    shift_types = [
        {"type": "S1", "start": "06:00", "end": "15:00", "position": "L3"},
        {"type": "S2", "start": "14:00", "end": "23:00", "position": "L2"},
        {"type": "S5", "start": "22:00", "end": "07:00", "position": "L3"},
    ]

    for day_offset in range(14):
        shift_date = (today + timedelta(days=day_offset)).strftime("%Y-%m-%d")
        for st in shift_types:
            shift = Shift(
                shift_date=shift_date,
                start_time=st["start"],
                end_time=st["end"],
                shift_type=st["type"],
                department="Engineering",
                required_position=st["position"],
                status="Unassigned",
                created_at=datetime.now().isoformat(),
                updated_at=datetime.now().isoformat()
            )
            shifts_data.append(shift)

    for shift in shifts_data:
        db.add(shift)
    db.commit()
    for shift in shifts_data:
        db.refresh(shift)

    print(f"Created {len(shifts_data)} shifts")

    # Assign using round-robin per (position, shift_type), no double-booking per day
    # Constraint: no S1 shift the day after an S5 shift
    rotation_index: dict = defaultdict(int)
    day_assigned: dict = defaultdict(set)
    emp_s5_dates: dict = defaultdict(set)
    assigned_count = 0

    for shift in shifts_data:
        eligible = [e for e in employees
                    if e.position == shift.required_position and e.is_active]
        if not eligible:
            continue
        key = (shift.required_position, shift.shift_type)
        for attempt in range(len(eligible)):
            idx = (rotation_index[key] + attempt) % len(eligible)
            emp = eligible[idx]
            if emp.employee_id in day_assigned[shift.shift_date]:
                continue
            if shift.shift_type == "S1":
                prev_date = (datetime.strptime(shift.shift_date, "%Y-%m-%d") - timedelta(days=1)).strftime("%Y-%m-%d")
                if prev_date in emp_s5_dates[emp.employee_id]:
                    continue
            shift.employee_id = emp.employee_id
            shift.status = "Assigned"
            shift.updated_at = datetime.now().isoformat()
            day_assigned[shift.shift_date].add(emp.employee_id)
            if shift.shift_type == "S5":
                emp_s5_dates[emp.employee_id].add(shift.shift_date)
            rotation_index[key] = (idx + 1) % len(eligible)
            assigned_count += 1
            break

    db.commit()
    print(f"Assigned {assigned_count} shifts to employees")
    
    # Create sample leave requests
    leaves_data = [
        {
            "employee_id": employees[0].employee_id,
            "leave_type": "Vacation",
            "start_date": (today + timedelta(days=20)).strftime("%Y-%m-%d"),
            "end_date": (today + timedelta(days=22)).strftime("%Y-%m-%d"),
            "status": "Pending",
            "reason": "Personal vacation",
            "request_date": datetime.now().isoformat()
        },
        {
            "employee_id": employees[3].employee_id,
            "leave_type": "Sick",
            "start_date": (today + timedelta(days=2)).strftime("%Y-%m-%d"),
            "end_date": (today + timedelta(days=3)).strftime("%Y-%m-%d"),
            "status": "Approved",
            "reason": "Medical appointment",
            "approved_by": employees[0].employee_id,  # L3 employee as approver
            "request_date": (datetime.now() - timedelta(days=1)).isoformat(),
            "response_date": datetime.now().isoformat()
        },
        {
            "employee_id": employees[5].employee_id,
            "leave_type": "Personal",
            "start_date": (today + timedelta(days=10)).strftime("%Y-%m-%d"),
            "end_date": (today + timedelta(days=11)).strftime("%Y-%m-%d"),
            "status": "Pending",
            "reason": "Personal matters",
            "request_date": datetime.now().isoformat()
        },
    ]
    
    for leave_data in leaves_data:
        leave = Leave(**leave_data)
        db.add(leave)
    
    db.commit()
    print(f"Created {len(leaves_data)} leave requests")
    
    db.close()
    print("Database seeding completed successfully!")


if __name__ == "__main__":
    seed()

# Made with Bob
