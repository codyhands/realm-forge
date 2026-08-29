import uuid
from datetime import datetime

import boto3
from botocore.client import Config
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from api.auth import get_current_user
from core.config import settings
from core.database import get_db
from image.comfyui_client import (
    check_comfyui_connection,
    generate_image,
)
from models.user import User


router = APIRouter()


class ImageGenerateRequest(BaseModel):
    prompt: str
    type: str = "concept"


def internal_minio():
    return boto3.client(
        "s3",
        endpoint_url=f"http://{settings.MINIO_ENDPOINT}",
        aws_access_key_id=settings.MINIO_ROOT_USER,
        aws_secret_access_key=settings.MINIO_ROOT_PASSWORD,
        region_name="us-east-1",
        config=Config(signature_version="s3v4"),
    )


def public_minio():
    return boto3.client(
        "s3",
        endpoint_url=settings.MINIO_PUBLIC_URL,
        aws_access_key_id=settings.MINIO_ROOT_USER,
        aws_secret_access_key=settings.MINIO_ROOT_PASSWORD,
        region_name="us-east-1",
        config=Config(signature_version="s3v4"),
    )


def presigned_url(object_key: str):
    return public_minio().generate_presigned_url(
        "get_object",
        Params={
            "Bucket": settings.MINIO_BUCKET,
            "Key": object_key,
        },
        ExpiresIn=86400,
    )


def image_response(row):
    return {
        "id": str(row.id),
        "url": presigned_url(row.image_url),
        "type": row.image_type or "other",
        "prompt": row.prompt_used,
        "characterId": (
            str(row.linked_character_id)
            if row.linked_character_id
            else None
        ),
        "characterName": None,
        "bookId": None,
        "bookTitle": None,
        "createdAt": (
            row.created_at.isoformat()
            if row.created_at
            else datetime.utcnow().isoformat()
        ),
    }


async def current_universe_id(db, user_id):
    result = await db.execute(
        text(
            """
            SELECT id
            FROM universes
            WHERE user_id = :user_id
            ORDER BY updated_at DESC
            LIMIT 1
            """
        ),
        {"user_id": user_id},
    )

    row = result.first()

    return row.id if row else None


def ensure_bucket():
    client = internal_minio()

    try:
        client.head_bucket(Bucket=settings.MINIO_BUCKET)
    except Exception:
        client.create_bucket(Bucket=settings.MINIO_BUCKET)


@router.get("")
async def list_images(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        text(
            """
            SELECT
                gi.id,
                gi.image_url,
                gi.image_type,
                gi.prompt_used,
                gi.linked_character_id,
                gi.created_at
            FROM generated_images gi
            JOIN universes u
              ON u.id = gi.universe_id
            WHERE u.user_id = :user_id
            ORDER BY gi.created_at DESC
            """
        ),
        {"user_id": user.id},
    )

    return [
        image_response(row)
        for row in result.fetchall()
    ]


@router.post("/generate")
async def create_image(
    req: ImageGenerateRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    prompt = req.prompt.strip()

    if not prompt:
        raise HTTPException(
            status_code=422,
            detail="Prompt is required",
        )

    universe_id = await current_universe_id(db, user.id)

    if not universe_id:
        raise HTTPException(
            status_code=400,
            detail="Create a universe before generating images",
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
                "blurry, low quality, distorted, malformed, "
                "extra limbs, bad anatomy, text, watermark"
            ),
            width=512,
            height=512,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"ComfyUI generation failed: {exc}",
        )

    ensure_bucket()

    object_key = (
        f"{universe_id}/"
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

    result = await db.execute(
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
                :image_type,
                :prompt_used,
                :model_used
            )
            RETURNING
                id,
                image_url,
                image_type,
                prompt_used,
                linked_character_id,
                created_at
            """
        ),
        {
            "universe_id": universe_id,
            "image_url": object_key,
            "image_type": req.type,
            "prompt_used": prompt,
            "model_used": "sd_xl_base_1.0",
        },
    )

    await db.commit()

    return image_response(result.one())
