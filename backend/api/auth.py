from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, EmailStr
from core.database import get_db
from core.security import hash_password, verify_password, create_access_token, decode_access_token
from models.user import User
import uuid

router = APIRouter()
bearer = HTTPBearer()

class RegisterReq(BaseModel):
    email: EmailStr
    password: str
    display_name: str

class LoginReq(BaseModel):
    email: EmailStr
    password: str

@router.post("/register")
async def register(req: RegisterReq, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == req.email))
    if result.scalar_one_or_none():
        raise HTTPException(400, "Email already registered")
    user = User(id=uuid.uuid4(), email=req.email,
                password_hash=hash_password(req.password),
                display_name=req.display_name)
    db.add(user)
    await db.commit()
    token = create_access_token({"sub": str(user.id), "email": user.email})
    return {"access_token": token, "token_type": "bearer", "user_id": str(user.id)}

@router.post("/login")
async def login(req: LoginReq, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == req.email))
    user = result.scalar_one_or_none()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(401, "Invalid email or password")
    token = create_access_token({"sub": str(user.id), "email": user.email})
    return {"access_token": token, "token_type": "bearer"}

async def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer),
    db: AsyncSession = Depends(get_db)
) -> User:
    """Dependency for protected routes — validates JWT and returns user."""
    payload = decode_access_token(creds.credentials)
    if not payload:
        raise HTTPException(401, "Invalid or expired token — please log in again")
    result = await db.execute(select(User).where(User.id == uuid.UUID(payload["sub"])))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(401, "User not found or disabled")
    return user