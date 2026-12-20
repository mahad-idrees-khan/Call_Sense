import asyncio
import sys
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes import voice
from TTS.tts_service import close_tts_connector, warmup_tts

if sys.platform == "win32":
    try:
        if sys.stdout and hasattr(sys.stdout, "reconfigure"):
            sys.stdout.reconfigure(encoding="utf-8")
        if sys.stderr and hasattr(sys.stderr, "reconfigure"):
            sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Warm up TTS in the background so cloud hosts (Render / HF Spaces) bind the port immediately
    warmup_task = asyncio.create_task(warmup_tts())
    yield
    if not warmup_task.done():
        warmup_task.cancel()
    await close_tts_connector()


app = FastAPI(title="CallSense AI Backend", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(voice.router)


@app.get("/")
def root():
    return {"status": "CallSense AI backend running"}