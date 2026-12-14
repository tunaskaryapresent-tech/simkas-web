import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SIMKAS — KPU Kabupaten Sukabumi',
  description: 'Sistem Informasi Manajemen Kas — KPU Kabupaten Sukabumi (APBN, Hibah, GUP, SP2HL, Pembukuan & Pelaporan PMK)',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans text-slate-800 antialiased min-h-screen flex flex-col">
        {children}
      </body>
    </html>
  );
}
