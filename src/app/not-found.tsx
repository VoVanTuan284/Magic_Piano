import Link from "next/link";
import { ArrowLeft, Music2 } from "lucide-react";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 text-center text-[#1E293B]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <Music2 className="h-6 w-6" />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
          Lỗi 404
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
          Không tìm thấy trang này
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Đường dẫn có thể đã thay đổi hoặc không tồn tại.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Link
            href="/studio"
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Mở Studio
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            Trang chủ
          </Link>
        </div>
      </div>
    </main>
  );
}
