# PianoAI Studio — Python Serverless GPU Worker (`ai-worker/`)

Dịch vụ **FastAPI** xử lý bất đồng bộ cho **Giai đoạn 4** của `Magic_Piano`:
- **OMR (`/process/omr`):** OpenCV tiền xử lý → `Audiveris` (ảnh scan/PDF rõ nét) hoặc `oemer` (ảnh chụp điện thoại) → MusicXML.
- **AMT (`/process/amt`):** `Demucs` (tách giọng hát) → `ByteDance Piano Transcription` / `Basic Pitch` → `librosa`/`madmom` + `music21` → MusicXML.

## Chạy cục bộ (dev)
```bash
cd ai-worker
pip install -r requirements.txt
export MODAL_WEBHOOK_SECRET="dev-secret"
uvicorn main:app --reload --port 8000
```

## Triển khai Serverless GPU (Modal / RunPod)
1. Bỏ comment các thư viện nặng trong `requirements.txt` (hoặc dùng GPU base image có PyTorch/CUDA).
2. Cài đặt biến môi trường `MODAL_WEBHOOK_SECRET` khớp với Vercel.
3. Gắn endpoint public vào Vercel Environment Variables:
   - `AI_PROVIDER=modal`
   - `MODAL_OMR_ENDPOINT_URL=https://<worker>/process/omr`
   - `MODAL_AMT_ENDPOINT_URL=https://<worker>/process/amt`
4. Mọi callback về `POST /api/ai/webhook` đều được ký **HMAC-SHA256** qua header `x-pianoai-signature`.
