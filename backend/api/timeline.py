from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from api.auth import get_current_user
from models.user import User

router = APIRouter()


class TimelineCreate(BaseModel):
    title: str
    date: str
    era: str = ""
    description: str = ""
    linkedEntryId: str | None = None


async def current_universe_id(db, user_id):
    result = await db.execute(
        text("SELECT id FROM universes WHERE user_id = :user_id ORDER BY updated_at DESC LIMIT 1"),
        {"user_id": user_id},
    )
    row = result.first()
    return row.id if row else None


def parse_date_value(value: str) -> int:
    value = value.strip()

    try:
        return int(datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp() * 1000)
    except ValueError:
        pass

    try:
        return int(float(value))
    except ValueError:
        pass

    digits = "".join(ch for ch in value if ch.isdigit())
    if digits:
        year = int(digits[:4])
        if 1 <= year <= 9999:
            return int(datetime(year, 1, 1).timestamp() * 1000)

    raise HTTPException(422, "Date must contain a recognizable year or date")


def event_response(row):
    return {
        "id": str(row.id),
        "title": row.title,
        "date": row.event_date,
        "dateValue": row.date_value,
        "era": row.era or "",
        "description": row.description or "",
        "linkedEntryId": str(row.linked_entry_id) if row.linked_entry_id else None,
        "linkedEntryName": row.linked_entry_name,
    }


async def resolve_linked_name(db, universe_id, entry_id):
    if not entry_id:
        return None

    for sql in (
        "SELECT full_name AS name FROM characters WHERE id = CAST(:id AS uuid) AND universe_id = :universe_id",
        "SELECT name FROM locations WHERE id = CAST(:id AS uuid) AND universe_id = :universe_id",
        "SELECT title AS name FROM lore_entries WHERE id = CAST(:id AS uuid) AND universe_id = :universe_id",
    ):
        result = await db.execute(
            text(sql),
            {"id": entry_id, "universe_id": universe_id},
        )
        row = result.first()
        if row:
            return row.name

    raise HTTPException(404, "Linked Story Bible entry not found")


@router.get("")
async def list_events(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    universe_id = await current_universe_id(db, user.id)
    if not universe_id:
        return []

    result = await db.execute(
        text("SELECT id, title, event_date, date_value, era, description, linked_entry_id, linked_entry_name FROM timeline_events WHERE universe_id = :universe_id ORDER BY date_value"),
        {"universe_id": universe_id},
    )

    return [event_response(row) for row in result.fetchall()]


@router.post("")
async def create_event(
    req: TimelineCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    universe_id = await current_universe_id(db, user.id)
    if not universe_id:
        raise HTTPException(400, "Create a universe before adding timeline events")

    if not req.title.strip():
        raise HTTPException(422, "Title is required")
    if not req.date.strip():
        raise HTTPException(422, "Date is required")

    linked_name = await resolve_linked_name(db, universe_id, req.linkedEntryId)

    result = await db.execute(
        text("INSERT INTO timeline_events (universe_id, title, event_date, date_value, era, description, linked_entry_id, linked_entry_name) VALUES (:universe_id, :title, :event_date, :date_value, :era, :description, CAST(:linked_entry_id AS uuid), :linked_entry_name) RETURNING id, title, event_date, date_value, era, description, linked_entry_id, linked_entry_name"),
        {
            "universe_id": universe_id,
            "title": req.title.strip(),
            "event_date": req.date.strip(),
            "date_value": parse_date_value(req.date),
            "era": req.era,
            "description": req.description,
            "linked_entry_id": req.linkedEntryId,
            "linked_entry_name": linked_name,
        },
    )
    await db.commit()

    return event_response(result.one())
