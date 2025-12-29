// app/layout.tsx (server component - DO NOT add 'use client' here)
import type { Metadata } from 'next';
import './globals.css';
import HeaderClient from './components/HeaderClient';

export const metadata: Metadata = {
  title: 'HabitFlow - Track Your Daily Habits',
  description: 'HabitFlow - A simple and effective micro habit tracker to build better routines',
};

export default function RootLayout({ 
  children 
}: { 
  children: React.ReactNode 
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-slate-100 antialiased">
        <div className="min-h-screen flex flex-col">
          {/* Header */}
          <header className="sticky top-0 z-50 backdrop-blur-lg bg-slate-950/80 border-b border-slate-800/50">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                    <span className="text-white font-bold text-sm">HF</span>
                  </div>
                  <h1 className="font-bold text-xl bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                    HabitFlow
                  </h1>
                </div>
                <HeaderClient />
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {children}
          </main>

          {/* Footer */}
          <footer className="border-t border-slate-800/50 mt-auto">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
              <p className="text-center text-sm text-slate-500">
                © 2025 HabitFlow. Build better habits, one day at a time.
              </p>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}