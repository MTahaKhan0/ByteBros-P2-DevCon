import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ByteBros OR Scheduler',
  description: 'Hospital Operating Room Scheduling Platform',
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 antialiased">
        {children}
      </body>
    </html>
  );
}
