// app/(auth)/signup/page.tsx
'use client';

import { useState, FormEvent } from 'react';
import { supabase } from '@/app/lib/supabaseClient';
import { useRouter } from 'next/navigation';

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    // 1. Sign up with auth
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    // 2. Optionally, save name to profiles table later.
    // For now we’ll just redirect to login.
    setLoading(false);
    router.push('/login');
  }

  return (
    <main className="min-h-[70vh] flex flex-col items-center justify-center">
      <div className="w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-semibold text-center">Sign up</h1>
        <p className="text-xs text-slate-400 text-center">
          Create your HabitFlow account.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-sm"
            placeholder="Name (optional for now)"
            value={name}
            onChange={e => setName(e.target.value)}
          />
          <input
            className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-sm"
            placeholder="Email"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />
          <input
            className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-sm"
            type="password"
            placeholder="Password (min 6 chars)"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />
          {error && <p className="text-xs text-red-400">{error}</p>}
          <button
            type="submit"
            className="w-full py-2 rounded bg-indigo-500 hover:bg-indigo-600 text-sm disabled:opacity-50"
            disabled={loading}
          >
            {loading ? 'Creating account…' : 'Sign up'}
          </button>

          <p className="text-xs text-slate-400 text-center">
            Already have an account?{' '}
            <a href="/login" className="text-indigo-400 hover:underline">
              Log in
            </a>
          </p>
        </form>
      </div>
    </main>
  );
}
