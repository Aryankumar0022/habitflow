// app/components/HeaderClient.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/app/lib/supabaseClient';
import { useSupabaseUser } from '@/app/hooks/useSupabaseUser';

export default function HeaderClient() {
  const router = useRouter();
  const { user, loading } = useSupabaseUser();
  const [mounted, setMounted] = useState(false);

  // Only render this header on the client after mount to avoid SSR mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;
  if (loading) return null;

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  return (
    <div className="flex items-center gap-3">
      {user ? (
        <>
          <span className="text-xs text-slate-400 hidden sm:inline">user: {user.id}</span>
          <button onClick={handleLogout} className="px-2 py-1 rounded border text-xs bg-red-600">
            Logout
          </button>
        </>
      ) : (
        <a href="/login" className="text-xs text-slate-300">Log in</a>
      )}
    </div>
  );
}
