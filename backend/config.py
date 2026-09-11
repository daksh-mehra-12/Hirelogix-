import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(os.path.join(BASE_DIR, ".env"))

class Settings(BaseSettings):
    PROJECT_NAME: str = "HireLogix"
    VERSION: str = "2.0.0"

    API_PREFIX: str = "/api"
    
    # Environment
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    PORT: int = int(os.getenv("PORT", 8000))
    
    # Security & Auth
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{os.path.join(BASE_DIR, 'hirelogix.db')}")
    
    # Gemini AI
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    
    model_config = SettingsConfigDict(
        case_sensitive=True,
        env_file=os.path.join(BASE_DIR, ".env"),
        extra="ignore"
    )

    def __init__(self, **values):
        super().__init__(**values)
        if not self.JWT_SECRET_KEY:
            if self.ENVIRONMENT.lower() == "production":
                raise RuntimeError(
                    "CRITICAL SECURITY CONFIGURATION ERROR: JWT_SECRET_KEY environment variable is required in production! "
                    "Generate a random key (e.g. openssl rand -hex 32) and configure it in your environment."
                )
            self.JWT_SECRET_KEY = "hirelogix_dev_insecure_ephemeral_key_for_testing_only"

settings = Settings()
