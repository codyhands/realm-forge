from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from api.auth import get_current_user
from models.user import User

router = APIRouter()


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
async def dashboard(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stats = await db.execute(
        text("""
            SELECT
                COUNT(*)::int AS projects,
                COALESCE(SUM(total_word_count), 0)::int AS words
            FROM universes
            WHERE user_id = :user_id
        """),
        {"user_id": user.id},
    )
    stat_row = stats.one()

    images = await db.execute(
        text("""
            SELECT COUNT(*)::int
            FROM generated_images gi
            JOIN universes u ON u.id = gi.universe_id
            WHERE u.user_id = :user_id
        """),
        {"user_id": user.id},
    )

    recent = await db.execute(
        text("""
            SELECT id, title, description, genre, total_word_count,
                   created_at, updated_at
            FROM universes
            WHERE user_id = :user_id
            ORDER BY updated_at DESC
            LIMIT 5
        """),
        {"user_id": user.id},
    )
    recent_rows = recent.fetchall()

    return {
        "stats": {
            "projects": stat_row.projects,
            "words": stat_row.words,
            "images": images.scalar_one(),
            "sessions": 0,
        },
        "recentProjects": [project_row(row) for row in recent_rows],
        "lastProject": None,
    }
