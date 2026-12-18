"""Audit log: a record of who asked what, and which documents their answer used.

Why: in a system that answers from private documents, owners need to be able to
check how it's being used. Each call to /ask adds one row; only team owners can
read the log.
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import AuditLog, Document, User
from app.schemas import AuditEntry, AuditSource
from app.teams import require_owner

router = APIRouter(tags=["audit"])


def record_question(db: Session, team_id: int, user_id: int, question: str,
                    cited_document_ids: list[int]) -> None:
    """Save one audit row. Called by /ask after it has an answer."""
    unique_ids = list(dict.fromkeys(cited_document_ids))  # drop repeats, keep order
    db.add(AuditLog(team_id=team_id, user_id=user_id, question=question,
                    cited_document_ids=unique_ids))
    db.commit()


@router.get("/teams/{team_id}/audit", response_model=list[AuditEntry])
def read_audit_log(
    team_id: int,
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[AuditEntry]:
    """The team's most recent questions, newest first. Owners only (403 for others)."""
    require_owner(db, team_id, current_user)

    rows = db.execute(
        select(AuditLog, User.email)
        .join(User, User.id == AuditLog.user_id)
        .where(AuditLog.team_id == team_id)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .limit(limit)
    ).all()

    # Look up all cited filenames in one query instead of one query per row.
    all_ids = {doc_id for log, _ in rows for doc_id in log.cited_document_ids}
    filenames = dict(db.execute(
        select(Document.id, Document.filename).where(Document.id.in_(all_ids))
    ).all()) if all_ids else {}

    return [
        AuditEntry(
            id=log.id,
            user_email=email,
            question=log.question,
            sources=[AuditSource(document_id=d, filename=filenames.get(d, "(deleted)"))
                     for d in log.cited_document_ids],
            created_at=log.created_at,
        )
        for log, email in rows
    ]
