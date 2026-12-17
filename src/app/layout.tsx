import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Patungan — Makan bareng, bayar bagianmu", template: "%s | Patungan" },
  description: "Pisahkan tagihan makan per item. Buat tagihan, undang teman, dan lihat bagian masing-masing.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" data-scroll-behavior="smooth">
      <body>
        <a href="#konten" className="skip-link">Langsung ke konten</a>
        {children}
      </body>
    </html>
  );
}
