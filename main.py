from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from core.config import settings
from core.database import init_db
from api.auth import router as auth_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    print("Realm Forge API is online")
    yield
    print("Realm Forge shutting down")

app = FastAPI(title="Realm Forge API", version="4.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get_cors_list(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/auth", tags=["Authentication"])

# Add more routers as you build features:
# from api.universes import router as universe_router
# app.include_router(universe_router, prefix="/universes")

@app.get("/health")
async def health_check():
    return {"status": "online", "service": "Realm Forge", "version": "4.0.0"}