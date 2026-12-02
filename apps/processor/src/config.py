from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql://enterprisex:enterprisex@localhost:5432/enterprisex"
    REDIS_URL: str = "redis://localhost:6379"
    PROCESSOR_PORT: int = 8000
    API_VERSION: str = "v1"

    class Config:
        env_file = ".env"

settings = Settings()
