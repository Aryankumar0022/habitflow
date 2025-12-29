// app/today/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/app/lib/supabaseClient';
import Link from 'next/link';

type Habit = {
  id: string;
  title: string;
  frequency_type: 'DAILY' | 'WEEKLY';
  preferred_time?: string | null;
};

export default function TodayPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<Set<string>>(new Set());
  const [loadingHabits, setLoadingHabits] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Check authentication
  useEffect(() => {
    async function checkUser() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
          router.replace('/auth/login');
        } else {
          setUser(user);
        }
      } catch (error) {
        console.error('Auth error:', error);
        router.replace('/auth/login');
      } finally {
        setLoading(false);
      }
    }

    checkUser();
  }, [router]);

  // Fetch today's habits and completions
  useEffect(() => {
    if (!user) return;

    async function loadTodayData() {
      setLoadingHabits(true);
      setError(null);
      
      try {
        const todayDate = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

        console.log('[Today] Loading data for date:', todayDate);
        console.log('[Today] User ID:', user.id);

        // Fetch all active habits
        const { data: habitsData, error: habitsError } = await supabase
          .from('habits')
          .select('*')
          .eq('user_id', user.id)
          .eq('is_archived', false)
          .order('created_at', { ascending: true });

        if (habitsError) {
          console.error('[Today] Error loading habits:', habitsError);
          setError('Failed to load habits: ' + habitsError.message);
        } else {
          console.log('[Today] Loaded habits:', habitsData);
          console.log('[Today] Total habits count:', habitsData?.length || 0);
          setHabits(habitsData || []);
        }

        // Fetch today's completions from habit_logs using date field
        const { data: logsData, error: logsError } = await supabase
          .from('habit_logs')
          .select('habit_id, date, status')
          .eq('user_id', user.id)
          .eq('date', todayDate);

        if (logsError) {
          console.error('[Today] Error loading logs:', logsError);
        } else {
          console.log('[Today] Loaded logs:', logsData);
          
          // Only count completions for habits that exist and are active
          const activeHabitIds = new Set((habitsData || []).map(h => h.id));
          const completedIds = new Set(
            (logsData || [])
              .filter((log: any) => 
                log.status === 'DONE' && 
                activeHabitIds.has(log.habit_id) // Only count if habit exists
              )
              .map((log: any) => log.habit_id)
          );
          setCompletions(completedIds);
          console.log('[Today] Completed habit IDs (filtered):', Array.from(completedIds));
          console.log('[Today] Active habit IDs:', Array.from(activeHabitIds));
        }
      } catch (err) {
        console.error('[Today] Unexpected error:', err);
        setError('Failed to load data');
      } finally {
        setLoadingHabits(false);
      }
    }

    loadTodayData();
  }, [user]);

  // Toggle habit completion
  async function toggleCompletion(habitId: string) {
    if (!user) return;

    const isCompleted = completions.has(habitId);
    const todayDate = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    console.log('[Today] Toggle for habit:', habitId);
    console.log('[Today] Current status:', isCompleted ? 'completed' : 'not completed');
    console.log('[Today] Date:', todayDate);

    setError(null);
    setSuccessMessage(null);

    try {
      if (isCompleted) {
        // Uncomplete: delete the log for today
        console.log('[Today] Deleting log...');
        
        const { error } = await supabase
          .from('habit_logs')
          .delete()
          .eq('habit_id', habitId)
          .eq('user_id', user.id)
          .eq('date', todayDate);

        if (error) {
          console.error('[Today] Error deleting log:', error);
          setError('Failed to uncheck: ' + error.message);
        } else {
          console.log('[Today] Successfully unchecked');
          setCompletions(prev => {
            const next = new Set(prev);
            next.delete(habitId);
            return next;
          });
        }
      } else {
        // Complete: insert a new log
        console.log('[Today] Creating log...');
        
        const newLog = {
          user_id: user.id,
          habit_id: habitId,
          date: todayDate,
          status: 'DONE', // Must be 'DONE', 'SKIPPED', or 'MISSED'
        };
        
        console.log('[Today] Inserting:', newLog);
        
        const { data, error } = await supabase
          .from('habit_logs')
          .insert(newLog)
          .select()
          .single();

        if (error) {
          console.error('[Today] Error creating log:', error);
          setError('Failed to check: ' + error.message);
        } else {
          console.log('[Today] Successfully checked:', data);
          setCompletions(prev => new Set([...prev, habitId]));
          setSuccessMessage('✓ Habit marked as complete!');
          setTimeout(() => setSuccessMessage(null), 2000);
        }
      }
    } catch (err: any) {
      console.error('[Today] Unexpected error:', err);
      setError('Failed to update: ' + (err?.message || 'Unknown error'));
    }
  }

  // Calculate progress
  const completedCount = completions.size;
  const totalCount = habits.length;
  const progressPercentage = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500 mx-auto mb-4"></div>
          <p className="text-slate-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <main className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
          Today
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          {new Date().toLocaleDateString('en-US', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
          })}
        </p>
      </div>

      {/* Success Message */}
      {successMessage && (
        <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/50 animate-pulse">
          <p className="text-sm text-green-400">{successMessage}</p>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/50">
          <p className="text-sm text-red-400">{error}</p>
          <button
            onClick={() => setError(null)}
            className="text-xs text-red-300 mt-2 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Progress Bar */}
      {habits.length > 0 && (
        <div className="rounded-lg bg-slate-900/50 border border-slate-800 p-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-300">Daily Progress</span>
            <span className="text-sm text-slate-400">
              {completedCount} / {totalCount} completed
            </span>
          </div>
          <div className="h-3 rounded-full bg-slate-800 overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500 ease-out"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
          {totalCount > 0 && completedCount === totalCount && (
            <p className="text-sm text-green-400 text-center font-medium animate-pulse">
              🎉 All habits completed today! Amazing work!
            </p>
          )}
        </div>
      )}

      {/* Habits List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-200">Today's Habits</h2>
          <Link
            href="/habits"
            className="px-4 py-2 rounded-lg text-sm text-indigo-400 hover:text-indigo-300 hover:bg-slate-800/50 transition-colors border border-slate-700"
          >
            ⚙️ Manage Habits
          </Link>
        </div>

        {loadingHabits ? (
          <div className="text-center py-12 rounded-lg bg-slate-900/50 border border-slate-800">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500 mx-auto mb-4"></div>
            <p className="text-slate-400">Loading habits...</p>
          </div>
        ) : habits.length === 0 ? (
          <div className="text-center py-12 rounded-lg bg-slate-900/50 border border-slate-800">
            <div className="text-4xl mb-4">📋</div>
            <p className="text-slate-400 mb-3 font-medium">No habits for today</p>
            <p className="text-slate-500 text-sm mb-4">Create your first habit to get started!</p>
            <Link
              href="/habits"
              className="inline-block px-6 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm transition-colors"
            >
              ➕ Create Your First Habit
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {habits.map((habit, index) => {
              const isCompleted = completions.has(habit.id);
              
              return (
                <button
                  key={habit.id}
                  onClick={() => toggleCompletion(habit.id)}
                  className={`w-full flex items-center gap-4 p-4 rounded-lg border transition-all text-left ${
                    isCompleted
                      ? 'bg-green-500/10 border-green-500/50'
                      : 'bg-slate-900/50 border-slate-800 hover:bg-slate-900 hover:border-slate-700'
                  }`}
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className={`flex-shrink-0 w-6 h-6 rounded border-2 flex items-center justify-center transition-all ${
                    isCompleted
                      ? 'bg-green-500 border-green-500'
                      : 'border-slate-600 hover:border-indigo-500'
                  }`}>
                    {isCompleted && (
                      <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                  <div className="flex-1">
                    <div className={`font-medium transition-all ${isCompleted ? 'line-through text-slate-500' : 'text-white'}`}>
                      {habit.title}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {habit.frequency_type === 'DAILY' ? '📅 Daily' : '📆 Weekly'}
                      </span>
                      {habit.preferred_time && (
                        <span>🕐 {habit.preferred_time}</span>
                      )}
                    </div>
                  </div>
                  {isCompleted && (
                    <div className="text-green-400 text-2xl">✓</div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Motivational Quote */}
      {habits.length > 0 && (
        <div className="mt-8 p-6 rounded-lg bg-gradient-to-r from-slate-900/30 to-slate-800/30 border border-slate-800/50 text-center">
          <p className="text-sm text-slate-400 italic">
            "Success is the sum of small efforts repeated day in and day out."
          </p>
          <p className="text-xs text-slate-500 mt-2">— Robert Collier</p>
        </div>
      )}
    </main>
  );
}