from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
from fastapi.staticfiles import StaticFiles
from app.api import (
    exams,
    translation,
    reading,
    grammar,
    vocab,
    admin,
    auth,
    notebook,
    study,
    ai,
    user,
    progress,
    curriculum,
    lookup,
    learning,
)
from app.api.reading_custom import router as reading_custom_router
from app.api.instant_translate import router as instant_translate_router

app = FastAPI(title="NihonGo AI API")
app.mount(
    "/static",
    StaticFiles(directory=Path(__file__).resolve().parent / "static", check_dir=False),
    name="static",
)


# @app.on_event("startup")
# def create_tables():
#     from app.models.database import Base
#     from app.core.database import engine

#     Base.metadata.create_all(bind=engine)


@app.on_event("startup")
def load_curriculum_cache():
    from app.services.curriculum import load_curriculum

    load_curriculum()
    from app.services.vocab_service import lookup_words

    lookup_words("本")


# Cấu hình CORS cho Frontend Vite (5173) và Nginx (80)
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost",
    "http://127.0.0.1",
    "http://localhost",
    "http://localhost:5173",
    "http://nihongo-ai.eastasia.cloudapp.azure.com",
    "https://nihongo-ai.eastasia.cloudapp.azure.com",
    "*",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Khai báo các router (kiểm tra lại nếu trong file router con chưa có tiền tố /api)
app.include_router(exams.router)
app.include_router(translation.router)
app.include_router(reading.router)
app.include_router(vocab.router)
app.include_router(grammar.router)
app.include_router(admin.router)
app.include_router(auth.router)
app.include_router(notebook.router)
app.include_router(study.router)
app.include_router(ai.router)
app.include_router(user.router)
app.include_router(progress.router)
app.include_router(curriculum.router)
app.include_router(lookup.router)
app.include_router(learning.router)
app.include_router(reading_custom_router, prefix="/api")
app.include_router(instant_translate_router)


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.get("/api/health")
def health_check_api():
    return {"status": "ok"}
