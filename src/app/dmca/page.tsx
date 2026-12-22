import Link from "next/link";
import { ArrowLeft, Music2, ShieldAlert } from "lucide-react";

export const metadata = {
  title: "Chính sách bản quyền (DMCA) — PianoAI Studio",
};

export default function DmcaPage() {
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
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 border border-amber-200">
            <ShieldAlert className="h-3.5 w-3.5" />
            Thông báo bản quyền & DMCA
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Chính sách bản quyền (DMCA)
          </h1>

          <div className="mt-6 space-y-6 text-sm leading-relaxed text-slate-700">
            <p>
              PianoAI Studio tôn trọng quyền sở hữu trí tuệ của các tác giả, nhạc sĩ và
              nhà xuất bản. Các bản nhạc mẫu tích hợp sẵn trong ứng dụng đều là tác phẩm
              thuộc phạm vi công cộng (public domain) hoặc bài tập luyện ngón gốc.
            </p>
            <section>
              <h2 className="text-base font-bold text-slate-900">
                Quy trình yêu cầu gỡ bỏ nội dung
              </h2>
              <p className="mt-2">
                Nếu bạn là chủ sở hữu bản quyền (hoặc đại diện được ủy quyền) và cho
                rằng có nội dung trên hệ thống xâm phạm quyền tác giả của bạn, vui lòng
                gửi thông báo kèm:
              </p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>Tên và thông tin liên hệ của chủ sở hữu bản quyền.</li>
                <li>Mô tả tác phẩm bị xâm phạm và đường dẫn/mã nhận diện liên quan.</li>
                <li>Cam kết thông tin cung cấp là chính xác và trung thực.</li>
              </ul>
            </section>
            <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs text-slate-600">
                <strong>Liên hệ bản quyền:</strong> Vui lòng cập nhật địa chỉ email hỗ
                trợ chính thức (vd: <code>dmca@pianoai-studio.com</code>) trước khi mở
                thương mại công khai.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
