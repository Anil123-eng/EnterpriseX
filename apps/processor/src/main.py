from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from src.routers import analytics, inventory, health, finance, reporting

app = FastAPI(title="EnterpriseX Processor", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/health", tags=["health"])
app.include_router(analytics.router, prefix="/analytics", tags=["analytics"])
app.include_router(inventory.router, prefix="/inventory", tags=["inventory"])
app.include_router(finance.router, prefix="/finance", tags=["finance"])
app.include_router(reporting.router, prefix="/reporting", tags=["business-reporting"])

@app.get("/")
def root():
    return {"service": "processor", "version": "1.0.0"}