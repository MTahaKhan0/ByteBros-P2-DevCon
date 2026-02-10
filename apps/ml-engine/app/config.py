from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    port: int = 8000
    model_path: str = "models/"
    debug: bool = False
    api_key: str = ""

    class Config:
        env_prefix = "ML_ENGINE_"
        env_file = "../../.env"


settings = Settings()
