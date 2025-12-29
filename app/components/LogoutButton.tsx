'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/app/lib/supabaseClient';

export default function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Sign out error', err);
    } finally {
      setLoading(false);
      // Redirect to login page after sign out
      router.push('/login');
    }
  }

  return (
    <button
      onClick={handleLogout}
      className="px-3 py-1 rounded bg-red-500 hover:bg-red-600 text-sm"
      disabled={loading}
    >
      {loading ? 'Signing out…' : 'Log out'}
    </button>
  );
}
