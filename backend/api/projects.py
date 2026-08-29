from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from api.auth import get_current_user
from models.user import User

router = APIRouter()


class ProjectCreate(BaseModel):
    title: str
    genre: str | None = None
    description: str | None = None


def project_row(row):
    return {
        "id": str(row.id),
        "title": row.title,
        "description": row.description or "",
        "genre": row.genre,
        "wordCount": row.total_word_count or 0,
        "coverUrl": None,
        "createdAt": row.created_at.isoformat() if row.created_at else None,
        "updatedAt": row.updated_at.isoformat() if row.updated_at else None,
    }


@router.get("")
async def list_projects(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        text("""
            SELECT id, title, description, genre, total_word_count,
                   created_at, updated_at
            FROM universes
            WHERE user_id = :user_id
            ORDER BY updated_at DESC
        """),
        {"user_id": user.id},
    )
    return [project_row(row) for row in result.fetchall()]


@router.post("")
async def create_project(
    req: ProjectCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if not req.title.strip():
        raise HTTPException(422, "Title is required")

    result = await db.execute(
        text("""
            INSERT INTO universes
                (user_id, title, description, genre)
            VALUES
                (:user_id, :title, :description, :genre)
            RETURNING id, title, description, genre, total_word_count,
                      created_at, updated_at
        """),
        {
            "user_id": user.id,
            "title": req.title.strip(),
            "description": req.description or "",
            "genre": req.genre or None,
        },
    )
    await db.commit()

    return project_row(result.one())
