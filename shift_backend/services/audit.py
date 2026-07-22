from sqlalchemy.orm import Session
from models import AuditLog
from schemas import AuditLogOut, AuditSummary
from datetime import datetime
from typing import Optional, List
from collections import defaultdict


def log_event(
    db: Session,
    action: str,
    resource: str,
    resource_id: Optional[str] = None,
    detail: Optional[str] = None,
    actor: str = "system",
    ip_address: Optional[str] = None,
    status: str = "success",
) -> AuditLog:
    """Write a single audit event to the database."""
    entry = AuditLog(
        timestamp=datetime.now().isoformat(),
        action=action,
        resource=resource,
        resource_id=str(resource_id) if resource_id is not None else None,
        actor=actor,
        detail=detail,
        ip_address=ip_address,
        status=status,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def list_logs(
    db: Session,
    resource: Optional[str] = None,
    action: Optional[str] = None,
    limit: int = 100,
) -> List[AuditLog]:
    query = db.query(AuditLog)
    if resource:
        query = query.filter(AuditLog.resource == resource)
    if action:
        query = query.filter(AuditLog.action == action)
    return query.order_by(AuditLog.log_id.desc()).limit(limit).all()


def get_summary(db: Session) -> AuditSummary:
    """Return aggregated counts by action and resource plus the 10 most recent events."""
    all_logs = db.query(AuditLog).all()

    by_action: dict = defaultdict(int)
    by_resource: dict = defaultdict(int)
    for log in all_logs:
        by_action[log.action] += 1
        by_resource[log.resource] += 1

    recent = (
        db.query(AuditLog)
        .order_by(AuditLog.log_id.desc())
        .limit(10)
        .all()
    )

    return AuditSummary(
        total_events=len(all_logs),
        by_action=dict(by_action),
        by_resource=dict(by_resource),
        recent=[AuditLogOut.model_validate(r) for r in recent],
    )

# Made with Bob
