// app/habits/page.tsx
'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/app/lib/supabaseClient';
import { useSupabaseUser } from '@/app/hooks/useSupabaseUser';

type Habit = {
  id: string;
  title: string;
  frequency_type: 'DAILY' | 'WEEKLY';
  preferred_time?: string | null;
  created_at?: string;
};

export default function HabitsPage() {
  const router = useRouter();
  const { user, loading } = useSupabaseUser();

  const [habits, setHabits] = useState<Habit[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [frequencyType, setFrequencyType] = useState<'DAILY' | 'WEEKLY'>('DAILY');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingHabits, setLoadingHabits] = useState(true);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!loading && !user) {
      router.replace('/auth/login');
    }
  }, [loading, user, router]);

  // Fetch habits when user is authenticated
  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    async function loadHabits() {
      setLoadingHabits(true);
      try {
        const { data, error } = await supabase
          .from('habits')
          .select('id, title, frequency_type, preferred_time, created_at')
          .eq('user_id', user.id)
          .eq('is_archived', false)
          .order('created_at', { ascending: true });

        if (error) {
          console.error('[Habits] Fetch error:', error);
          if (!cancelled) {
            setError(error.message);
            setHabits([]);
          }
        } else if (!cancelled) {
          setHabits((data as Habit[]) || []);
        }
      } catch (err) {
        console.error('[Habits] Unexpected fetch error:', err);
        if (!cancelled) setError(String(err));
      } finally {
        if (!cancelled) setLoadingHabits(false);
      }
    }

    loadHabits();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Create new habit
  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedTitle = newTitle.trim();
    
    if (!trimmedTitle) {
      setError('Please enter a habit title');
      return;
    }

    if (!user) {
      setError('You must be logged in to create habits');
      return;
    }

    setSaving(true);

    try {
      const { data, error } = await supabase
        .from('habits')
        .insert({
          user_id: user.id,
          title: trimmedTitle,
          frequency_type: frequencyType,
        })
        .select()
        .single();

      if (error) {
        console.error('[Habits] Insert error:', error);
        setError(error.message);
      } else if (data) {
        console.log('[Habits] Successfully created:', data);
        // Add new habit to the list
        setHabits(prev => [...prev, data as Habit]);
        // Reset form
        setNewTitle('');
        setFrequencyType('DAILY');
      }
    } catch (err: any) {
      console.error('[Habits] Unexpected error:', err);
      setError(err?.message ?? 'Failed to create habit');
    } finally {
      setSaving(false);
    }
  }

  // Delete habit
  async function handleDelete(habitId: string) {
    if (!confirm('Are you sure you want to delete this habit?')) return;

    try {
      const { error } = await supabase
        .from('habits')
        .update({ is_archived: true })
        .eq('id', habitId);

      if (error) {
        console.error('[Habits] Delete error:', error);
        setError(error.message);
      } else {
        // Remove from list
        setHabits(prev => prev.filter(h => h.id !== habitId));
      }
    } catch (err) {
      console.error('[Habits] Unexpected delete error:', err);
      setError('Failed to delete habit');
    }
  }

  // Show loading state while checking authentication
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-slate-400">Loading...</p>
      </div>
    );
  }

  // Don't render anything if not authenticated (will redirect)
  if (!user) {
    return null;
  }

  return (
    <main className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">My Habits</h1>
        <span className="text-xs text-slate-500 font-mono">
          {user.email}
        </span>
      </div>

      {/* Create habit form */}
      <section className="rounded-lg bg-slate-900/50 border border-slate-800 p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-200">Create New Habit</h2>

        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="new-habit-title" className="block text-sm font-medium text-slate-300 mb-2">
              Habit Title
            </label>
            <input
              id="new-habit-title"
              type="text"
              className="w-full px-4 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              placeholder="e.g., Read for 10 minutes, Exercise, Meditate"
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              disabled={saving}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Frequency
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="freq"
                  value="DAILY"
                  checked={frequencyType === 'DAILY'}
                  onChange={() => setFrequencyType('DAILY')}
                  disabled={saving}
                  className="w-4 h-4 text-indigo-500 focus:ring-indigo-500"
                />
                <span className="text-sm text-slate-300">Daily</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="freq"
                  value="WEEKLY"
                  checked={frequencyType === 'WEEKLY'}
                  onChange={() => setFrequencyType('WEEKLY')}
                  disabled={saving}
                  className="w-4 h-4 text-indigo-500 focus:ring-indigo-500"
                />
                <span className="text-sm text-slate-300">Weekly</span>
              </label>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/50">
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}

          <div className="flex gap-3">
            <button
              type="submit"
              className="px-6 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={saving || !newTitle.trim()}
            >
              {saving ? 'Adding...' : 'Add Habit'}
            </button>

            <button
              type="button"
              onClick={() => {
                setNewTitle('');
                setFrequencyType('DAILY');
                setError(null);
              }}
              className="px-6 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 font-medium text-sm transition-colors"
              disabled={saving}
            >
              Clear
            </button>
          </div>
        </form>
      </section>

      {/* Habits list */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-200">Your Habits</h2>

        {loadingHabits ? (
          <div className="text-center py-8">
            <p className="text-slate-400">Loading habits...</p>
          </div>
        ) : habits.length === 0 ? (
          <div className="text-center py-12 rounded-lg bg-slate-900/50 border border-slate-800">
            <p className="text-slate-400">
              No habits yet. Create your first habit above to get started! 🎯
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {habits.map(habit => (
              <li
                key={habit.id}
                className="flex items-center justify-between rounded-lg bg-slate-900/50 border border-slate-800 px-5 py-4 hover:bg-slate-900 transition-colors"
              >
                <div className="flex-1">
                  <div className="font-medium text-white mb-1">{habit.title}</div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      {habit.frequency_type === 'DAILY' ? '📅 Daily' : '📆 Weekly'}
                    </span>
                    {habit.preferred_time && (
                      <span>🕐 {habit.preferred_time}</span>
                    )}
                  </div>
                </div>
                
                <button
                  onClick={() => handleDelete(habit.id)}
                  className="ml-4 px-3 py-1.5 rounded-lg border border-red-500/50 text-red-400 hover:bg-red-500/10 text-sm transition-colors"
                  aria-label="Delete habit"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}