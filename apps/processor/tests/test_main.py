from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_root():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["service"] == "processor"

def test_health():
    response = client.get("/health/")
    assert response.status_code == 200

def test_ready():
    response = client.get("/health/ready")
    assert response.status_code == 200
