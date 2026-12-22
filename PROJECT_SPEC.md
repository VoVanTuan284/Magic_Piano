# PianoAI Studio — Tài Liệu Thiết Kế & Kế Hoạch Triển Khai Dự Án

> **Tên sản phẩm:** PianoAI Studio  
> **Repository:** `Magic_Piano`

---

## 1. Tổng quan dự án
**PianoAI Studio** là một nền tảng Web App hỗ trợ học và luyện tập piano toàn diện, kết hợp giữa **Xử lý ảnh (OMR)**, **Xử lý âm thanh (Audio AI)**, **Phân tích nhạc lý thông minh** và **Trực quan hóa tương tác (Waterfall / Synthesia View)**.

### Mục tiêu cốt lõi
- **Trước mắt (Giai đoạn 1–2 — MVP):** Triển khai quy mô nhỏ trên **Vercel** để người dùng truy cập trải nghiệm nhanh với chi phí hạ tầng tối thiểu, tập trung hoàn thiện trải nghiệm luyện tập và các thuật toán chạy trực tiếp trên trình duyệt (Client-side).
- **Dài hạn (Giai đoạn 3–4 — Thương mại hóa):** Kiến trúc được thiết kế tách biệt (**Service Adapter Pattern**) để dễ dàng gắn tên miền riêng, kết nối cơ sở dữ liệu, hệ thống tài khoản và cắm thêm máy chủ AI chuyên dụng (Python/GPU) khi lượng người dùng tăng lên mà **không phải viết lại phần giao diện**.

---

## 2. Các tính năng chính của sản phẩm

### 2.1. Nhóm 5 tính năng chính (phân rõ phạm vi MVP vs Phase sau)

1. **Chuyển file sheet nhạc thành dạng chơi mẫu (Waterfall / Synthesia View)** — `[Giai đoạn 1 — MVP]`
   - Hiển thị nốt rơi trực quan 60fps trên giao diện bàn phím piano (Canvas 2D).
   - Phân màu rõ ràng giữa **tay trái (xanh lá)** và **tay phải (xanh dương)** kèm hiệu ứng hạt/tia lửa khi nốt chạm phím.
   - Phát âm thanh piano chân thực bằng SoundFont (`smplr`).
   - Hỗ trợ nhập file `MIDI` (`.mid`, `.midi`) và `MusicXML` (`.xml`, `.musicxml`, `.mxl`).

2. **Đơn giản hóa sheet nhạc phức tạp (Piano Reduction / Score Simplification)** — `[Giai đoạn 2 — Client-side]`
   - Giữ lại giai điệu chính trong khi lược bỏ bớt các nốt đệm phức tạp, hợp âm vươn quãng quá rộng hoặc đoạn rải quá nhanh.
   - Cung cấp 3 cấp độ:
     - **Dễ (Beginner):** Tay phải giữ giai điệu chính (1–2 nốt); tay trái đánh nốt bass hoặc hợp âm nguyên khối (block chord) đầu ô nhịp. Có **tùy chọn bật/tắt** tự động dịch tông (Transpose) về Đô trưởng (`C`) / La thứ (`Am`).
     - **Trung bình (Intermediate):** Tay phải giữ giai điệu + nốt hòa âm chính; tay trái giản lược các đoạn rải móc kép thành phách mạnh (phách 1, 3).
     - **Nâng cao (Original):** Giữ nguyên bản gốc, chỉ lọc bỏ nốt vượt quá tầm với tay đã cấu hình.

3. **Gợi ý ngón tay tự động (Automatic Fingering Suggestion)** — `[Giai đoạn 2 — Client-side]`
   - Phân tích bản nhạc để đề xuất số ngón tay (1–5) hợp lý, dễ đánh và đảm bảo tư thế tay tự nhiên (legato).
   - Cá nhân hóa theo **độ mở bàn tay** của người dùng (ví dụ: quãng 8, quãng 9).

4. **Phân tích âm thanh / bài hát → Sheet nhạc (Audio-to-Score / AMT)** — `[Giai đoạn 2: Beta Client | Giai đoạn 4: GPU Server]`
   - **MVP (Beta / Desktop-only):** Tích hợp thử nghiệm **`Basic Pitch` (TF.js)** chạy trực tiếp trên trình duyệt cho các đoạn độc tấu ngắn trên máy tính cấu hình khá, kèm cảnh báo rõ giới hạn độ dài (khuyến nghị ≤ 60 giây) và hiệu năng trên thiết bị yếu/di động.
   - **Giai đoạn 4 (Server GPU):** Hỗ trợ đầy đủ cả bản độc tấu phức tạp và bài hát có lời hát của ca sĩ (tách vocal → transcription → quantization → tách hai tay → xuất `PianoScore`/`MusicXML`).

5. **Đọc ảnh chụp sheet nhạc → File sheet chuẩn (OMR - Optical Music Recognition)** — `[Giai đoạn 2: Khung Upload | Giai đoạn 4: GPU Server]`
   - Nhận đầu vào là ảnh chụp sheet nhạc giấy hoặc file PDF/scan.
   - Tiền xử lý ảnh (cắt viền, làm thẳng góc nghiêng, tăng tương phản, khử bóng đổ).
   - Chuyển đổi thành `PianoScore` / `MusicXML` kèm tô sáng các nốt có độ tin cậy thấp (`confidence`) để người dùng dễ kiểm tra và sửa lại.

### 2.2. Công cụ luyện tập & Chỉnh sửa bản nhạc bằng kéo thả
- **Chỉnh sửa bản nhạc bằng kéo thả (Drag-and-Drop Editor):** Cho phép người dùng trực tiếp kéo thả để điều chỉnh lại các thành phần trên bản nhạc nếu AI hoặc parser chưa đúng ý:
  - **Trên Piano Roll (Canvas) — `[Giai đoạn 2]`:** Kéo thả nốt theo chiều dọc để đổi **cao độ**, theo chiều ngang để đổi **vị trí thời gian**, kéo hai cạnh nốt để đổi **trường độ**, chọn nhiều nốt (multi-select), gán tay trái/phải, gắn **snap-to-grid** theo lưới phách (1/4, 1/8, 1/16...) và hỗ trợ **Undo/Redo**.
  - **Lớp tương tác phủ trên Sheet nhạc (Interactive Overlay trên OSMD) — `[Giai đoạn 2–3]`:** Do `OSMD` là bộ render chỉ đọc (read-only), các thành phần chú thích được đặt trên lớp overlay SVG để người dùng kéo thả trực tiếp ngay trên bản nhạc: **số ngón tay (1–5)**, **ký hiệu hợp âm**, **vạch pedal**, và **đường phân tay trái/phải** (hoặc kéo đổi vị trí giữa 2 khuông).
  - **Kéo thả trực tiếp nốt trên khuông nhạc — `[Giai đoạn 4 — Nâng cao]`:** Chế độ chỉnh sửa trực quan trên khuông nhạc (dựa trên custom SVG overlay ánh xạ tọa độ `PianoScore` hoặc engine `VexFlow`), kèm cảnh báo tự động khi tổng trường độ trong ô nhịp bị thừa/thiếu.
  - Mọi thao tác kéo thả đều ghi trực tiếp vào `PianoScore` (Single Source of Truth) và tự động đồng bộ lại Waterfall, âm thanh phát thử và bản xem sheet nhạc.
- **Chế độ "Chờ phím" (Wait Mode):** Kết nối đàn piano điện qua **Web MIDI API** (USB/Bluetooth); nốt rơi sẽ dừng chờ cho đến khi người dùng bấm đúng nốt trên đàn thật.
  - *Tương thích trình duyệt:* Web MIDI API yêu cầu **HTTPS** và không được hỗ trợ mặc định trên Safari (macOS/iOS) hoặc phần lớn trình duyệt di động → bắt buộc có **fallback** bằng bàn phím máy tính và phím ảo trên màn hình.
- **Công cụ luyện tập linh hoạt:**
  - Tách riêng tay trái/phải (máy đánh mẫu một tay, người dùng tập tay còn lại).
  - Chỉnh tốc độ (**0.25x – 1.5x**): với playback MIDI/SoundFont thì mặc nhiên không méo tiếng; chỉ khi phát kèm **audio gốc (MP3/WAV)** ở giai đoạn sau mới cần time-stretching để giữ nguyên cao độ.
  - Lặp đoạn **A–B Loop** theo ô nhịp hoặc mốc thời gian.
  - **Metronome**, **đếm ngược (Count-in 4 phách)** trước khi phát, và phím tắt cơ bản (`Space` phát/dừng, mũi tên tua nhanh).
- **So sánh Trước/Sau:** Nghe thử trực tiếp bản gốc và bản đã đơn giản hóa cạnh nhau.
- **Hiển thị hợp âm & Pedal:** Hiển thị ký hiệu hợp âm (`C`, `Am`, `F`, `G`...) phía trên và vạch pedal phía dưới sheet nhạc.

---

## 3. Kiến trúc hệ thống & Công nghệ sử dụng

### 3.1. Định dạng dữ liệu trung tâm (`PianoScore` — Single Source of Truth)
**`PianoScore`** (JSON nội bộ có phiên bản) là **nguồn sự thật duy nhất** trong ứng dụng. Mọi thao tác chỉnh sửa trên Piano Roll, đơn giản hóa, gợi ý ngón tay và đồng bộ Waterfall đều đọc/ghi trên `PianoScore`, sau đó mới render ra **MusicXML** (cho OSMD) hoặc **MIDI** (khi xuất file).

Mọi nốt nhạc sử dụng **hai hệ thời gian song song**:
- **Thời gian nhạc lý (`startTick`, `durationTick`, `measureIndex`):** Dùng cho hiển thị sheet, quantization, lặp ô nhịp A–B và thuật toán đơn giản hóa.
- **Thời gian thực (`startTime`, `duration` theo giây):** Được suy ra từ `tempoMap` để phục vụ bộ phát Waterfall 60fps và đồng bộ audio.

Cấu trúc tóm tắt của `PianoScore`:
- **Metadata & cấu trúc nhạc:** `schemaVersion`, `ppq` (ticks per quarter note), `tempoMap[]` (`tick`, `bpm`), `timeSignatures[]` (`measure`, `numerator`, `denominator`), `keySignatures[]` (`measure`, `fifths`, `mode`).
- **Danh sách nốt (`notes[]`):** `id`, `pitch` (MIDI 0–127), `startTick`, `durationTick`, `startTime`, `duration`, `measureIndex`, `voice`, `velocity`, `hand` (`left | right`), `finger?` (`1 | 2 | 3 | 4 | 5`), `tie?` (`start | stop | continue`), `tuplet?`, `confidence?` (0–1, cho nốt từ AI).
- **Thông tin bổ trợ:** `chords[]` (`tick`, `symbol`), `pedals[]` (`startTick`, `endTick`, `type`).

> **Lưu ý chuyển đổi:** `MIDI → PianoScore` không chỉ đọc byte MIDI mà phải đi qua bước **Hand Separation** (tách tay trái/phải, không chỉ cắt cứng ở Middle C) và **Quantization** (làm tròn về lưới nhịp/ô nhịp) khi xuất sang `MusicXML`.

```text
[File MIDI / MusicXML] ─────────────────────┐
[Ảnh sheet nhạc] ──► (Module OMR) ──────────┼──► [PianoScore (Single Source of Truth)]
[File audio/nhạc] ──► (Module Audio AI) ────┘                   │
                                ┌───────────────────────────────┼───────────────────────────────┐
                                ▼                               ▼                               ▼
                 (Đơn giản hóa - Reduction)          (Gợi ý ngón - Fingering)       (Piano Roll Edit + OSMD View)
                                │                               │                               │
                                └───────────────────────────────┼───────────────────────────────┘
                                                                ▼
                                                [Trình phát Waterfall / Luyện tập]
```

### 3.2. Tech Stack theo từng giai đoạn (đồng bộ với mục 7)

| Thành phần | Giai đoạn 1–2: Vercel MVP & Client AI | Giai đoạn 3–4: Thương mại hóa & AI Server |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router) + React + TypeScript + Tailwind CSS | Giữ nguyên (gắn tên miền riêng, tối ưu SEO) |
| **State & Clock 60fps** | Zustand / external store + `ref` cho playhead (tránh re-render React mỗi frame) | Giữ nguyên |
| **Đồ họa Waterfall & Piano Roll** | **HTML5 Canvas 2D** | Giữ nguyên (chỉ nâng lên `PixiJS`/WebGL nếu thật sự cần hiệu ứng nặng) |
| **Hiển thị Sheet & Kéo thả** | **`OSMD`** (render read-only) + **Canvas Piano Roll** & **SVG Overlay** kéo thả chú thích | Giữ nguyên; bổ sung kéo thả nốt trực tiếp trên khuông (`VexFlow` / custom SVG overlay) |
| **Âm thanh & MIDI** | **`smplr`** + SoundFont Piano + Web MIDI API (kèm fallback phím ảo/bàn phím) | Giữ nguyên |
| **Backend & Điều phối AI** | Next.js API Routes (proxy/mock nhẹ) | Node.js API / Next.js API + **Async API của Modal/RunPod + Webhook callback** |
| **Xử lý nhạc lý & Đơn giản hóa** | TypeScript trên trình duyệt (Skyline + Chord Recognition + Viterbi) | Bổ sung service Python (`music21`) khi xử lý nặng từ server |
| **AI Worker (OMR & Audio)** | Mock OMR + **`Basic Pitch` (TF.js) beta/desktop-only** cho audio ngắn | Python (FastAPI) trên **Serverless GPU** (`Modal` / `RunPod`): `Demucs`, `ByteDance Piano Transcription`, `oemer`/`Audiveris` |
| **Lưu trữ & Database** | `IndexedDB` / `localStorage` trên trình duyệt | **PostgreSQL** (Supabase/Neon) + **Cloudflare R2 / AWS S3** |

---

## 4. Cấu trúc thư mục chuẩn (`Magic_Piano/`)

```text
Magic_Piano/
├── src/
│   ├── app/                      # Next.js App Router (Pages & API Routes)
│   │   ├── (marketing)/          # Trang chủ giới thiệu, SEO
│   │   ├── studio/               # Khu vực luyện tập chính (OSMD + Waterfall + Piano Roll)
│   │   └── api/                  # API Routes (Webhook nhận kết quả AI, proxy backend)
│   │
│   ├── features/                 # Chia theo module độc lập
│   │   ├── waterfall-player/     # Canvas 2D nốt rơi, hiệu ứng tia lửa, smplr, Web MIDI, Metronome
│   │   ├── sheet-viewer/         # OSMD (read-only), đồng bộ playhead + SVG overlay kéo thả chú thích
│   │   ├── piano-roll-editor/    # Piano Roll (Canvas) kéo thả nốt, trường độ, snap-to-grid, Undo/Redo
│   │   ├── simplifier/           # Thuật toán đơn giản hóa (Dễ / Trung bình / Gốc)
│   │   ├── fingering/            # Thuật toán gợi ý ngón tay (Viterbi / DP)
│   │   ├── chord-recognition/    # Nhận diện hợp âm theo ô nhịp/phách
│   │   └── importers/            # Upload MIDI/MusicXML, Audio (Basic Pitch beta), Ảnh (OMR)
│   │
│   ├── services/                 # LỚP TRỪU TƯỢNG (Service Adapter Pattern)
│   │   ├── musicParser.ts        # MIDI/MusicXML <-> PianoScore (kèm Quantization & Hand Separation)
│   │   ├── storageService.ts     # MVP: IndexedDB  -->  Scale: Cloudflare R2 / S3
│   │   └── aiJobService.ts       # MVP: Mock / Basic Pitch (TF.js) -->  Scale: Modal/RunPod Async API
│   │
│   ├── stores/                   # State quản lý bản nhạc, Undo/Redo & playback clock (ngoài React state)
│   ├── hooks/                    # Custom hooks dùng chung (phím tắt, Web MIDI, AudioContext)
│   ├── lib/                      # Tiện ích thuần (music math, tick <-> time, SHA-256, validation)
│   └── types/
│       └── music.ts              # Định nghĩa kiểu dữ liệu chuẩn PianoScore
│
└── tests/                        # Unit test cho musicParser, simplifier, fingering, chord-recognition
```

> **Nguyên tắc thiết kế:**
> 1. Giao diện React trong `src/features/` tuyệt đối không gọi trực tiếp đến hạ tầng lưu trữ hay GPU bên ngoài, mà luôn đi qua `src/services/`.
> 2. Vòng lặp `requestAnimationFrame` 60fps của Waterfall và đồng bộ playhead **không được cập nhật qua React `useState` mỗi frame**; phải đọc trực tiếp từ `ref` hoặc external store trong `src/stores/`.

---

## 5. Giải pháp kỹ thuật cho từng module AI & Nhạc lý

1. **Tách tay & Chuẩn hóa (Hand Separation & Quantization):**
   - Dùng thuật toán phân tách dựa trên cao độ tương đối theo dòng thời gian, khoảng cách giữa các nốt đồng thời và tính liên tục của giai điệu (thay vì chỉ cắt cứng ở nốt C4).
   - Quantization đưa nốt về lưới phách/ô nhịp gần nhất trước khi dựng `MusicXML` cho OSMD.
2. **Nhận diện hợp âm (Chord Recognition):**
   - Giai đoạn 1–2 (Client): Phân tích phân bố lớp cao độ (*pitch-class profile / template matching*) theo từng ô nhịp hoặc nửa ô nhịp để gắn nhãn hợp âm (`C`, `Am`, `F`, `G`, `G7`...).
   - Giai đoạn 4 (Server): Có thể nâng cấp hoặc đối chiếu bằng `music21`.
3. **Đơn giản hóa bản nhạc (Piano Reduction):**
   - Bước 1: Áp dụng thuật toán *Skyline* bảo vệ giai điệu chính (nốt cao nhất mỗi phách hoặc nổi bật nhất).
   - Bước 2: Dùng kết quả nhận diện hợp âm để gộp các nốt rải nhanh thành nốt tròn trịa hơn (block chord / bass), lọc bỏ nốt vượt quá độ mở tay tối đa.
   - Bước 3: Tính điểm độ khó (*Playability Score*) theo mật độ nốt/giây (NPS) và khoảng nhảy giữa các nốt.
   - Bước 4: Hỗ trợ tùy chọn bật/tắt dịch tông (Transpose) về `C`/`Am` ở chế độ Dễ.
4. **Gợi ý ngón tay (Automatic Fingering):**
   - Giai đoạn 2: Thuật toán **Quy hoạch động (Dynamic Programming / Viterbi)** gán chi phí dựa trên khoảng cách phím vật lý, tránh dùng ngón 1/5 trên phím đen khi chạy nhanh và tuân theo độ mở tay cá nhân hóa.
   - Giai đoạn 4+: Nâng cấp mô hình học máy huấn luyện trên tập dữ liệu *PIG (Piano Fingering Dataset)*.
5. **Quét ảnh (OMR):**
   - Tiền xử lý: `OpenCV` (cắt viền, khử nghiêng, tăng tương phản).
   - Nhận diện: `Audiveris` (ảnh scan/rõ nét) hoặc `oemer` (ảnh chụp điện thoại, Deep Learning).
6. **Audio → Sheet (AMT):**
   - **MVP (Beta/Desktop-only):** `Spotify Basic Pitch` chạy bằng `TF.js` trên trình duyệt (chỉ khuyến nghị file ngắn ≤ 60 giây).
   - **Giai đoạn 4 (Server GPU):** `Demucs` (tách giọng hát/nhạc cụ) → `ByteDance Piano Transcription` (độc tấu piano chính xác cao) hoặc `Basic Pitch` (đa nhạc cụ) → `librosa`/`madmom` (bắt tempo/beat) + `music21` (quantization & tách tay).

---

## 6. Chiến lược triển khai AI, Chi phí & Ràng buộc vận hành

### 6.1. Luồng xử lý bất đồng bộ (Modal / RunPod Async API + Webhook)
Thay vì tự vận hành thêm cụm `BullMQ + Redis` riêng cho worker Python, hệ thống tận dụng trực tiếp cơ chế hàng đợi có sẵn của nền tảng Serverless GPU:
1. Client upload file trực tiếp lên Object Storage (**R2/S3**) qua **Presigned URL**.
2. Backend tạo bản ghi job trạng thái `PENDING` trong **PostgreSQL**, sau đó gọi **Async API của Modal / RunPod Serverless** kèm `job_id` và `webhook_url` (tự bật khi có job, tự tắt về `$0` khi rảnh).
3. GPU worker xử lý và gửi cập nhật tiến trình (`Đang tách vocal... → Đang nhận diện nốt... → Hoàn tất / Thất bại`) qua **Webhook callback** đã ký xác thực (signature verification).
4. Frontend nhận trạng thái mới qua **SSE** hoặc **Polling** (ở bản đầu).

### 6.2. Tối ưu chi phí, Xử lý lỗi & Giới hạn Upload
- **Deduplication có giới hạn (bảo vệ quyền riêng tư & bản quyền):** Tính mã băm `SHA-256` để cache kết quả **trong phạm vi từng tài khoản (`user_id`)** nhằm tránh xử lý trùng. Chỉ dùng cache toàn cục cho thư viện **bài mẫu / tác phẩm public domain**.
- **Quota & hoàn lượt khi lỗi:** Miễn phí không giới hạn trình phát Waterfall & công cụ luyện tập (chạy ở client); giới hạn số lượt và thời lượng audio/số trang ảnh theo gói. Nếu job AI thất bại do lỗi hệ thống hoặc đầu vào không nhận diện được (ảnh quá mờ/audio nhiễu), **tự động hoàn quota** kèm hướng dẫn rõ lý do lỗi.
- **Giới hạn file upload (giai đoạn đầu):**
  - Sheet nhạc số: `.mid`, `.midi`, `.xml`, `.musicxml`, `.mxl` (≤ 5 MB).
  - Audio (`Basic Pitch` beta trên client): `.mp3`, `.wav`, `.m4a` (khuyến nghị ≤ 60 giây, ≤ 15 MB); trên server GPU (Giai đoạn 4) giới hạn theo gói người dùng.
  - Ảnh OMR (Giai đoạn 4): `.png`, `.jpg`, `.jpeg`, `.pdf` (≤ 10 MB / tối đa số trang theo gói).
- **Bản quyền & quyền riêng tư:** File người dùng tải lên là riêng tư theo mặc định, không chia sẻ công khai giữa các tài khoản; bổ sung Điều khoản sử dụng & quy trình gỡ bỏ bản quyền (DMCA) khi thương mại hóa.

---

## 7. Lộ trình phát triển (Roadmap) & Tiêu chí nghiệm thu

- **Giai đoạn 1 — Nền tảng Vercel MVP:**
  - Khởi tạo Next.js (`Magic_Piano`) + chuẩn dữ liệu `PianoScore` (có unit test cho `musicParser`).
  - Hoàn thiện trình phát **Waterfall** (Canvas 2D, phân màu 2 tay, hiệu ứng chạm phím, `smplr`).
  - Tích hợp công cụ luyện tập (tốc độ, tách tay, A–B Loop, Metronome, Count-in, phím tắt, Web MIDI Wait Mode + fallback phím ảo/bàn phím).
  - Hiển thị sheet nhạc bằng **OSMD (read-only)** từ file MIDI/MusicXML tải lên.
  - **Tiêu chí nghiệm thu:** Chạy mượt **60fps** với bản nhạc ~500 nốt trên laptop tầm trung; độ trễ phát âm thanh từ Web MIDI / bàn phím mục tiêu **< 25ms**; hoạt động ổn định trên Chrome/Edge (và dùng được chế độ fallback trên Safari/iOS).

- **Giai đoạn 2 — Thuật toán thông minh & Beta Client AI:**
  - Xây dựng **Piano Roll (Canvas)** để kéo thả chỉnh nốt/trường độ (snap-to-grid, multi-select, Undo/Redo) + **SVG overlay** trên OSMD để kéo thả số ngón tay, hợp âm, vạch pedal đồng bộ `PianoScore`.
  - Xây dựng bộ **Nhận diện hợp âm**, **Đơn giản hóa bản nhạc v1** (`Easy / Medium / Original`, tùy chọn Transpose `C`/`Am`) và **Gợi ý ngón tay (Viterbi v1)** theo cỡ tay.
  - Tích hợp khung Upload Ảnh & Audio; gắn **`Basic Pitch` (TF.js) beta/desktop-only** kèm cảnh báo giới hạn.
  - **Tiêu chí nghiệm thu:** Bộ test tự động vượt qua cho các bản mẫu cổ điển & pop phổ biến (không mất nốt giai điệu chính ở chế độ Dễ, không gợi ý ngón vượt quá tầm tay đã cấu hình).

- **Giai đoạn 3 — Triển khai Thương mại & Tên miền riêng:**
  - Gắn tên miền riêng trên Vercel, tích hợp Analytics & Error tracking.
  - Thêm hệ thống tài khoản (Auth), Database (**PostgreSQL**) và lưu trữ (**Cloudflare R2**).
  - Bổ sung trang Điều khoản sử dụng / Chính sách bản quyền (DMCA).

- **Giai đoạn 4 — Kích hoạt AI Server thật:**
  - Triển khai worker Python (FastAPI) trên **Serverless GPU** (`Modal` / `RunPod`) cho `Demucs`, `ByteDance Transcription` và `oemer`/`Audiveris`.
  - Kết nối luồng **Async API + Webhook callback** và cập nhật `src/services/aiJobService.ts`.
  - Triển khai phân quyền Free/Pro, giới hạn quota, hoàn lượt khi job lỗi và thanh toán.
  - (Nâng cao) Bổ sung chế độ **kéo thả trực tiếp nốt trên khuông nhạc** kèm kiểm tra tự động tổng trường độ ô nhịp.
