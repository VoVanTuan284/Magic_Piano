import Link from "next/link";
import {
  ArrowRight,
  Check,
  FileMusic,
  Grid3x3,
  Hand,
  Music2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wand2,
  Waves,
} from "lucide-react";

const FEATURES = [
  {
    icon: Waves,
    color: "bg-blue-50 text-blue-600 border-blue-100",
    title: "Waterfall 60fps trực quan",
    desc: "Nốt rơi mượt mà trên bàn phím tương tác, phân màu rõ tay trái (xanh lá) và tay phải (xanh dương) kèm hiệu ứng chạm phím.",
  },
  {
    icon: FileMusic,
    color: "bg-emerald-50 text-emerald-600 border-emerald-100",
    title: "Sheet nhạc OSMD sắc nét",
    desc: "Mở ngay file MIDI, MusicXML, MXL. Kèm lớp SVG overlay để kéo thả chỉnh lại ký hiệu hợp âm và vạch pedal ngay trên bài.",
  },
  {
    icon: Grid3x3,
    color: "bg-indigo-50 text-indigo-600 border-indigo-100",
    title: "Piano Roll kéo thả thông minh",
    desc: "Tự do kéo thả cao độ, vị trí thời gian, kéo cạnh đổi trường độ, snap-to-grid, gán tay/ngón và Undo/Redo mượt mà.",
  },
  {
    icon: Sparkles,
    color: "bg-purple-50 text-purple-600 border-purple-100",
    title: "Đơn giản hóa bản nhạc",
    desc: "3 cấp độ Gốc / Trung bình / Dễ với thuật toán Skyline giữ giai điệu chính, tùy chọn dịch về C/Am và điểm độ khó.",
  },
  {
    icon: Wand2,
    color: "bg-orange-50 text-orange-600 border-orange-100",
    title: "Gợi ý ngón tay tự động",
    desc: "Thuật toán Viterbi đề xuất số ngón 1–5 tự nhiên, tránh tư thế khó và cá nhân hóa theo độ mở bàn tay của bạn.",
  },
  {
    icon: Smartphone,
    color: "bg-sky-50 text-sky-600 border-sky-100",
    title: "Thích ứng mọi thiết bị",
    desc: "Giao diện tối ưu cho Desktop, Tablet và Điện thoại với nút chạm lớn, thanh công cụ gọn gàng và phím ảo cảm ứng.",
  },
];

const PLANS = [
  {
    name: "Miễn phí (MVP)",
    price: "0đ",
    period: "/ mãi mãi",
    desc: "Dành cho người tự học piano với file MIDI & MusicXML.",
    cta: "Bắt đầu luyện tập",
    href: "/studio",
    highlight: false,
    items: [
      "Trình phát Waterfall 60fps không giới hạn",
      "Hiển thị sheet nhạc OSMD & Overlay hợp âm/pedal",
      "Piano Roll kéo thả + Undo/Redo",
      "Đơn giản hóa Gốc / Trung bình / Dễ & Gợi ý ngón",
      "Chế độ Chờ phím (Web MIDI), Metronome, Lặp A–B",
    ],
  },
  {
    name: "Pro (Sắp ra mắt)",
    price: "149.000đ",
    period: "/ tháng",
    desc: "Mở khóa AI GPU chuyên sâu cho ảnh chụp & audio.",
    cta: "Dùng thử bản Studio trước",
    href: "/studio",
    highlight: true,
    items: [
      "Mọi tính năng của gói Miễn phí",
      "Quét ảnh / PDF sheet nhạc → MusicXML (OMR AI)",
      "Chuyển bài hát / MP3 → Sheet hai tay (Demucs + AMT)",
      "Lưu trữ đám mây không giới hạn & đồng bộ thiết bị",
      "Tự động hoàn lượt nếu AI xử lý lỗi",
    ],
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B]">
      {/* Sticky Frosted Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex cursor-pointer items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/30">
              <Music2 className="h-5 w-5" />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-base font-bold tracking-tight text-slate-900">
                PianoAI Studio
              </span>
              <span className="hidden text-[11px] font-medium text-slate-500 sm:inline">
                Luyện tập piano thông minh
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="cursor-pointer transition hover:text-blue-600">
              Tính năng
            </a>
            <a href="#workflow" className="cursor-pointer transition hover:text-blue-600">
              Cách hoạt động
            </a>
            <a href="#pricing" className="cursor-pointer transition hover:text-blue-600">
              Gói dịch vụ
            </a>
          </nav>

          <Link
            href="/studio"
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700"
          >
            Mở Studio
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-b from-blue-50/70 via-[#F8FAFC] to-[#F8FAFC]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-blue-700 shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-orange-500" />
              Chạy mượt trên Desktop, Tablet & Điện thoại
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
              Học piano dễ hơn với{" "}
              <span className="text-blue-600">Waterfall trực quan</span> & trợ lý AI
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Biến file MIDI và MusicXML thành phòng tập tương tác: xem nốt rơi 60fps,
              đơn giản hóa bản nhạc theo cỡ tay, gợi ý ngón tự động và kéo thả chỉnh sửa
              ngay trên trình duyệt.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/studio"
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-orange-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-orange-600/20 transition hover:bg-orange-700"
              >
                Vào phòng tập miễn phí
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#features"
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Khám phá tính năng
              </a>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Không cần cài đặt
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Hand className="h-4 w-4 text-blue-600" />
                Hỗ trợ Web MIDI & phím ảo
              </span>
            </div>
          </div>

          {/* Interactive Studio Preview Card */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  Ode to Joy · 108 BPM · Đô trưởng (C)
                </span>
                <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                  60 FPS
                </span>
              </div>

              {/* Faux sheet strip */}
              <div className="border-b border-slate-100 bg-white px-5 py-4">
                <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold text-slate-500">
                  <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] text-white">C</span>
                  <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] text-white">G</span>
                  <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] text-white">Am</span>
                  <span className="ml-auto text-blue-600">Hợp âm & Pedal kéo thả</span>
                </div>
                <div className="space-y-1.5 opacity-60">
                  <div className="h-px w-full bg-slate-400" />
                  <div className="h-px w-full bg-slate-400" />
                  <div className="h-px w-full bg-slate-400" />
                  <div className="h-px w-full bg-slate-400" />
                  <div className="h-px w-full bg-slate-400" />
                </div>
              </div>

              {/* Faux Waterfall dark stage */}
              <div className="relative h-48 bg-slate-950 px-6 pt-4">
                <div className="grid h-28 grid-cols-12 items-end gap-2">
                  <div className="col-span-2 h-14 rounded-md bg-emerald-500/90" />
                  <div className="col-span-1" />
                  <div className="col-span-2 h-20 rounded-md bg-emerald-500/75" />
                  <div className="col-span-1" />
                  <div className="col-span-1 h-24 rounded-md bg-blue-500" />
                  <div className="col-span-1 h-16 rounded-md bg-blue-400" />
                  <div className="col-span-2 h-28 rounded-md bg-blue-500 shadow-lg shadow-blue-500/30" />
                  <div className="col-span-2 h-12 rounded-md bg-blue-400/90" />
                </div>
                <div className="absolute inset-x-0 bottom-0 grid h-14 grid-cols-14 gap-px bg-slate-800 px-2 pt-1">
                  {Array.from({ length: 14 }).map((_, i) => (
                    <div
                      key={i}
                      className={`rounded-b-sm ${
                        i === 2
                          ? "bg-emerald-400"
                          : i === 8 || i === 9
                            ? "bg-blue-400"
                            : "bg-slate-100"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
            Tính năng nổi bật
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Mọi công cụ luyện đàn trong một nền tảng
          </h2>
          <p className="mt-3 text-sm text-slate-600 sm:text-base">
            Thiết kế tối giản cho người mới bắt đầu nhưng đủ mạnh mẽ cho giáo viên và
            người chơi nâng cao.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <article
                key={f.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
              >
                <div
                  className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border ${f.color}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.desc}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Workflow */}
      <section
        id="workflow"
        className="border-y border-slate-200 bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              3 bước bắt đầu luyện tập ngay
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Chọn bài mẫu hoặc tải file",
                desc: "Mở ngay các bản nhạc có sẵn hoặc tải lên MIDI, MusicXML, MXL (≤ 5 MB).",
              },
              {
                step: "02",
                title: "Tối ưu độ khó & ngón tay",
                desc: "Chọn mức Dễ / Trung bình / Gốc, dịch tông C/Am, gợi ý ngón tay hoặc kéo thả sửa nốt.",
              },
              {
                step: "03",
                title: "Tập luyện theo nhịp của bạn",
                desc: "Bật tách tay L/R, chỉnh tốc độ 0.25x–1.5x, lặp đoạn A–B và chế độ Chờ phím.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-6"
              >
                <span className="text-xs font-extrabold tracking-widest text-blue-600">
                  BƯỚC {item.step}
                </span>
                <h3 className="mt-2 text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Commercial Pricing Preview */}
      <section id="pricing" className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
            Gói dịch vụ
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Bắt đầu miễn phí, nâng cấp khi cần AI
          </h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col rounded-2xl border p-6 sm:p-8 ${
                plan.highlight
                  ? "border-blue-500 bg-white shadow-lg shadow-blue-600/10 ring-1 ring-blue-500/20"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                {plan.highlight && (
                  <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-bold text-orange-700">
                    Định hướng Giai đoạn 4
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-slate-600">{plan.desc}</p>
              <div className="mt-5 flex items-baseline gap-1">
                <span className="text-3xl font-extrabold text-slate-900">
                  {plan.price}
                </span>
                <span className="text-sm text-slate-500">{plan.period}</span>
              </div>

              <ul className="mt-6 flex-1 space-y-3 text-sm text-slate-700">
                {plan.items.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <Link
                href={plan.href}
                className={`mt-8 inline-flex min-h-[46px] cursor-pointer items-center justify-center rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                  plan.highlight
                    ? "bg-blue-600 text-white hover:bg-blue-700"
                    : "border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100"
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-6 rounded-3xl bg-blue-600 px-6 py-12 text-center text-white shadow-lg shadow-blue-600/20 sm:px-10 md:flex-row md:text-left">
          <div>
            <h2 className="text-2xl font-extrabold sm:text-3xl">
              Sẵn sàng thử bản nhạc đầu tiên?
            </h2>
            <p className="mt-2 max-w-xl text-sm text-blue-100 sm:text-base">
              Mở Studio luyện tập ngay trên trình duyệt — không cần đăng ký tài khoản ở
              bản MVP.
            </p>
          </div>
          <Link
            href="/studio"
            className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-blue-700 shadow-sm transition hover:bg-blue-50"
          >
            Mở Studio ngay
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} PianoAI Studio · Dự án Magic_Piano</p>
          <div className="flex flex-wrap items-center justify-center gap-4 font-medium">
            <Link href="/terms" className="cursor-pointer hover:text-blue-600">
              Điều khoản
            </Link>
            <Link href="/privacy" className="cursor-pointer hover:text-blue-600">
              Bảo mật
            </Link>
            <Link href="/dmca" className="cursor-pointer hover:text-blue-600">
              Bản quyền (DMCA)
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
