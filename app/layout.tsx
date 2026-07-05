import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "JobPilot AI",
  description: "Resume and JD analysis workflow",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="dark">
      <body>{children}</body>
    </html>
  );
}
