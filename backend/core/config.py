from pydantic_settings import BaseSettings
from typing import List

class Settings(BaseSettings):
    DATABASE_URL: str
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080
    REDIS_URL: str = "redis://redis:6379"
    OLLAMA_BASE_URL: str = "http://host.docker.internal:11434"
    OLLAMA_WRITER_MODEL: str = "llama3.1"
    OLLAMA_PLANNER_MODEL: str = "mistral"
    OLLAMA_CONTINUITY_MODEL: str = "deepseek-r1"
    OLLAMA_EMBED_MODEL: str = "nomic-embed-text"
    COMFYUI_URL: str = "http://host.docker.internal:8188"
    MINIO_ENDPOINT: str = "minio:9000"
    MINIO_PUBLIC_URL: str = "http://192.168.0.105:9000"
    MINIO_ROOT_USER: str
    MINIO_ROOT_PASSWORD: str
    MINIO_BUCKET: str = "realmforge-images"
    CORS_ORIGINS: str = "http://localhost:3000"

    def get_cors_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",")]

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()