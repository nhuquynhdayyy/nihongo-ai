from fastapi import FastAPI
from app.api import exams, translation

app = FastAPI(title="NihonGo AI API")

app.include_router(exams.router)
app.include_router(translation.router)

@app.get("/health")
def health_check():
    return {"status": "ok"}