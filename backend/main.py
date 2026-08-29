from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from core.config import settings
from core.database import init_db
from api.auth import router as auth_router
from api.projects import router as projects_router
from api.dashboard import router as dashboard_router
from api.bible import router as bible_router
from api.settings import router as settings_router
from api.maps import router as maps_router
from api.timeline import router as timeline_router
from api.images import router as images_router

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
app.include_router(projects_router, prefix="/projects", tags=["Projects"])
app.include_router(dashboard_router, prefix="/dashboard", tags=["Dashboard"])
app.include_router(bible_router, prefix="/bible", tags=["Story Bible"])
app.include_router(settings_router, prefix="/settings", tags=["Settings"])
app.include_router(maps_router, prefix="/maps", tags=["Maps"])
app.include_router(timeline_router, prefix="/timeline", tags=["Timeline"])
app.include_router(images_router, prefix="/images", tags=["Images"])

@app.get("/health")
async def health_check():
    return {"status": "online", "service": "Realm Forge", "version": "4.0.0"}
