import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin', 'vietnamese'] });

export const metadata: Metadata = {
  title: 'Hồ Sơ Điều Tra — Game Trinh Thám Web',
  description: 'Hệ thống điều tra vụ án, khám nghiệm hiện trường và suy luận logic.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body className={`${inter.className} bg-[#0b111a] text-slate-100 antialiased`}>
        {children}
      </body>
    </html>
  );
}
