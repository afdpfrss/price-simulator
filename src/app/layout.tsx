import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "料金シミュレーター(架空のハウスクリーニング)| ポートフォリオ",
  description: "条件をタップで切り替えて、料金と特典をその場で比べる見積もりシミュレーターの見本です(架空のサービス)。",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
