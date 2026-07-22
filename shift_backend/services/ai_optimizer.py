from sqlalchemy.orm import Session
from models import Shift, Employee, Leave
from schemas import ShiftConflict, ShiftOptimizationResult, EmployeeWorkload
from typing import List
from datetime import datetime, timedelta
from collections import defaultdict


def detect_shift_conflicts(db: Session, start_date: str, end_date: str) -> List[ShiftConflict]:
    """AI-driven conflict detection for shifts."""
    conflicts = []
    
    # Get all shifts in the date range
    shifts = db.query(Shift).filter(
        Shift.shift_date >= start_date,
        Shift.shift_date <= end_date
    ).all()
    
    # Check for unassigned shifts
    unassigned = [s for s in shifts if s.employee_id is None]
    if unassigned:
        conflicts.append(ShiftConflict(
            conflict_type="Unassigned Shifts",
            severity="High",
            description=f"{len(unassigned)} shifts are unassigned",
            affected_shifts=[s.shift_id for s in unassigned],
            affected_employees=[],
            suggestion="Review unassigned shifts and assign qualified employees"
        ))
    
    # Check for employees with overlapping shifts
    employee_shifts = defaultdict(list)
    for shift in shifts:
        if shift.employee_id:
            employee_shifts[shift.employee_id].append(shift)
    
    for emp_id, emp_shifts in employee_shifts.items():
        # Sort by date
        emp_shifts.sort(key=lambda s: s.shift_date)
        
        # Check for same-day overlaps
        date_shifts = defaultdict(list)
        for shift in emp_shifts:
            date_shifts[shift.shift_date].append(shift)
        
        for date, day_shifts in date_shifts.items():
            if len(day_shifts) > 1:
                employee = db.query(Employee).filter(Employee.employee_id == emp_id).first()
                conflicts.append(ShiftConflict(
                    conflict_type="Overlapping Shifts",
                    severity="High",
                    description=f"Employee {employee.name if employee else emp_id} has {len(day_shifts)} shifts on {date}",
                    affected_shifts=[s.shift_id for s in day_shifts],
                    affected_employees=[emp_id],
                    suggestion=f"Reassign one or more shifts for {date}"
                ))
    
    # Check for employees on leave with assigned shifts
    leaves = db.query(Leave).filter(
        Leave.status == "Approved",
        Leave.start_date <= end_date,
        Leave.end_date >= start_date
    ).all()
    
    for leave in leaves:
        conflicting_shifts = db.query(Shift).filter(
            Shift.employee_id == leave.employee_id,
            Shift.shift_date >= leave.start_date,
            Shift.shift_date <= leave.end_date,
            Shift.status.in_(["Assigned", "Completed"])
        ).all()
        
        if conflicting_shifts:
            employee = db.query(Employee).filter(Employee.employee_id == leave.employee_id).first()
            conflicts.append(ShiftConflict(
                conflict_type="Leave Conflict",
                severity="High",
                description=f"Employee {employee.name if employee else leave.employee_id} has shifts during approved leave",
                affected_shifts=[s.shift_id for s in conflicting_shifts],
                affected_employees=[leave.employee_id],
                suggestion=f"Reassign shifts from {leave.start_date} to {leave.end_date}"
            ))
    
    # Check for overworked employees (more than max hours)
    for emp_id, emp_shifts in employee_shifts.items():
        employee = db.query(Employee).filter(Employee.employee_id == emp_id).first()
        if not employee:
            continue
        
        # Calculate weekly hours
        weekly_hours = defaultdict(float)
        for shift in emp_shifts:
            # Parse shift times (assuming HH:MM format)
            try:
                start_parts = shift.start_time.split(':')
                end_parts = shift.end_time.split(':')
                start_hour = int(start_parts[0]) + int(start_parts[1]) / 60
                end_hour = int(end_parts[0]) + int(end_parts[1]) / 60
                
                # Handle overnight shifts
                if end_hour < start_hour:
                    end_hour += 24
                
                hours = end_hour - start_hour
                
                # Get week number
                shift_date = datetime.strptime(shift.shift_date, "%Y-%m-%d")
                week = shift_date.strftime("%Y-W%W")
                weekly_hours[week] += hours
            except:
                continue
        
        # Check for overwork
        for week, hours in weekly_hours.items():
            if hours > employee.max_hours_per_week:
                conflicts.append(ShiftConflict(
                    conflict_type="Overwork",
                    severity="Medium",
                    description=f"Employee {employee.name} scheduled for {hours:.1f} hours in week {week} (max: {employee.max_hours_per_week})",
                    affected_shifts=[s.shift_id for s in emp_shifts if datetime.strptime(s.shift_date, "%Y-%m-%d").strftime("%Y-W%W") == week],
                    affected_employees=[emp_id],
                    suggestion=f"Reduce hours or redistribute shifts for {employee.name}"
                ))
    
    # Check for understaffing by department
    dept_coverage = defaultdict(lambda: {"required": 0, "assigned": 0})
    for shift in shifts:
        dept_coverage[shift.department]["required"] += 1
        if shift.employee_id:
            dept_coverage[shift.department]["assigned"] += 1
    
    for dept, coverage in dept_coverage.items():
        coverage_pct = (coverage["assigned"] / coverage["required"] * 100) if coverage["required"] > 0 else 100
        if coverage_pct < 80:
            conflicts.append(ShiftConflict(
                conflict_type="Understaffing",
                severity="Medium" if coverage_pct >= 60 else "High",
                description=f"Department {dept} has only {coverage_pct:.1f}% shift coverage",
                affected_shifts=[s.shift_id for s in shifts if s.department == dept and s.employee_id is None],
                affected_employees=[],
                suggestion=f"Hire or reassign employees to {dept} department"
            ))
    
    return conflicts


def optimize_shifts(db: Session, start_date: str, end_date: str) -> ShiftOptimizationResult:
    """AI-driven shift optimization analysis."""
    shifts = db.query(Shift).filter(
        Shift.shift_date >= start_date,
        Shift.shift_date <= end_date
    ).all()
    
    total_shifts = len(shifts)
    assigned_shifts = len([s for s in shifts if s.employee_id is not None])
    unassigned_shifts = total_shifts - assigned_shifts
    
    coverage_percentage = (assigned_shifts / total_shifts * 100) if total_shifts > 0 else 0
    
    # Detect conflicts
    conflicts = detect_shift_conflicts(db, start_date, end_date)
    
    # Generate recommendations
    recommendations = []
    
    if unassigned_shifts > 0:
        recommendations.append(f"Assign {unassigned_shifts} unassigned shifts to qualified employees")
    
    if coverage_percentage < 90:
        recommendations.append(f"Improve shift coverage from {coverage_percentage:.1f}% to at least 90%")
    
    high_severity_conflicts = [c for c in conflicts if c.severity == "High"]
    if high_severity_conflicts:
        recommendations.append(f"Resolve {len(high_severity_conflicts)} high-severity conflicts immediately")
    
    # Check for balanced distribution
    employee_shift_counts = defaultdict(int)
    for shift in shifts:
        if shift.employee_id:
            employee_shift_counts[shift.employee_id] += 1
    
    if employee_shift_counts:
        avg_shifts = sum(employee_shift_counts.values()) / len(employee_shift_counts)
        imbalanced = [emp_id for emp_id, count in employee_shift_counts.items() if abs(count - avg_shifts) > avg_shifts * 0.3]
        
        if imbalanced:
            recommendations.append(f"Balance shift distribution across {len(imbalanced)} employees")
    
    if not recommendations:
        recommendations.append("Shift schedule is well-optimized. Continue monitoring for changes.")
    
    return ShiftOptimizationResult(
        total_shifts=total_shifts,
        assigned_shifts=assigned_shifts,
        unassigned_shifts=unassigned_shifts,
        conflicts=conflicts,
        coverage_percentage=coverage_percentage,
        recommendations=recommendations
    )


def analyze_employee_workload(db: Session, start_date: str, end_date: str) -> List[EmployeeWorkload]:
    """Analyze workload distribution across employees."""
    employees = db.query(Employee).filter(Employee.is_active == True).all()
    workloads = []
    
    for employee in employees:
        shifts = db.query(Shift).filter(
            Shift.employee_id == employee.employee_id,
            Shift.shift_date >= start_date,
            Shift.shift_date <= end_date,
            Shift.status.in_(["Assigned", "Completed"])
        ).all()
        
        total_hours = 0.0
        for shift in shifts:
            try:
                start_parts = shift.start_time.split(':')
                end_parts = shift.end_time.split(':')
                start_hour = int(start_parts[0]) + int(start_parts[1]) / 60
                end_hour = int(end_parts[0]) + int(end_parts[1]) / 60
                
                if end_hour < start_hour:
                    end_hour += 24
                
                total_hours += (end_hour - start_hour)
            except:
                continue
        
        # Calculate date range in weeks
        start_dt = datetime.strptime(start_date, "%Y-%m-%d")
        end_dt = datetime.strptime(end_date, "%Y-%m-%d")
        weeks = max(1, (end_dt - start_dt).days / 7)
        
        avg_weekly_hours = total_hours / weeks
        utilization = (avg_weekly_hours / employee.max_hours_per_week * 100) if employee.max_hours_per_week > 0 else 0
        
        # Determine status
        if utilization < 60:
            status = "Underutilized"
        elif utilization > 100:
            status = "Overworked"
        else:
            status = "Optimal"
        
        workloads.append(EmployeeWorkload(
            employee_id=employee.employee_id,
            employee_name=employee.name,
            total_hours=round(total_hours, 2),
            shift_count=len(shifts),
            utilization_percentage=round(utilization, 2),
            status=status
        ))
    
    return sorted(workloads, key=lambda w: w.utilization_percentage, reverse=True)


def suggest_shift_assignments(db: Session, shift_id: int) -> List[dict]:
    """AI-driven suggestions for shift assignment."""
    shift = db.query(Shift).filter(Shift.shift_id == shift_id).first()
    if not shift:
        return []
    
    # Find qualified employees
    qualified_employees = db.query(Employee).filter(
        Employee.position == shift.required_position,
        Employee.department == shift.department,
        Employee.is_active == True
    ).all()
    
    suggestions = []
    
    for employee in qualified_employees:
        score = 100
        reasons = []
        
        # Check if on leave
        on_leave = db.query(Leave).filter(
            Leave.employee_id == employee.employee_id,
            Leave.status == "Approved",
            Leave.start_date <= shift.shift_date,
            Leave.end_date >= shift.shift_date
        ).first()
        
        if on_leave:
            continue  # Skip employees on leave
        
        # Check for conflicts
        conflicting_shift = db.query(Shift).filter(
            Shift.employee_id == employee.employee_id,
            Shift.shift_date == shift.shift_date,
            Shift.status.in_(["Assigned", "Completed"])
        ).first()
        
        if conflicting_shift:
            continue  # Skip employees with conflicts
        
        # Calculate current workload
        week_start = datetime.strptime(shift.shift_date, "%Y-%m-%d")
        week_start = week_start - timedelta(days=week_start.weekday())
        week_end = week_start + timedelta(days=6)
        
        week_shifts = db.query(Shift).filter(
            Shift.employee_id == employee.employee_id,
            Shift.shift_date >= week_start.strftime("%Y-%m-%d"),
            Shift.shift_date <= week_end.strftime("%Y-%m-%d"),
            Shift.status.in_(["Assigned", "Completed"])
        ).all()
        
        weekly_hours = 0.0
        for s in week_shifts:
            try:
                start_parts = s.start_time.split(':')
                end_parts = s.end_time.split(':')
                start_hour = int(start_parts[0]) + int(start_parts[1]) / 60
                end_hour = int(end_parts[0]) + int(end_parts[1]) / 60
                if end_hour < start_hour:
                    end_hour += 24
                weekly_hours += (end_hour - start_hour)
            except:
                continue
        
        utilization = (weekly_hours / employee.max_hours_per_week * 100) if employee.max_hours_per_week > 0 else 0
        
        if utilization < 60:
            score += 20
            reasons.append("Underutilized - good availability")
        elif utilization > 90:
            score -= 30
            reasons.append("High workload this week")
        
        # Prefer employees with fewer shifts
        if len(week_shifts) < 3:
            score += 10
            reasons.append("Low shift count this week")
        
        suggestions.append({
            "employee_id": employee.employee_id,
            "employee_name": employee.name,
            "score": score,
            "current_weekly_hours": round(weekly_hours, 2),
            "utilization_percentage": round(utilization, 2),
            "reasons": reasons
        })
    
    return sorted(suggestions, key=lambda s: s["score"], reverse=True)[:5]

# Made with Bob
