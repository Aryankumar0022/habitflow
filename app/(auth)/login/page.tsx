// app/(auth)/login/page.tsx
'use client';

import { useState, FormEvent } from 'react';
import { supabase } from '@/app/lib/supabaseClient';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    // Login success → go to Today page
    router.push('/today');
  }

  return (
    <main className="min-h-[70vh] flex flex-col items-center justify-center">
      <div className="w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-semibold text-center">Log in</h1>
        <p className="text-xs text-slate-400 text-center">
          Welcome back to HabitFlow.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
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
            placeholder="Password"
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
            {loading ? 'Logging in…' : 'Log in'}
          </button>

          <p className="text-xs text-slate-400 text-center">
            No account yet?{' '}
            <a href="/signup" className="text-indigo-400 hover:underline">
              Sign up
            </a>
          </p>
        </form>
      </div>
    </main>
  );
}
