from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter()

@router.get("/")
def health():
    return {"status": "ok", "service": "processor"}

class HealthResponse(BaseModel):
    status: str
    service: str

@router.get("/ready")
def ready():
    return {"status": "ready"}
