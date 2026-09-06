from fastapi import FastAPI
from app.api import exams, translation, reading

app = FastAPI(title="NihonGo AI API")

app.include_router(exams.router)
app.include_router(translation.router)
app.include_router(reading.router)

@app.get("/health")
def health_check():
    return {"status": "ok"}

@app.get("/api/health")
def health_check():
    return {"status": "ok"}