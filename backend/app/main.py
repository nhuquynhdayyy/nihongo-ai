from fastapi import FastAPI
from app.api import exams, translation, reading, vocab

app = FastAPI(title="NihonGo AI API")

app.include_router(exams.router)
app.include_router(translation.router)
app.include_router(reading.router)
app.include_router(vocab.router)

@app.get("/health")
def health_check():
    return {"status": "ok"}