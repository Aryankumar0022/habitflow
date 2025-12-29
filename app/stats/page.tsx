// app/stats/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/app/lib/supabaseClient';
import Link from 'next/link';

type Habit = {
  id: string;
  title: string;
  created_at: string;
};

type HabitLog = {
  id: string;
  habit_id: string;
  date: string;
  status: string;
};

type HabitStats = {
  habit: Habit;
  totalCompletions: number;
  currentStreak: number;
  longestStreak: number;
  completionRate: number;
  lastCompleted: string | null;
};

export default function StatsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [habitStats, setHabitStats] = useState<HabitStats[]>([]);
  const [weeklyData, setWeeklyData] = useState<number[]>([]);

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

  // Fetch habits and logs
  useEffect(() => {
    if (!user) return;

    async function loadStatsData() {
      try {
        // Fetch all habits
        const { data: habitsData } = await supabase
          .from('habits')
          .select('*')
          .eq('user_id', user.id)
          .eq('is_archived', false)
          .order('created_at', { ascending: true });

        console.log('[Stats] Loaded habits:', habitsData);

        // Fetch all logs from the last 90 days
        const ninetyDaysAgo = new Date();
        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
        const ninetyDaysAgoStr = ninetyDaysAgo.toISOString().split('T')[0];

        const { data: logsData } = await supabase
          .from('habit_logs')
          .select('*')
          .eq('user_id', user.id)
          .gte('date', ninetyDaysAgoStr)
          .order('date', { ascending: true });

        console.log('[Stats] Loaded logs:', logsData);

        // Filter logs to only include active habits
        const activeHabitIds = new Set((habitsData || []).map(h => h.id));
        const filteredLogs = (logsData || []).filter(log => 
          activeHabitIds.has(log.habit_id)
        );

        console.log('[Stats] Filtered logs (only active habits):', filteredLogs);

        setHabits(habitsData || []);
        setLogs(filteredLogs);

        // Calculate stats
        if (habitsData && filteredLogs) {
          calculateStats(habitsData, filteredLogs);
          calculateWeeklyData(filteredLogs);
        }
      } catch (err) {
        console.error('Error loading stats:', err);
      }
    }

    loadStatsData();
  }, [user]);

  // Calculate stats for each habit
  function calculateStats(habitsData: Habit[], logsData: HabitLog[]) {
    const stats: HabitStats[] = habitsData.map(habit => {
      const habitLogs = logsData.filter(log => 
        log.habit_id === habit.id && log.status === 'DONE'
      ).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      const totalCompletions = habitLogs.length;
      
      // Calculate current streak
      let currentStreak = 0;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let checkDate = new Date(today);

      // Check if completed today first
      const todayStr = today.toISOString().split('T')[0];
      const completedToday = habitLogs.some(log => log.date === todayStr);
      
      if (completedToday) {
        currentStreak = 1;
        checkDate.setDate(checkDate.getDate() - 1);
        
        // Count backwards from yesterday
        while (true) {
          const dateStr = checkDate.toISOString().split('T')[0];
          const hasLog = habitLogs.some(log => log.date === dateStr);
          
          if (hasLog) {
            currentStreak++;
            checkDate.setDate(checkDate.getDate() - 1);
          } else {
            break;
          }
        }
      }

      // Calculate longest streak
      let longestStreak = 0;
      let tempStreak = 0;
      let lastDate: Date | null = null;

      habitLogs.forEach(log => {
        const logDate = new Date(log.date);
        logDate.setHours(0, 0, 0, 0);
        
        if (!lastDate) {
          tempStreak = 1;
        } else {
          const daysDiff = Math.floor((logDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
          
          if (daysDiff === 1) {
            tempStreak++;
          } else {
            longestStreak = Math.max(longestStreak, tempStreak);
            tempStreak = 1;
          }
        }
        
        lastDate = logDate;
      });
      longestStreak = Math.max(longestStreak, tempStreak);

      // Calculate completion rate (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      thirtyDaysAgo.setHours(0, 0, 0, 0);
      
      const recentLogs = habitLogs.filter(log => 
        new Date(log.date) >= thirtyDaysAgo
      );
      
      const completionRate = (recentLogs.length / 30) * 100;

      // Last completed date
      const lastCompleted = habitLogs.length > 0 
        ? habitLogs[habitLogs.length - 1].date 
        : null;

      return {
        habit,
        totalCompletions,
        currentStreak,
        longestStreak,
        completionRate,
        lastCompleted,
      };
    });

    setHabitStats(stats);
  }

  // Calculate weekly completion data (last 7 days)
  function calculateWeeklyData(logsData: HabitLog[]) {
    const weekData: number[] = [];
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const count = logsData.filter(log => 
        log.date === dateStr && log.status === 'DONE'
      ).length;
      
      weekData.push(count);
    }
    
    setWeeklyData(weekData);
  }

  // Calculate overall stats
  const totalCompletions = logs.filter(log => log.status === 'DONE').length;
  const totalHabits = habits.length;
  const averageCompletionRate = habitStats.length > 0
    ? habitStats.reduce((sum, stat) => sum + stat.completionRate, 0) / habitStats.length
    : 0;
  const totalCurrentStreaks = habitStats.reduce((sum, stat) => sum + stat.currentStreak, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500 mx-auto mb-4"></div>
          <p className="text-slate-400">Loading stats...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <main className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
            Statistics
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Track your progress and streaks
          </p>
        </div>
        <Link
          href="/today"
          className="px-4 py-2 rounded-lg text-sm text-indigo-400 hover:text-indigo-300 hover:bg-slate-800/50 transition-colors border border-slate-700"
        >
          ← Back to Today
        </Link>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-2xl">✅</span>
            <span className="text-xs text-slate-400">Total</span>
          </div>
          <div className="text-3xl font-bold text-white">{totalCompletions}</div>
          <div className="text-sm text-slate-400 mt-1">Completions</div>
        </div>

        <div className="rounded-lg bg-gradient-to-br from-green-500/10 to-emerald-500/10 border border-green-500/20 p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-2xl">🔥</span>
            <span className="text-xs text-slate-400">Active</span>
          </div>
          <div className="text-3xl font-bold text-white">{totalCurrentStreaks}</div>
          <div className="text-sm text-slate-400 mt-1">Total Streaks</div>
        </div>

        <div className="rounded-lg bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border border-blue-500/20 p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-2xl">🎯</span>
            <span className="text-xs text-slate-400">Average</span>
          </div>
          <div className="text-3xl font-bold text-white">{averageCompletionRate.toFixed(0)}%</div>
          <div className="text-sm text-slate-400 mt-1">Completion Rate</div>
        </div>

        <div className="rounded-lg bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-amber-500/20 p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-2xl">📊</span>
            <span className="text-xs text-slate-400">Tracking</span>
          </div>
          <div className="text-3xl font-bold text-white">{totalHabits}</div>
          <div className="text-sm text-slate-400 mt-1">Active Habits</div>
        </div>
      </div>

      {/* Weekly Chart */}
      <div className="rounded-lg bg-slate-900/50 border border-slate-800 p-6">
        <h2 className="text-lg font-semibold text-slate-200 mb-4">Last 7 Days</h2>
        <div className="flex items-end justify-between gap-2 h-48">
          {weeklyData.map((count, index) => {
            const date = new Date();
            date.setDate(date.getDate() - (6 - index));
            const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
            const maxCount = Math.max(...weeklyData, 1);
            const height = (count / maxCount) * 100;
            
            return (
              <div key={index} className="flex-1 flex flex-col items-center gap-2">
                <div className="w-full bg-slate-800 rounded-t relative" style={{ height: '100%' }}>
                  <div 
                    className="absolute bottom-0 w-full bg-gradient-to-t from-indigo-500 to-purple-500 rounded-t transition-all duration-500"
                    style={{ height: `${height}%` }}
                  />
                </div>
                <div className="text-center">
                  <div className="text-xs font-medium text-white">{count}</div>
                  <div className="text-xs text-slate-500">{dayName}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Individual Habit Stats */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-200">Habit Breakdown</h2>
        
        {habitStats.length === 0 ? (
          <div className="text-center py-12 rounded-lg bg-slate-900/50 border border-slate-800">
            <div className="text-4xl mb-4">📈</div>
            <p className="text-slate-400 mb-3 font-medium">No stats yet</p>
            <p className="text-slate-500 text-sm mb-4">Complete some habits to see your stats!</p>
            <Link
              href="/habits"
              className="inline-block px-6 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm transition-colors"
            >
              Create Habits
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {habitStats.map((stat) => (
              <div
                key={stat.habit.id}
                className="rounded-lg bg-slate-900/50 border border-slate-800 p-5 hover:bg-slate-900 transition-colors"
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="font-medium text-white text-lg">{stat.habit.title}</h3>
                    {stat.lastCompleted && (
                      <p className="text-xs text-slate-500 mt-1">
                        Last completed: {new Date(stat.lastCompleted).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {stat.currentStreak > 0 && (
                      <span className="px-3 py-1 rounded-full bg-orange-500/10 text-orange-400 text-xs font-medium border border-orange-500/20">
                        🔥 {stat.currentStreak} day streak
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-3 rounded-lg bg-slate-950/50">
                    <div className="text-2xl font-bold text-indigo-400">{stat.totalCompletions}</div>
                    <div className="text-xs text-slate-500 mt-1">Total</div>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-slate-950/50">
                    <div className="text-2xl font-bold text-green-400">{stat.longestStreak}</div>
                    <div className="text-xs text-slate-500 mt-1">Best Streak</div>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-slate-950/50">
                    <div className="text-2xl font-bold text-blue-400">{stat.completionRate.toFixed(0)}%</div>
                    <div className="text-xs text-slate-500 mt-1">30-Day Rate</div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span>Completion Progress</span>
                    <span>{stat.completionRate.toFixed(1)}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
                      style={{ width: `${Math.min(stat.completionRate, 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}