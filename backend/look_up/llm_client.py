import json
import os
import re
import time
import requests
from requests.exceptions import ConnectionError as RequestsConnectionError, SSLError

try:
  from dotenv import load_dotenv

  load_dotenv()
except ImportError:
  pass

KAGGLE_BASE_URL = (
    os.getenv(
        "KAGGLE_INFERENCE_URL",
        "https://flashbulb-antidote-curtsy.ngrok-free.dev",
    )
    .strip()
    .rstrip("/")
)

HEADERS = {
    "ngrok-skip-browser-warning": "true",
}

MAX_TRANSIENT_RETRIES = 5


class KaggleInferenceClient:

  def __init__(self, base_url: str = KAGGLE_BASE_URL, timeout: int = 120):
    self.base_url = base_url.strip().rstrip("/")
    self.timeout = timeout
    self._session = requests.Session()
    self._session.headers.update(HEADERS)

  def _reset_session(self) -> None:
    try:
      self._session.close()
    except Exception:
      pass
    self._session = requests.Session()
    self._session.headers.update(HEADERS)

  def set_base_url(self, new_url: str) -> str:
    cleaned = new_url.strip().rstrip("/")
    if not cleaned:
      raise ValueError("Kaggle URL cannot be empty")
    self.base_url = cleaned
    self._reset_session()
    return self.base_url

  def _request_with_retry(self, method: str, url: str, **kwargs) -> requests.Response:
    last_exc = None
    for attempt in range(1, MAX_TRANSIENT_RETRIES + 1):
      try:
        resp = self._session.request(method, url, **kwargs)
        resp.raise_for_status()
        return resp
      except (SSLError, RequestsConnectionError) as exc:
        last_exc = exc
        self._reset_session()
        if attempt < MAX_TRANSIENT_RETRIES:
          print(
              f"[KaggleClient] Transient {type(exc).__name__} on try #{attempt}/{MAX_TRANSIENT_RETRIES}, retrying...",
              flush=True,
          )
          time.sleep(0.3 * attempt)
          continue
        raise
    raise last_exc

  def health(self, timeout: int = 8) -> dict:
    resp = self._request_with_retry(
        "GET", f"{self.base_url}/health", timeout=timeout
    )
    return resp.json()

  def analyze_text(
      self, text: str, history: list[dict[str, str]] | None = None
  ) -> dict:
    resp = self._request_with_retry(
        "POST",
        f"{self.base_url}/normalize-and-nlu",
        json={"text": text, "history": history or []},
        timeout=self.timeout,
    )
    data = resp.json()
    raw_ticket = str(data.get("ticket_id", "")).strip()
    data["ticket_id"] = (
        raw_ticket
        if raw_ticket and raw_ticket.lower() != "unknown"
        else self._extract_ticket_id(
            data.get("intent_info", ""),
            data.get("normalized_text", text),
        )
    )
    return data

  def analyze_voice(
      self, file_path: str, history: list[dict[str, str]] | None = None
  ) -> dict:
    if not os.path.exists(file_path) or os.path.getsize(file_path) < 1000:
      return {
          "transcript": "",
          "normalized_text": "",
          "intents": ["general_inquiry"],
          "device": "unknown",
          "issue": "empty or silent audio",
          "ticket_id": None,
          "call_ended": False,
          "intent_info": "No speech detected",
          "response_urdu": "آپ کی آواز واضح نہیں آئی، براہ کرم دوبارہ بولیں۔",
          "timings": {
              "asr_sec": 0.0,
              "normalize_sec": 0.0,
              "nlp_sec": 0.0,
              "kaggle_total_sec": 0.0,
          },
      }

    with open(file_path, "rb") as f:
      audio_bytes = f.read()

    filename = os.path.basename(file_path)
    form_data = {"history": json.dumps(history or [])}

    last_exc = None
    for attempt in range(1, MAX_TRANSIENT_RETRIES + 1):
      try:
        resp = self._session.post(
            f"{self.base_url}/voice-query",
            files={"file": (filename, audio_bytes)},
            data=form_data,
            timeout=self.timeout,
        )
        resp.raise_for_status()
        data = resp.json()
        break
      except (SSLError, RequestsConnectionError) as exc:
        last_exc = exc
        self._reset_session()
        if attempt < MAX_TRANSIENT_RETRIES:
          print(
              f"[KaggleClient] Transient {type(exc).__name__} on /voice-query try #{attempt}/{MAX_TRANSIENT_RETRIES}, retrying...",
              flush=True,
          )
          time.sleep(0.3 * attempt)
          continue
        raise
    else:
      raise last_exc

    raw_ticket = str(data.get("ticket_id", "")).strip()
    data["ticket_id"] = (
        raw_ticket
        if raw_ticket and raw_ticket.lower() != "unknown"
        else self._extract_ticket_id(
            data.get("intent_info", ""),
            data.get("normalized_text", data.get("transcript", "")),
        )
    )
    return data

  @staticmethod
  def _extract_ticket_id(*texts: str) -> str | None:
    combined = " ".join(t for t in texts if t)
    match = re.search(r"(?<!\d)(\d{4})(?!\d)", combined)
    return match.group(1) if match else None
