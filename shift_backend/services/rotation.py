from sqlalchemy.orm import Session
from models import Shift, Employee, Leave
from schemas import RotationResult
from typing import Optional
from datetime import datetime, date, timedelta
from collections import defaultdict


def auto_assign_rotation(
    db: Session,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    overwrite: bool = False
) -> RotationResult:
    """
    Auto-assign unassigned shifts using fair round-robin rotation.

    Rules:
    - Each shift type (S1, S2) rotates independently across eligible employees.
    - Employees are sorted by (shifts_already_of_this_type ASC, employee_id ASC)
      so the least-loaded person always gets the next slot — ensures fairness.
    - Skip employees on approved leave for that date.
    - Skip employees already assigned another shift that day (conflict guard).
    - If overwrite=True, also re-assign already-assigned shifts (full re-balance).
    """
    details = []
    assigned_count = 0
    skipped_leave = 0
    skipped_conflict = 0

    # Query target shifts
    query = db.query(Shift)
    if not overwrite:
        query = query.filter(Shift.status == "Unassigned")
    if start_date:
        query = query.filter(Shift.shift_date >= start_date)
    if end_date:
        query = query.filter(Shift.shift_date <= end_date)

    target_shifts = query.order_by(Shift.shift_date, Shift.shift_type).all()

    if not target_shifts:
        return RotationResult(assigned=0, skipped_on_leave=0, skipped_conflict=0,
                              details=["No unassigned shifts found in the given range."])

    # Load all active employees grouped by position
    employees = db.query(Employee).filter(Employee.is_active == True).all()
    employees_by_position = defaultdict(list)
    for emp in employees:
        employees_by_position[emp.position].append(emp)

    # Load all approved leaves overlapping the range
    leave_query = db.query(Leave).filter(Leave.status == "Approved")
    if start_date:
        leave_query = leave_query.filter(Leave.end_date >= start_date)
    if end_date:
        leave_query = leave_query.filter(Leave.start_date <= end_date)
    approved_leaves = leave_query.all()

    def is_on_leave(emp_id: int, date: str) -> bool:
        return any(
            l.employee_id == emp_id and l.start_date <= date <= l.end_date
            for l in approved_leaves
        )

    # Track assignments made in this run (date -> emp_id) to avoid same-day double-booking
    # Also count existing assignments per (position, shift_type) for rotation ordering
    existing_counts: dict[tuple, dict[int, int]] = defaultdict(lambda: defaultdict(int))

    # Seed counts from already-assigned shifts in the DB (full range, not just unassigned)
    all_shifts_in_range = db.query(Shift).filter(
        Shift.employee_id != None
    )
    if start_date:
        all_shifts_in_range = all_shifts_in_range.filter(Shift.shift_date >= start_date)
    if end_date:
        all_shifts_in_range = all_shifts_in_range.filter(Shift.shift_date <= end_date)

    for s in all_shifts_in_range.all():
        if not overwrite or s not in target_shifts:
            existing_counts[(s.required_position, s.shift_type)][s.employee_id] += 1

    # Track same-day assignments: date -> set of emp_ids already assigned
    day_assigned: dict[str, set] = defaultdict(set)
    # Track S5 assignments: emp_id -> set of dates they worked S5
    emp_s5_dates: dict[int, set] = defaultdict(set)

    # Seed from existing assigned shifts (when not overwriting)
    if not overwrite:
        for s in db.query(Shift).filter(Shift.status == "Assigned").all():
            day_assigned[s.shift_date].add(s.employee_id)
            if s.shift_type == "S5":
                emp_s5_dates[s.employee_id].add(s.shift_date)

    # Process each target shift
    for shift in target_shifts:
        position = shift.required_position
        shift_type = shift.shift_type
        date = shift.shift_date

        eligible = employees_by_position.get(position, [])
        if not eligible:
            details.append(f"  No employees with position {position} for shift {shift.shift_id} on {date}")
            continue

        # Sort eligible employees by how many of THIS shift_type they already have (fewest first)
        key = (position, shift_type)
        sorted_eligible = sorted(eligible, key=lambda e: (existing_counts[key][e.employee_id], e.employee_id))

        assigned = False
        for emp in sorted_eligible:
            # Skip if on leave
            if is_on_leave(emp.employee_id, date):
                skipped_leave += 1
                continue
            # Skip if already has a shift that day
            if emp.employee_id in day_assigned[date]:
                skipped_conflict += 1
                continue
            # Skip if S1 and this employee did S5 the day before
            if shift_type == "S1":
                prev_date = (datetime.strptime(date, "%Y-%m-%d") - timedelta(days=1)).strftime("%Y-%m-%d")
                if prev_date in emp_s5_dates[emp.employee_id]:
                    continue

            # Assign
            shift.employee_id = emp.employee_id
            shift.status = "Assigned"
            shift.updated_at = datetime.now().isoformat()

            existing_counts[key][emp.employee_id] += 1
            day_assigned[date].add(emp.employee_id)
            if shift_type == "S5":
                emp_s5_dates[emp.employee_id].add(date)
            assigned_count += 1
            details.append(f"  {date} {shift_type} → {emp.name}")
            assigned = True
            break

        if not assigned:
            details.append(f"  {date} {shift_type} ({position}) → UNASSIGNED (no available employee)")

    db.commit()

    return RotationResult(
        assigned=assigned_count,
        skipped_on_leave=skipped_leave,
        skipped_conflict=skipped_conflict,
        details=details
    )


def get_rotation_stats(db: Session, start_date: str, end_date: str) -> list[dict]:
    """
    Return per-employee shift-type distribution for fairness display.
    """
    employees = db.query(Employee).filter(Employee.is_active == True).all()
    shifts = db.query(Shift).filter(
        Shift.shift_date >= start_date,
        Shift.shift_date <= end_date,
        Shift.employee_id != None
    ).all()

    # Group shift counts: emp_id -> shift_type -> count
    counts: dict[int, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for s in shifts:
        counts[s.employee_id][s.shift_type] += 1

    shift_types = sorted({s.shift_type for s in shifts})

    result = []
    for emp in employees:
        emp_counts = counts[emp.employee_id]
        total = sum(emp_counts.values())
        result.append({
            "employee_id": emp.employee_id,
            "employee_name": emp.name,
            "position": emp.position,
            "total_shifts": total,
            "by_type": {st: emp_counts.get(st, 0) for st in shift_types},
        })

    return sorted(result, key=lambda x: x["employee_name"])


def assign_cycle_rotation(
    db: Session,
    start_date: str,
    end_date: str,
    work_days: int = 4,
    off_days: int = 2,
) -> RotationResult:
    """
    Assign shifts using a fixed work/off cycle (default: 4-on 2-off).

    Strategy:
    - Employees are grouped by position (L3, L2 etc.).
    - Within each position group, each employee gets a staggered cycle start
      so that coverage is spread across all days.
    - On a working day, the employee is assigned whichever shift type (S1/S2)
      they have had fewest of so far (to keep S1/S2 balanced within the cycle).
    - Employees on approved leave on a given day are skipped and marked off.
    """
    details: list[str] = []
    assigned_count = 0
    skipped_leave = 0

    cycle_len = work_days + off_days

    # Parse date range
    start_dt = datetime.strptime(start_date, "%Y-%m-%d").date()
    end_dt = datetime.strptime(end_date, "%Y-%m-%d").date()
    all_dates = []
    cur = start_dt
    while cur <= end_dt:
        all_dates.append(cur.strftime("%Y-%m-%d"))
        cur += timedelta(days=1)

    # Load all shifts in range (unassigned only) keyed by (date, shift_type)
    raw_shifts = db.query(Shift).filter(
        Shift.shift_date >= start_date,
        Shift.shift_date <= end_date,
    ).all()

    # Clear existing assignments in range so we do a clean re-layout
    for s in raw_shifts:
        s.employee_id = None
        s.status = "Unassigned"
        s.updated_at = datetime.now().isoformat()
    db.commit()

    # Build lookup: date -> shift_type -> Shift
    shift_lookup: dict[str, dict[str, list]] = defaultdict(lambda: defaultdict(list))
    for s in raw_shifts:
        shift_lookup[s.shift_date][s.shift_type].append(s)

    # Load approved leaves
    approved_leaves = db.query(Leave).filter(
        Leave.status == "Approved",
        Leave.end_date >= start_date,
        Leave.start_date <= end_date,
    ).all()

    def is_on_leave(emp_id: int, d: str) -> bool:
        return any(l.employee_id == emp_id and l.start_date <= d <= l.end_date
                   for l in approved_leaves)

    # Group employees by position, sort by employee_id for stable ordering
    employees = db.query(Employee).filter(Employee.is_active == True).order_by(Employee.employee_id).all()
    by_position: dict[str, list] = defaultdict(list)
    for emp in employees:
        by_position[emp.position].append(emp)

    # For each shift slot (date, shift_type), find which position is required
    # then assign from employees of that position using cycle logic
    # Track per-employee how many of each shift_type they've been assigned
    emp_type_counts: dict[int, dict[str, int]] = defaultdict(lambda: defaultdict(int))

    # Process each date in order, each shift_type slot
    shift_types_in_range = sorted({s.shift_type for s in raw_shifts})

    for shift_type in shift_types_in_range:
        # Get all shifts of this type, sorted by date
        type_shifts = sorted(
            [s for s in raw_shifts if s.shift_type == shift_type],
            key=lambda s: s.shift_date
        )
        if not type_shifts:
            continue

        # Determine required position (use most common across these shifts)
        pos_counts: dict[str, int] = defaultdict(int)
        for s in type_shifts:
            pos_counts[s.required_position] += 1
        required_position = max(pos_counts, key=lambda p: pos_counts[p])

        eligible = by_position.get(required_position, [])
        if not eligible:
            details.append(f"No employees with position {required_position} for {shift_type}")
            continue

        n = len(eligible)
        # Stagger: employee i starts their cycle at offset i in the cycle
        for day_idx, shift_obj in enumerate(type_shifts):
            d = shift_obj.shift_date
            assigned = False

            # Try each employee in staggered cycle order
            # Sort candidates by: is it their working day? fewest shift_type count? stagger offset
            candidates = []
            for emp_idx, emp in enumerate(eligible):
                cycle_pos = (day_idx - emp_idx) % cycle_len
                is_work_day = cycle_pos < work_days
                on_leave = is_on_leave(emp.employee_id, d)
                candidates.append((emp, is_work_day, on_leave, emp_type_counts[emp.employee_id][shift_type]))

            # Primary: prefer employees whose cycle says "working", not on leave
            # Secondary: fewest shifts of this type (fairness)
            # Tertiary: stagger index
            working_avail = [(emp, cnt) for emp, work, leave, cnt in candidates if work and not leave]
            off_avail = [(emp, cnt) for emp, work, leave, cnt in candidates if not work and not leave]
            on_leave_list = [(emp, cnt) for emp, work, leave, cnt in candidates if leave]

            skipped_leave += len(on_leave_list)

            # Pick from working-day candidates first, then off-day if needed for coverage
            pool = working_avail if working_avail else off_avail
            if not pool:
                details.append(f"  {d} {shift_type} → UNASSIGNED (all on leave)")
                continue

            # Pick the one with fewest of this shift_type
            best_emp, _ = min(pool, key=lambda x: x[1])

            shift_obj.employee_id = best_emp.employee_id
            shift_obj.status = "Assigned"
            shift_obj.updated_at = datetime.now().isoformat()
            emp_type_counts[best_emp.employee_id][shift_type] += 1
            assigned_count += 1
            details.append(f"  {d} {shift_type} → {best_emp.name}")

    db.commit()

    return RotationResult(
        assigned=assigned_count,
        skipped_on_leave=skipped_leave,
        skipped_conflict=0,
        details=details,
    )

# Made with Bob
