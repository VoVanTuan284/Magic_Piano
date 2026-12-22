"""Modular AI pipelines for PianoAI Studio Serverless GPU Worker.

Plug in real model weights inside each stage when deploying to Modal or RunPod GPU:
- OMR: OpenCV preprocessing -> Audiveris (scan/PDF) or oemer (phone photo) -> MusicXML
- AMT: Demucs vocal separation -> ByteDance Piano Transcription / Basic Pitch ->
       librosa/madmom beat tracking -> music21 quantization & hand separation -> MusicXML
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, Optional


ProgressCallback = Callable[[str], None]


@dataclass
class PipelineOutput:
    ok: bool
    musicxml: Optional[str] = None
    error: Optional[str] = None


def run_omr_pipeline(
    object_key: str,
    on_progress: ProgressCallback,
) -> PipelineOutput:
    """Stub pipeline for Optical Music Recognition (Image/PDF -> MusicXML)."""
    on_progress("Đang tiền xử lý ảnh (cắt viền, khử nghiêng, tăng tương phản)...")
    # TODO: Download `object_key` from Cloudflare R2 via presigned URL
    # TODO: Preprocess with OpenCV
    # TODO: Run Audiveris (scan/PDF) or oemer (phone camera)
    # TODO: Attach per-note confidence metadata
    return PipelineOutput(
        ok=False,
        error=(
            f"OMR model (Audiveris/oemer) chưa được nạp cho file '{object_key}'. "
            "Hãy bật image GPU đầy đủ khi triển khai lên Modal/RunPod."
        ),
    )


def run_amt_pipeline(
    object_key: str,
    on_progress: ProgressCallback,
) -> PipelineOutput:
    """Stub pipeline for Audio-to-Score (Audio -> Demucs -> AMT -> MusicXML)."""
    on_progress("Đang tách giọng hát và nhạc cụ (Demucs)...")
    # TODO: Download `object_key` from Cloudflare R2 via presigned URL
    # TODO: Run Demucs stem separation when audio has vocals
    on_progress("Đang nhận diện cao độ và trường độ nốt (ByteDance / Basic Pitch)...")
    # TODO: Run ByteDance Piano Transcription (solo piano) or Basic Pitch (multi-instrument)
    on_progress("Đang chuẩn hóa nhịp phách và tách hai tay (librosa + music21)...")
    # TODO: Quantize & export Grand Staff MusicXML
    return PipelineOutput(
      ok=False,
      error=(
          f"AMT model (Demucs + ByteDance Transcription) chưa được nạp cho '{object_key}'. "
          "Hãy bật image GPU đầy đủ khi triển khai lên Modal/RunPod."
      ),
    )
