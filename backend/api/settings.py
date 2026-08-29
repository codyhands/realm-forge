from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from api.auth import get_current_user
from models.user import User

router = APIRouter()


class AccountUpdate(BaseModel):
    displayName: str
    email: EmailStr


class AiUpdate(BaseModel):
    storyModel: str
    imageModel: str
    temperature: float


def account_response(user):
    return {
        "displayName": user.display_name,
        "email": user.email,
    }


@router.get("/account")
async def get_account(user: User = Depends(get_current_user)):
    return account_response(user)


@router.patch("/account")
async def update_account(
    req: AccountUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    existing = await db.execute(
        text("SELECT id FROM users WHERE email = :email AND id <> :user_id"),
        {"email": req.email, "user_id": user.id},
    )
    if existing.first():
        raise HTTPException(400, "Email already in use")

    await db.execute(
        text("UPDATE users SET display_name = :name, email = :email WHERE id = :user_id"),
        {
            "name": req.displayName.strip(),
            "email": req.email,
            "user_id": user.id,
        },
    )
    await db.commit()

    return {
        "displayName": req.displayName.strip(),
        "email": req.email,
    }


@router.get("/ai")
async def get_ai(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        text("SELECT story_model, image_model, temperature FROM user_ai_settings WHERE user_id = :user_id"),
        {"user_id": user.id},
    )
    row = result.first()

    if not row:
        await db.execute(
            text("INSERT INTO user_ai_settings (user_id, story_model, image_model, temperature) VALUES (:user_id, :story, :image, :temperature)"),
            {
                "user_id": user.id,
                "story": "balanced",
                "image": "standard",
                "temperature": 0.7,
            },
        )
        await db.commit()
        return {
            "storyModel": "balanced",
            "imageModel": "standard",
            "temperature": 0.7,
        }

    story = row.story_model if row.story_model in {"balanced", "creative", "precise"} else "balanced"
    image = row.image_model if row.image_model in {"standard", "painterly", "photoreal"} else "standard"

    return {
        "storyModel": story,
        "imageModel": image,
        "temperature": float(row.temperature),
    }


@router.patch("/ai")
async def update_ai(
    req: AiUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if req.storyModel not in {"balanced", "creative", "precise"}:
        raise HTTPException(422, "Invalid story model")
    if req.imageModel not in {"standard", "painterly", "photoreal"}:
        raise HTTPException(422, "Invalid image model")
    if not 0 <= req.temperature <= 1:
        raise HTTPException(422, "Temperature must be between 0 and 1")

    await db.execute(
        text("INSERT INTO user_ai_settings (user_id, story_model, image_model, temperature) VALUES (:user_id, :story, :image, :temperature) ON CONFLICT (user_id) DO UPDATE SET story_model = EXCLUDED.story_model, image_model = EXCLUDED.image_model, temperature = EXCLUDED.temperature, updated_at = NOW()"),
        {
            "user_id": user.id,
            "story": req.storyModel,
            "image": req.imageModel,
            "temperature": req.temperature,
        },
    )
    await db.commit()

    return req.model_dump()


@router.get("/export-data")
async def export_data(user: User = Depends(get_current_user)):
    raise HTTPException(501, "Data export is not implemented yet")
