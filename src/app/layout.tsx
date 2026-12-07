import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'QuoteForge — CNC & Fabrication Job Costing & Margin-Leakage Analyzer',
  description:
    'Precision job-costing, quote pricing, sensitivity simulation, and margin-leakage detection for small fabrication and CNC workshops.',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f4f6f9] text-[#0b1730] antialiased">
        {children}
      </body>
    </html>
  );
}
