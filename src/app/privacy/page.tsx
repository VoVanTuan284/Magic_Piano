import Link from "next/link";
import { ArrowLeft, Music2 } from "lucide-react";

export const metadata = {
  title: "Chính sách bảo mật — PianoAI Studio",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-slate-900">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Music2 className="h-4 w-4" />
            </div>
            PianoAI Studio
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Về trang chủ
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Chính sách bảo mật
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Cập nhật lần cuối: Tháng 12/2026
          </p>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-700">
            <section>
              <h2 className="text-base font-bold text-slate-900">
                1. Chế độ MVP (Lưu trữ cục bộ)
              </h2>
              <p className="mt-2">
                Khi chưa đăng nhập tài khoản đám mây, toàn bộ file MIDI/MusicXML và bản
                chỉnh sửa của bạn được lưu trực tiếp trong{" "}
                <strong>IndexedDB</strong> trên trình duyệt cá nhân và không rời khỏi
                thiết bị của bạn.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                2. Chế độ Đám mây (Giai đoạn 3–4)
              </h2>
              <p className="mt-2">
                Khi bạn sử dụng tài khoản, dữ liệu bản nhạc được bảo vệ bằng cơ chế phân
                quyền theo từng người dùng (<strong>Row Level Security</strong> trên
                PostgreSQL) và file gốc được lưu tách biệt theo từng tài khoản trên
                Object Storage (Cloudflare R2 / S3).
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                3. Cache SHA-256 theo từng tài khoản
              </h2>
              <p className="mt-2">
                Để tối ưu chi phí AI và tránh xử lý trùng, mã băm SHA-256 chỉ được dùng
                để đối chiếu <strong>trong phạm vi chính tài khoản của bạn</strong>. Hệ
                thống không sử dụng cache toàn cục cho file riêng tư của người dùng.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                4. Web MIDI API
              </h2>
              <p className="mt-2">
                Dữ liệu phím bấm từ đàn piano điện qua Web MIDI API chỉ được xử lý cục
                bộ trên trình duyệt để phục vụ chế độ Chờ phím (Wait Mode) và phát âm
                thanh trực tiếp.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
