from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from api.auth import get_current_user
from models.user import User

router = APIRouter()


class BibleEntryReq(BaseModel):
    type: str
    name: str
    summary: str = ""
    content: str = ""
    tags: list[str] = []


async def active_universe_id(db, user_id):
    result = await db.execute(
        text("""
            SELECT id
            FROM universes
            WHERE user_id = :user_id
            ORDER BY updated_at DESC
            LIMIT 1
        """),
        {"user_id": user_id},
    )
    row = result.first()
    return row.id if row else None


def character_to_entry(row):
    return {
        "id": str(row.id),
        "type": "character",
        "name": row.full_name,
        "summary": row.core_motivation or "",
        "content": row.character_arc or "",
        "tags": list(row.personality_traits or []),
        "imageUrl": None,
    }


def location_to_entry(row):
    culture = row.culture if isinstance(row.culture, dict) else {}
    return {
        "id": str(row.id),
        "type": "location",
        "name": row.name,
        "summary": row.description or "",
        "content": row.geography or "",
        "tags": culture.get("tags", []),
        "imageUrl": None,
    }


def lore_to_entry(row):
    tags = []
    if row.era:
        tags.append(row.era)
    return {
        "id": str(row.id),
        "type": "lore",
        "name": row.title,
        "summary": row.classification or "",
        "content": row.description or "",
        "tags": tags,
        "imageUrl": None,
    }


@router.get("")
async def list_bible(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    universe_id = await active_universe_id(db, user.id)
    if not universe_id:
        return []

    characters = await db.execute(
        text("""
            SELECT id, full_name, core_motivation,
                   character_arc, personality_traits
            FROM characters
            WHERE universe_id = :universe_id
            ORDER BY updated_at DESC
        """),
        {"universe_id": universe_id},
    )

    locations = await db.execute(
        text("""
            SELECT id, name, description, geography, culture
            FROM locations
            WHERE universe_id = :universe_id
            ORDER BY created_at DESC
        """),
        {"universe_id": universe_id},
    )

    lore = await db.execute(
        text("""
            SELECT id, title, classification, description, era
            FROM lore_entries
            WHERE universe_id = :universe_id
            ORDER BY created_at DESC
        """),
        {"universe_id": universe_id},
    )

    return (
        [character_to_entry(row) for row in characters.fetchall()]
        + [location_to_entry(row) for row in locations.fetchall()]
        + [lore_to_entry(row) for row in lore.fetchall()]
    )


@router.post("")
async def create_bible_entry(
    req: BibleEntryReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    universe_id = await active_universe_id(db, user.id)
    if not universe_id:
        raise HTTPException(400, "Create a universe before adding Story Bible entries")

    if not req.name.strip():
        raise HTTPException(422, "Name is required")

    if req.type == "character":
        result = await db.execute(
            text("""
                INSERT INTO characters
                    (universe_id, full_name, core_motivation,
                     character_arc, personality_traits)
                VALUES
                    (:universe_id, :name, :summary, :content, :tags)
                RETURNING id, full_name, core_motivation,
                          character_arc, personality_traits
            """),
            {
                "universe_id": universe_id,
                "name": req.name.strip(),
                "summary": req.summary,
                "content": req.content,
                "tags": req.tags,
            },
        )
        await db.commit()
        return character_to_entry(result.one())

    if req.type == "location":
        result = await db.execute(
            text("""
                INSERT INTO locations
                    (universe_id, name, description, geography, culture)
                VALUES
                    (:universe_id, :name, :summary, :content,
                     jsonb_build_object('tags', CAST(:tags AS text[])))
                RETURNING id, name, description, geography, culture
            """),
            {
                "universe_id": universe_id,
                "name": req.name.strip(),
                "summary": req.summary,
                "content": req.content,
                "tags": req.tags,
            },
        )
        await db.commit()
        return location_to_entry(result.one())

    if req.type == "lore":
        result = await db.execute(
            text("""
                INSERT INTO lore_entries
                    (universe_id, title, classification, description, era)
                VALUES
                    (:universe_id, :name, :summary, :content, :era)
                RETURNING id, title, classification, description, era
            """),
            {
                "universe_id": universe_id,
                "name": req.name.strip(),
                "summary": req.summary,
                "content": req.content,
                "era": req.tags[0] if req.tags else None,
            },
        )
        await db.commit()
        return lore_to_entry(result.one())

    raise HTTPException(422, "type must be character, location, or lore")
