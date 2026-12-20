import json
import os
import shutil
import tempfile
import time
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from look_up.llm_client import KaggleInferenceClient
from TTS.tts_service import (
    CALL_GOODBYE_URDU,
    CALL_GREETING_URDU,
    synthesize_urdu_speech_base64,
)

router = APIRouter(prefix="/api/voice", tags=["Voice"])
kaggle_client = KaggleInferenceClient()


class KaggleConfigPayload(BaseModel):
    kaggle_url: str


@router.get("/health")
async def voice_health():
    try:
        kaggle_resp = await run_in_threadpool(kaggle_client.health, 5)
        return {
            "backend": "ok",
            "kaggle_url": kaggle_client.base_url,
            "kaggle_online": True,
            "kaggle_status": kaggle_resp,
        }
    except Exception as exc:
        return {
            "backend": "ok",
            "kaggle_url": kaggle_client.base_url,
            "kaggle_online": False,
            "kaggle_error": str(exc),
        }


@router.post("/config")
async def update_kaggle_config(payload: KaggleConfigPayload):
    try:
        updated_url = kaggle_client.set_base_url(payload.kaggle_url)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    try:
        kaggle_resp = await run_in_threadpool(kaggle_client.health, 5)
        return {
            "kaggle_url": updated_url,
            "kaggle_online": True,
            "kaggle_status": kaggle_resp,
        }
    except Exception as exc:
        return {
            "kaggle_url": updated_url,
            "kaggle_online": False,
            "kaggle_error": str(exc),
        }


@router.get("/greeting")
async def call_greeting():
    t0 = time.perf_counter()
    audio_base64 = await synthesize_urdu_speech_base64(CALL_GREETING_URDU)
    return {
        "text": CALL_GREETING_URDU,
        "audio_base64": audio_base64,
        "audio_mime": "audio/mpeg",
        "tts_sec": round(time.perf_counter() - t0, 3),
    }


@router.get("/goodbye")
async def call_goodbye():
    t0 = time.perf_counter()
    audio_base64 = await synthesize_urdu_speech_base64(CALL_GOODBYE_URDU)
    return {
        "text": CALL_GOODBYE_URDU,
        "audio_base64": audio_base64,
        "audio_mime": "audio/mpeg",
        "tts_sec": round(time.perf_counter() - t0, 3),
    }


def _attach_timings(
    result: dict, started_at: float, tts_sec: float = 0.0
) -> dict:
    backend_total_sec = round(time.perf_counter() - started_at, 3)
    timings = dict(result.get("timings") or {})
    kaggle_total_sec = float(timings.get("kaggle_total_sec", 0.0))
    network_overhead_sec = round(
        max(0.0, backend_total_sec - kaggle_total_sec - tts_sec), 3
    )
    result["timings"] = {
        **timings,
        "tts_sec": tts_sec,
        "backend_total_sec": backend_total_sec,
        "network_overhead_sec": network_overhead_sec,
    }
    return result


async def _attach_urdu_tts(result: dict) -> tuple[dict, float]:
    t_tts = time.perf_counter()
    audio_base64 = await synthesize_urdu_speech_base64(
        result.get("response_urdu", "")
    )
    tts_sec = round(time.perf_counter() - t_tts, 3)
    result["audio_base64"] = audio_base64
    result["audio_mime"] = "audio/mpeg"
    return result, tts_sec


@router.post("/query")
async def voice_query(
    file: UploadFile = File(...),
    history: str = Form("[]"),
):
    t0 = time.perf_counter()
    suffix = os.path.splitext(file.filename or "voice_query.webm")[1] or ".webm"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    try:
        parsed_history = json.loads(history) if history else []
        if not isinstance(parsed_history, list):
            parsed_history = []
    except json.JSONDecodeError:
        parsed_history = []

    try:
        result = await run_in_threadpool(
            kaggle_client.analyze_voice, tmp_path, history=parsed_history
        )
        is_empty = not (result.get("transcript") or "").strip()
        result["empty_audio"] = is_empty
        if is_empty:
            result["audio_base64"] = None
            result["audio_mime"] = "audio/mpeg"
            return _attach_timings(result, t0, tts_sec=0.0)

        result, tts_sec = await _attach_urdu_tts(result)
        return _attach_timings(result, t0, tts_sec=tts_sec)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Kaggle server error: {exc}")
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)