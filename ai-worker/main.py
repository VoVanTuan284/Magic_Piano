"""FastAPI Serverless GPU Worker entrypoint for PianoAI Studio (Phase 4).

Sends HMAC-SHA256 signed webhook callbacks to Next.js `/api/ai/webhook`
matching the header `x-pianoai-signature` verified in `src/lib/aiWebhook.ts`.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
from typing import Literal, Optional

import httpx
from fastapi import BackgroundTasks, FastAPI
from pydantic import BaseModel

from pipelines import run_amt_pipeline, run_omr_pipeline

app = FastAPI(title="PianoAI Studio AI Worker", version="0.1.0")

WEBHOOK_SECRET = os.getenv("MODAL_WEBHOOK_SECRET", "")
SIGNATURE_HEADER = "x-pianoai-signature"


class JobRequest(BaseModel):
    job_id: str
    kind: Literal["omr", "amt"]
    object_key: Optional[str] = None
    filename: Optional[str] = None
    webhook_url: Optional[str] = None


def sign_payload(raw_body: str, secret: str) -> str:
    return hmac.new(
        secret.encode("utf-8"),
        raw_body.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def post_webhook(webhook_url: Optional[str], payload: dict) -> None:
    if not webhook_url or not WEBHOOK_SECRET:
        return
    raw_body = json.dumps(payload, ensure_ascii=False)
    sig = sign_payload(raw_body, WEBHOOK_SECRET)
    try:
        httpx.post(
            webhook_url,
            content=raw_body.encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                SIGNATURE_HEADER: sig,
            },
            timeout=15.0,
        )
    except Exception:
        # Production deployments should retry with exponential backoff
        pass


def execute_job(req: JobRequest) -> None:
    def on_progress(msg: str) -> None:
        post_webhook(
            req.webhook_url,
            {
                "jobId": req.job_id,
                "kind": req.kind,
                "status": "processing",
                "progressMessage": msg,
            },
        )

    object_key = req.object_key or req.filename or "unknown"
    output = (
        run_omr_pipeline(object_key, on_progress)
        if req.kind == "omr"
        else run_amt_pipeline(object_key, on_progress)
    )

    if output.ok and output.musicxml:
        post_webhook(
            req.webhook_url,
            {
                "jobId": req.job_id,
                "kind": req.kind,
                "status": "completed",
                "progressMessage": "Hoàn tất chuyển đổi bản nhạc.",
                "resultMusicXml": output.musicxml,
            },
        )
    else:
        post_webhook(
            req.webhook_url,
            {
                "jobId": req.job_id,
                "kind": req.kind,
                "status": "failed",
                "progressMessage": output.error or "Không thể xử lý file đầu vào.",
                "error": output.error,
            },
        )


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "service": "pianoai-ai-worker",
        "webhookConfigured": bool(WEBHOOK_SECRET),
    }


@app.post("/process/omr", status_code=202)
def process_omr(req: JobRequest, background_tasks: BackgroundTasks) -> dict:
    background_tasks.add_task(execute_job, req)
    return {"accepted": True, "job_id": req.job_id, "kind": "omr"}


@app.post("/process/amt", status_code=202)
def process_amt(req: JobRequest, background_tasks: BackgroundTasks) -> dict:
    background_tasks.add_task(execute_job, req)
    return {"accepted": True, "job_id": req.job_id, "kind": "amt"}
