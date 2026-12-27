import type { Metadata } from 'next';
import { Inter, Playfair_Display } from 'next/font/google';
import { AmbientAudioProvider } from '@/components/audio/AmbientAudio';
import './globals.css';

const inter = Inter({ subsets: ['latin', 'vietnamese'] });
const playfair = Playfair_Display({
  subsets: ['latin', 'vietnamese'],
  weight: ['600', '700', '800'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
});

export const metadata: Metadata = {
  title: 'Casedesk — Game Trinh Thám Web',
  description: 'Hệ thống điều tra vụ án, khám nghiệm hiện trường và suy luận logic.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body className={`${inter.className} ${playfair.variable} bg-[#1c140e] text-[#f4ede2] antialiased`}>
        <AmbientAudioProvider>{children}</AmbientAudioProvider>
      </body>
    </html>
  );
}
