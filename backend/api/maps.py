import json
import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.auth import get_current_user
from api.images import (
    ensure_bucket,
    internal_minio,
    presigned_url,
)
from core.config import settings
from core.database import get_db
from image.comfyui_client import (
    check_comfyui_connection,
    generate_image,
)
from models.user import User


router = APIRouter()


DEFAULT_LAYERS = [
    {
        "id": "ai-map",
        "name": "AI Map",
        "visible": True,
        "kind": "background",
    },
    {
        "id": "terrain",
        "name": "Terrain",
        "visible": True,
        "kind": "terrain",
    },
    {
        "id": "labels",
        "name": "Labels",
        "visible": True,
        "kind": "labels",
    },
    {
        "id": "grid",
        "name": "Grid",
        "visible": True,
        "kind": "grid",
    },
]


class MapUpdate(BaseModel):
    strokes: list
    labels: list
    layers: list
    width: int
    height: int


class MapGenerateRequest(BaseModel):
    prompt: str | None = None


async def current_universe(db, user_id):
    result = await db.execute(
        text(
            """
            SELECT id, title
            FROM universes
            WHERE user_id = :user_id
            ORDER BY updated_at DESC
            LIMIT 1
            """
        ),
        {"user_id": user_id},
    )

    return result.first()


def background_url(object_key):
    if not object_key:
        return None

    try:
        return presigned_url(object_key)
    except Exception:
        return None


def map_response(row, fallback_name="World Map"):
    if not row:
        return {
            "name": fallback_name,
            "strokes": [],
            "labels": [],
            "layers": DEFAULT_LAYERS,
            "width": 1200,
            "height": 800,
            "backgroundImageUrl": None,
            "backgroundPrompt": None,
            "generatedImageId": None,
        }

    return {
        "name": row.name,
        "strokes": row.strokes or [],
        "labels": row.labels or [],
        "layers": row.layers or DEFAULT_LAYERS,
        "width": row.width or 1200,
        "height": row.height or 800,
        "backgroundImageUrl": background_url(
            row.background_image_url
        ),
        "backgroundPrompt": row.background_prompt,
        "generatedImageId": (
            str(row.generated_image_id)
            if row.generated_image_id
            else None
        ),
    }


@router.get("/current")
async def get_map(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    universe = await current_universe(db, user.id)

    if not universe:
        raise HTTPException(
            status_code=400,
            detail="Create a universe before using Map Studio",
        )

    result = await db.execute(
        text(
            """
            SELECT
                name,
                strokes,
                labels,
                layers,
                width,
                height,
                background_image_url,
                background_prompt,
                generated_image_id
            FROM universe_maps
            WHERE universe_id = :universe_id
            """
        ),
        {"universe_id": universe.id},
    )

    row = result.first()

    return map_response(
        row,
        fallback_name=f"{universe.title} Map",
    )


@router.post("/current/generate")
async def generate_map(
    req: MapGenerateRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    universe = await current_universe(db, user.id)

    if not universe:
        raise HTTPException(
            status_code=400,
            detail="Create a universe before generating a map",
        )

    user_prompt = (
        req.prompt.strip()
        if req.prompt and req.prompt.strip()
        else ""
    )

    if user_prompt:
        prompt = (
            "Top-down fantasy world map, professional fantasy "
            "cartography, detailed coastlines, islands, mountain "
            "ranges, forests, rivers, lakes, plains and varied "
            "terrain. Antique parchment map aesthetic, clear "
            "geographic forms, orthographic overhead view, no "
            "perspective, no characters, no buildings in foreground. "
            f"World description: {user_prompt}"
        )
    else:
        prompt = (
            f"Top-down fantasy world map for a realm named "
            f"{universe.title}. Professional fantasy cartography, "
            "large continent and surrounding islands, detailed "
            "coastlines, mountain ranges, forests, rivers, lakes, "
            "plains and varied terrain. Antique parchment map "
            "aesthetic, clear geographic forms, orthographic overhead "
            "view, no perspective, no characters."
        )

    if not check_comfyui_connection():
        raise HTTPException(
            status_code=503,
            detail="ComfyUI is not reachable from the backend",
        )

    try:
        generated = generate_image(
            prompt=prompt,
            negative_prompt=(
                "photorealistic, photograph, portrait, character, "
                "person, close-up, perspective view, 3d render, "
                "blurry, low quality, distorted, watermark, "
                "unreadable text, random letters"
            ),
            width=512,
            height=512,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"AI map generation failed: {exc}",
        )

    ensure_bucket()

    object_key = (
        f"{universe.id}/maps/"
        f"{uuid.uuid4()}.png"
    )

    try:
        internal_minio().put_object(
            Bucket=settings.MINIO_BUCKET,
            Key=object_key,
            Body=generated["data"],
            ContentType=generated["content_type"],
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"MinIO upload failed: {exc}",
        )

    image_result = await db.execute(
        text(
            """
            INSERT INTO generated_images (
                universe_id,
                image_url,
                image_type,
                prompt_used,
                model_used
            )
            VALUES (
                :universe_id,
                :image_url,
                'map',
                :prompt_used,
                :model_used
            )
            RETURNING id
            """
        ),
        {
            "universe_id": universe.id,
            "image_url": object_key,
            "prompt_used": prompt,
            "model_used": "sd_xl_base_1.0",
        },
    )

    generated_image_id = image_result.scalar_one()

    await db.execute(
        text(
            """
            INSERT INTO universe_maps (
                universe_id,
                name,
                strokes,
                labels,
                layers,
                width,
                height,
                background_image_url,
                background_prompt,
                generated_image_id
            )
            VALUES (
                :universe_id,
                :name,
                '[]'::jsonb,
                '[]'::jsonb,
                CAST(:layers AS jsonb),
                1200,
                800,
                :background_image_url,
                :background_prompt,
                :generated_image_id
            )
            ON CONFLICT (universe_id)
            DO UPDATE SET
                background_image_url =
                    EXCLUDED.background_image_url,
                background_prompt =
                    EXCLUDED.background_prompt,
                generated_image_id =
                    EXCLUDED.generated_image_id,
                updated_at = NOW()
            """
        ),
        {
            "universe_id": universe.id,
            "name": f"{universe.title} Map",
            "layers": json.dumps(DEFAULT_LAYERS),
            "background_image_url": object_key,
            "background_prompt": (
                user_prompt if user_prompt else prompt
            ),
            "generated_image_id": generated_image_id,
        },
    )

    await db.commit()

    result = await db.execute(
        text(
            """
            SELECT
                name,
                strokes,
                labels,
                layers,
                width,
                height,
                background_image_url,
                background_prompt,
                generated_image_id
            FROM universe_maps
            WHERE universe_id = :universe_id
            """
        ),
        {"universe_id": universe.id},
    )

    return map_response(result.one())


@router.patch("/current")
async def save_map(
    req: MapUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    universe = await current_universe(db, user.id)

    if not universe:
        raise HTTPException(
            status_code=400,
            detail="Create a universe before using Map Studio",
        )

    await db.execute(
        text(
            """
            INSERT INTO universe_maps (
                universe_id,
                name,
                strokes,
                labels,
                layers,
                width,
                height
            )
            VALUES (
                :universe_id,
                :name,
                CAST(:strokes AS jsonb),
                CAST(:labels AS jsonb),
                CAST(:layers AS jsonb),
                :width,
                :height
            )
            ON CONFLICT (universe_id)
            DO UPDATE SET
                strokes = EXCLUDED.strokes,
                labels = EXCLUDED.labels,
                layers = EXCLUDED.layers,
                width = EXCLUDED.width,
                height = EXCLUDED.height,
                updated_at = NOW()
            """
        ),
        {
            "universe_id": universe.id,
            "name": f"{universe.title} Map",
            "strokes": json.dumps(req.strokes),
            "labels": json.dumps(req.labels),
            "layers": json.dumps(req.layers),
            "width": req.width,
            "height": req.height,
        },
    )

    await db.commit()

    result = await db.execute(
        text(
            """
            SELECT
                name,
                strokes,
                labels,
                layers,
                width,
                height,
                background_image_url,
                background_prompt,
                generated_image_id
            FROM universe_maps
            WHERE universe_id = :universe_id
            """
        ),
        {"universe_id": universe.id},
    )

    return map_response(result.one())
