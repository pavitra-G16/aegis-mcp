from functools import lru_cache
from typing import Literal
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Fail-fast application configuration loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = Field(default="AegisMCP")
    app_env: Literal["development", "staging", "production"] = Field(default="development")
    log_level: str = Field(default="INFO")
    cors_allowed_origins: str = Field(default="http://localhost:3000,http://127.0.0.1:3000")

    # Security
    aegis_admin_token: str = Field(default="")
    rate_limit_per_minute: int = Field(default=30, ge=1, le=1000)

    # Database
    database_url: str = Field(default="sqlite:///./aegis_mcp.db")

    # LLM Client
    llm_provider: Literal["gemini", "openai", "demo"] = Field(default="gemini")
    llm_model: str = Field(default="gemini-2.5-flash")
    llm_api_key: str = Field(default="")
    reviewer_llm_model: str = Field(default="")
    reviewer_llm_api_key: str = Field(default="")
    allow_demo_mode: bool = Field(default=True)

    # Agent & QA
    agent_max_iterations: int = Field(default=6, ge=1, le=20)
    qa_max_retries: int = Field(default=2, ge=0, le=5)

    # MCP
    mcp_transport: Literal["stdio", "streamable_http"] = Field(default="stdio")
    mcp_server_url: str = Field(default="http://127.0.0.1:8001/mcp")
    mcp_port: int = Field(default=8001, ge=1024, le=65535)

    # Scheduler
    scheduler_poll_seconds: int = Field(default=10, ge=2, le=3600)
    scheduler_enabled: bool = Field(default=True)

    @field_validator("database_url")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        if not value or not value.strip():
            raise ValueError("DATABASE_URL must not be empty")
        if value.startswith("postgres://"):
            return value.replace("postgres://", "postgresql+psycopg://", 1)
        if value.startswith("postgresql://") and "+psycopg" not in value:
            return value.replace("postgresql://", "postgresql+psycopg://", 1)
        return value

    @property
    def cors_origins_list(self) -> list[str]:
        origins = [o.strip() for o in self.cors_allowed_origins.split(",") if o.strip()]
        return origins

    @property
    def is_live_llm_configured(self) -> bool:
        return self.llm_provider != "demo" and bool(self.llm_api_key.strip())

    def validate_startup(self) -> None:
        """Fail fast on invalid security or model configuration."""
        if not self.is_live_llm_configured and not self.allow_demo_mode:
            raise ValueError(
                "LLM_API_KEY is required when ALLOW_DEMO_MODE=false. "
                "Provide LLM_API_KEY or set ALLOW_DEMO_MODE=true for explicit demo mode."
            )
        if self.app_env == "production" and "*" in self.cors_origins_list:
            raise ValueError("Wildcard '*' CORS origin is forbidden in production.")


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.validate_startup()
    return settings
