import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PianoAI Studio — Học & Luyện Tập Piano Tương Tác",
  description:
    "Nền tảng luyện tập piano với Waterfall 60fps, hiển thị sheet nhạc MusicXML (OSMD), Web MIDI Wait Mode và công cụ luyện tập thông minh.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
