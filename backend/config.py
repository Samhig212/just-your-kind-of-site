import os
from dotenv import load_dotenv

# Carrega variáveis do arquivo .env da pasta backend ou da raiz do projeto
base_dir = os.path.abspath(os.path.dirname(__file__))
load_dotenv(os.path.join(base_dir, '.env'))
load_dotenv(os.path.join(base_dir, '..', '.env'))

DB_USER = os.getenv("DB_USER", "root")
DB_PASSWORD = os.getenv("DB_PASSWORD", "1234")
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "3306")
DB_NAME = os.getenv("DB_NAME", "adega_eletrica")

class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "adega_eletrica_super_secret_key_2026")
    ADEGA_API_KEY = os.getenv("ADEGA_API_KEY", "adega_sec_2026_eletrica_master_key")
    SQLALCHEMY_DATABASE_URI = f"mysql+pymysql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_recycle": 280,
        "pool_pre_ping": True,
    }
    JSON_SORT_KEYS = False

