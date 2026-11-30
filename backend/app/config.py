from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="BC_", env_file=BACKEND_ROOT / ".env", extra="forbid"
    )
    db_path: Path = Path("data/borderless.sqlite3")
    allowed_origins: list[str] = ["http://127.0.0.1:5173", "http://localhost:5173"]

    rate_snapshot_path: Path = BACKEND_ROOT / "data/exchange-rates.json"
    product_assets_dir: Path = BACKEND_ROOT / "assets/products"

    speech_models_dir: Path = BACKEND_ROOT.parent / ".models"
    commerce_models_dir: Path = BACKEND_ROOT.parent / ".models"

    speech_threshold: float = Field(default=0.012, gt=0, le=0.3)
    speech_silence_ms: int = Field(default=600, ge=200, le=1500)
    speech_maximum_ms: int = Field(default=6000, ge=2000, le=8000)

    @property
    def database_path(self) -> Path:
        return self.db_path if self.db_path.is_absolute() else BACKEND_ROOT / self.db_path
