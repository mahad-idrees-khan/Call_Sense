import asyncio
import base64
from collections import OrderedDict
import re
import time
import edge_tts
import requests

DEFAULT_URDU_VOICE = "ur-PK-UzmaNeural"
DEFAULT_URDU_RATE = "+0%"
MAX_CACHE_ITEMS = 128

_TTS_CACHE: OrderedDict[tuple[str, str, str], str] = OrderedDict()
_CLEAN_TTS_RE = re.compile(r"[*_#`~<>]+")
_WS_RE = re.compile(r"\s+")


def _sanitize_tts_text(text: str) -> str:
    cleaned = _CLEAN_TTS_RE.sub("", text or "")
    cleaned = _WS_RE.sub(" ", cleaned).strip()
    return cleaned


def _cache_get(key: tuple[str, str, str]) -> str | None:
    val = _TTS_CACHE.get(key)
    if val is not None:
        _TTS_CACHE.move_to_end(key)
    return val


def _cache_put(key: tuple[str, str, str], value: str) -> None:
    _TTS_CACHE[key] = value
    _TTS_CACHE.move_to_end(key)
    if len(_TTS_CACHE) > MAX_CACHE_ITEMS:
        _TTS_CACHE.popitem(last=False)


async def _stream_edge_mp3(text: str, voice: str, rate: str) -> bytes | None:
    communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate)
    audio_buffer = bytearray()

    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_buffer.extend(chunk["data"])

    return bytes(audio_buffer) if audio_buffer else None


def _chunk_text_for_google(text: str, max_len: int = 180) -> list[str]:
    if len(text) <= max_len:
        return [text]
    words = text.split(" ")
    chunks: list[str] = []
    cur = ""
    for w in words:
        candidate = f"{cur} {w}".strip() if cur else w
        if len(candidate) <= max_len:
            cur = candidate
        else:
            if cur:
                chunks.append(cur)
            cur = w[:max_len]
    if cur:
        chunks.append(cur)
    return chunks


def _fetch_google_urdu_mp3_sync(text: str) -> bytes | None:
    audio_buffer = bytearray()
    headers = {"User-Agent": "Mozilla/5.0"}
    for chunk in _chunk_text_for_google(text):
        resp = requests.get(
            "https://translate.google.com/translate_tts",
            params={"ie": "UTF-8", "tl": "ur", "client": "tw-ob", "q": chunk},
            headers=headers,
            timeout=7,
        )
        resp.raise_for_status()
        if resp.content:
            audio_buffer.extend(resp.content)
    return bytes(audio_buffer) if audio_buffer else None


async def synthesize_urdu_speech_base64(
    text: str,
    voice: str = DEFAULT_URDU_VOICE,
    rate: str = DEFAULT_URDU_RATE,
) -> str | None:
    """Convert Urdu text into Base64 MP3 with retry + automatic fallback."""
    cleaned = _sanitize_tts_text(text)
    if not cleaned:
        return None

    cache_key = (cleaned, voice, rate)
    cached = _cache_get(cache_key)
    if cached is not None:
        print("[TTS] Cache hit (0.000s)", flush=True)
        return cached

    t0 = time.perf_counter()

    # Primary: Always use ur-PK-UzmaNeural with generous timeouts & retries
    edge_attempts = [
        (voice, rate, 12.0),
        (voice, "+0%", 14.0),
        (voice, "+0%", 14.0),
    ]

    for idx, (try_voice, try_rate, timeout_sec) in enumerate(edge_attempts, start=1):
        try:
            mp3_bytes = await asyncio.wait_for(
                _stream_edge_mp3(cleaned, voice=try_voice, rate=try_rate),
                timeout=timeout_sec,
            )
            if mp3_bytes:
                elapsed = round(time.perf_counter() - t0, 3)
                print(
                    f"[Edge-TTS] Synthesized {try_voice} ({try_rate}) on try #{idx} in {elapsed}s",
                    flush=True,
                )
                encoded = base64.b64encode(mp3_bytes).decode("ascii")
                _cache_put(cache_key, encoded)
                return encoded
        except asyncio.TimeoutError:
            print(
                f"[Edge-TTS] Try #{idx} ({try_voice}) timed out after {timeout_sec}s",
                flush=True,
            )
        except Exception as exc:
            print(
                f"[Edge-TTS] Try #{idx} ({try_voice}) failed: {type(exc).__name__}: {exc}",
                flush=True,
            )
        await asyncio.sleep(0.2)

    # Tier 3: Guaranteed Google Urdu MP3 fallback so calls never go silent
    try:
        mp3_bytes = await asyncio.to_thread(_fetch_google_urdu_mp3_sync, cleaned)
        if mp3_bytes:
            elapsed = round(time.perf_counter() - t0, 3)
            print(f"[Fallback-TTS] Synthesized Urdu MP3 in {elapsed}s", flush=True)
            encoded = base64.b64encode(mp3_bytes).decode("ascii")
            _cache_put(cache_key, encoded)
            return encoded
    except Exception as exc:
        print(
            f"[Fallback-TTS] Synthesis error: {type(exc).__name__}: {exc}",
            flush=True,
        )

    return None


CALL_GREETING_URDU = (
    "السلام علیکم! میں کال سینس اے آئی موبائل ریپیرنگ سپورٹ سے بات کر رہی ہوں۔ "
    "بتائیے آپ کے موبائل کے حوالے سے کیا مدد کر سکتی ہوں؟"
)
CALL_GOODBYE_URDU = "جی بہت شکریہ کال کرنے کا، اپنا خیال رکھیے گا۔ اللہ حافظ!"


async def warmup_tts() -> None:
    """Calibrate Edge-TTS session and cache common prompts at server startup."""
    await asyncio.gather(
        synthesize_urdu_speech_base64(
            "آپ کی آواز واضح نہیں آئی، براہ کرم دوبارہ بولیں۔"
        ),
        synthesize_urdu_speech_base64(CALL_GREETING_URDU),
        synthesize_urdu_speech_base64(CALL_GOODBYE_URDU),
        return_exceptions=True,
    )


async def close_tts_connector() -> None:
    pass
