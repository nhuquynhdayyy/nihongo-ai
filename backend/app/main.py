from fastapi import FastAPI
from app.api import exams

app = FastAPI(title="NihonGo AI API")

app.include_router(exams.router)

@app.get("/health")
def health_check():
    return {"status": "ok"}