import Link from "next/link";
import { ArrowRight, FileMusic, Hand, Music2, Waves } from "lucide-react";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
      <div className="mb-8 inline-flex w-fit items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-300">
        <Music2 className="h-3.5 w-3.5" />
        PianoAI Studio · Giai đoạn 1 MVP
      </div>

      <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-5xl">
        Luyện tập piano trực quan ngay trên trình duyệt
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-400">
        Tải lên file <span className="text-zinc-200">MIDI</span> hoặc{" "}
        <span className="text-zinc-200">MusicXML</span> để xem sheet nhạc chuẩn
        kèm trình phát <span className="text-zinc-200">Waterfall 60fps</span>, phân
        màu hai tay, chế độ chờ phím Web MIDI, đếm nhịp và lặp đoạn A–B.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/studio"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-500"
        >
          Mở Studio luyện tập
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-14 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
          <Waves className="mb-3 h-6 w-6 text-blue-400" />
          <h2 className="font-semibold text-white">Waterfall 60fps</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Canvas 2D mượt mà, phân màu tay trái (xanh lá) và tay phải (xanh dương)
            kèm hiệu ứng chạm phím.
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
          <FileMusic className="mb-3 h-6 w-6 text-emerald-400" />
          <h2 className="font-semibold text-white">Sheet nhạc OSMD</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Hiển thị sắc nét định dạng MusicXML / MXL và tự dựng khuông kép từ file
            MIDI nhập vào.
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
          <Hand className="mb-3 h-6 w-6 text-amber-400" />
          <h2 className="font-semibold text-white">Công cụ luyện tập</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Tách tay trái/phải, tốc độ 0.25x–1.5x, lặp A–B, Metronome, Count-in và
            Web MIDI Wait Mode.
          </p>
        </div>
      </div>
    </main>
  );
}
