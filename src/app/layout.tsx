import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PianoAI Studio — Học & Luyện Tập Piano Thông Minh",
  description:
    "Nền tảng luyện tập piano trực quan trên trình duyệt: Waterfall 60fps, sheet nhạc MusicXML (OSMD), kéo thả Piano Roll, đơn giản hóa bản nhạc và gợi ý ngón tay tự động.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F8FAFC",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#F8FAFC] text-[#1E293B]">
        {children}
      </body>
    </html>
  );
}
