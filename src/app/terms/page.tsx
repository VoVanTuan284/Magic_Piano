import Link from "next/link";
import { ArrowLeft, Music2 } from "lucide-react";

export const metadata = {
  title: "Điều khoản sử dụng — PianoAI Studio",
};

export default function TermsPage() {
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
            Điều khoản sử dụng
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Cập nhật lần cuối: Tháng 12/2026
          </p>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-700">
            <section>
              <h2 className="text-base font-bold text-slate-900">
                1. Phạm vi dịch vụ
              </h2>
              <p className="mt-2">
                PianoAI Studio cung cấp công cụ học và luyện tập piano trên trình duyệt,
                bao gồm trình phát Waterfall, hiển thị sheet nhạc (OSMD), Piano Roll kéo
                thả, đơn giản hóa bản nhạc và gợi ý ngón tay tự động. Các tính năng AI xử
                lý trên GPU (OMR PDF/ảnh, Audio-to-Score đầy đủ) được cung cấp theo lộ
                trình từng giai đoạn.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                2. Trách nhiệm đối với nội dung tải lên
              </h2>
              <p className="mt-2">
                Người dùng cam kết chỉ tải lên các file bản nhạc (MIDI, MusicXML, MXL),
                ảnh/PDF hoặc audio mà mình sở hữu bản quyền, có quyền sử dụng hợp pháp
                hoặc thuộc phạm vi công cộng (public domain) phục vụ mục đích học tập cá
                nhân.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                3. Quyền riêng tư & chia sẻ dữ liệu
              </h2>
              <p className="mt-2">
                Mọi file người dùng tải lên đều ở trạng thái{" "}
                <strong>riêng tư theo mặc định</strong> và không được chia sẻ công khai
                giữa các tài khoản.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">
                4. Hạn mức sử dụng & hoàn lượt
              </h2>
              <p className="mt-2">
                Các công cụ chạy trên trình duyệt được miễn phí không giới hạn. Khi kích
                hoạt gói trả phí AI ở giai đoạn sau, nếu tác vụ AI thất bại do lỗi hệ
                thống hoặc đầu vào không nhận diện được, hệ thống sẽ tự động hoàn lại
                lượt xử lý cho tài khoản.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
